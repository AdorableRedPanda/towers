import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createGestures } from './animation/gestures'
import type { Cue, Sequence } from './animation/sequence'
import { layout, timing } from './config'
import type { configureBoard } from './renderer'
import { required } from './required'

export async function loadFinale(scene: T.Scene, camera: T.OrthographicCamera) {
    const gltf = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}vuena/animal_cat.glb`)
    const cat = gltf.scene
    required(cat.getObjectByName('cat_LOD1'), 'cat_LOD1').visible = false
    cat.scale.setScalar(1.48)
    const shadow = new T.Mesh(
        new T.CircleGeometry(1, 32),
        new T.MeshBasicMaterial({
            color: 0x21334a,
            transparent: true,
            depthWrite: false,
        }),
    )
    shadow.rotation.x = -Math.PI / 2
    shadow.scale.set(0.29, 0.13, 1)
    const stage = new T.Group()
    stage.add(cat, shadow)
    stage.visible = false
    scene.add(stage)
    const home = camera.position.clone()
    const mixer = new T.AnimationMixer(cat)
    const paw = required(cat.getObjectByName('FrontUpperLeg_R'), 'FrontUpperLeg_R')
    const wrist = required(cat.getObjectByName('FrontLowerLeg_R'), 'FrontLowerLeg_R')
    const axis = new T.Vector3()
    const orientation = new T.Quaternion()
    const actions = new Map(gltf.animations.map((clip) => [clip.name, mixer.clipAction(clip)]))
    let active: T.AnimationAction | undefined
    function pose(name: string, time: number, dt: number) {
        const action = required(actions.get(name), name)
        if (action !== active) {
            action.reset().play()
            if (active) {
                active.crossFadeTo(
                    action,
                    name === 'sleep' ? timing.sleepFade : timing.crossFade * (name === 'sit' ? 3 : 1),
                    false,
                )
            }
            active = action
        }
        action.paused = true
        action.time = time
        mixer.update(dt)
        for (const { bone, base } of joints) {
            base.copy(bone.quaternion)
        }
        restLids.copy(lids.position)
        looking = true
    }
    const gestures = createGestures(cat, turnJoint, pose)
    const smooth = T.MathUtils.smoothstep
    const pitch = layout.towerSpacing
    let roofs: number[]
    let first: number
    let zoom: number
    const center = (step: number) => first + step * pitch - 0.11
    const z = 0.22
    // The parent travels between roofs. The GLB supplies the motion of the legs and spine.
    function jump(cue: Cue, t: number, dt: number) {
        const { action, id, step } = cue
        if (action.kind !== 'jump') {
            return
        }
        const start = center(step)
        const top = roofs[step]
        const up = action.direction < 0
        const lead = action.target ? 0 : up ? 0.04 : 0.31
        const turn = smooth(t, 0, up ? action.prepare : 0.24)
        const facing = up ? -1.43 : 1.43
        cat.rotation.y = T.MathUtils.lerp(0.87, facing, action.target && cue.primed ? 1 : turn)
        if (up && t < action.prepare) {
            pose('walk', turn * timing.walkClip, dt)
            gestures.pitch(head, -0.35 * Math.sin(turn * Math.PI))
            return
        }
        if (t < action.prepare) {
            const u = t / action.prepare
            pose('idle', t, dt)
            const pulse = Math.sin(Math.PI * u)
            if (id === 'jump_careful') {
                turnJoint(head, 0, 0, 1, -0.62 * pulse)
                cat.position.x += 0.1 * pulse
            }
            if (id === 'jump_playful') {
                turnJoint(tail, 0, 1, 0, 0.9 * Math.sin(u * Math.PI * 4) * pulse)
                cat.rotation.y += 0.28 * Math.sin(u * Math.PI * 4) * pulse
            }
            return
        }
        const approach = t - action.prepare
        if (approach < action.approach) {
            const u = approach / action.approach
            pose('walk', u * timing.walkClip, dt)
            cat.position.x += lead * u
            return
        }
        const clipTime = Math.min(1, (approach - action.approach) / action.flight) * timing.jumpClip
        const u = T.MathUtils.clamp((clipTime - timing.liftOff) / timing.flight, 0, 1)
        cat.position.x = start + lead + (action.direction * pitch - lead) * u
        // Clear the lip of the higher roof before the front paws cross its edge.
        cat.position.y += (roofs[cue.destination] - top) * (up ? u * (2 - u) : u * u)
        cat.position.y += action.lift * 4 * u * (1 - u)
        shadow.visible = u === 0 || u === 1
        if (t > action.duration) {
            pose('idle', t - action.duration, dt)
        }
        if (t <= action.duration) {
            pose('jump', clipTime, dt)
        }
        if (action.target) {
            const contact = cue.strike - cue.start
            const reach = smooth(t, contact - 0.21, contact) - smooth(t, contact + 0.03, contact + timing.attackLanding)
            cat.position.x += 0.21 * reach
            if (cue.primed) {
                gestures.crouch(1 - smooth(clipTime, 0, timing.liftOff))
            }
            gestures.pitch(paw, -(action.target === 'pot' ? 1.85 : 1.21) * reach)
            gestures.pitch(wrist, 0.41 * reach)
            gestures.pitch(head, 0.21 * reach)
        }
        if (id === 'jump_playful') {
            const arc = Math.sin(Math.PI * u)
            cat.position.z -= 0.18 * arc
            cat.rotation.y += 0.36 * Math.sin(Math.PI * 2 * u)
            turnJoint(tip, 0, 0, 1, arc * 0.85)
        }
        const landing = smooth(clipTime, timing.liftOff + timing.flight, timing.jumpClip)
        cat.rotation.y += (0.87 - facing) * landing
    }

    function chaseTail(u: number, dt: number) {
        // Spot the tail, chase it twice at increasing speed, then make one last grab.
        const glance = smooth(u, 0.04, 0.16) * (1 - smooth(u, 0.82, 0.98))
        const running = smooth(u, 0.16, 0.26) * (1 - smooth(u, 0.69, 0.81))
        const turns = smooth(u, 0.16, 0.55) + smooth(u, 0.48, 0.81)
        const grab = smooth(u, 0.73, 0.81) * (1 - smooth(u, 0.83, 0.93))
        const yaw = cat.rotation.y - turns * Math.PI * 2
        const rightX = Math.cos(yaw)
        const rightZ = -Math.sin(yaw)
        cat.rotation.y = yaw
        cat.position.x += glance * 0.11 + rightX * running * 0.12
        cat.position.z -= glance * 0.22 - rightZ * running * 0.12
        // Drive the stride by distance around the circle, including the slowdown.
        if (u >= 0.16 && u < 0.81) {
            pose('run', ((turns * 2) % 1) * runDuration, dt)
        }
        if (u < 0.16 || u >= 0.81) {
            pose('idle', u * timing.sitLoop, dt)
        }
        const flick = Math.sin(10 * Math.PI * u)
        turnJoint(tail, 0, 1, 0, (1.12 + 0.27 * flick) * glance)
        turnJoint(tip, rightX, 0, rightZ, (0.65 + 0.32 * flick) * glance)
        turnJoint(spine, 0, 1, 0, -0.44 * glance)
        turnJoint(head, 0, 1, 0, -(0.93 + 0.11 * flick) * glance)
        turnJoint(head, rightX, 0, rightZ, 0.24 * glance + 0.28 * grab)
        turnJoint(paw, rightX, 0, rightZ, -1.35 * grab)
    }

    function groom(t: number, u: number, dt: number) {
        const reach = smooth(u, 0.04, 0.22) * (1 - smooth(u, 0.83, 1))
        const phase = (3 * T.MathUtils.clamp((u - 0.22) / 0.61, 0, 1)) % 1
        const stroke = smooth(phase, 0, 0.65) - smooth(phase, 0.65, 1)
        cat.rotation.y += 0.32 * reach
        pose('sit', t % timing.sitLoop, dt)
        const x = Math.cos(cat.rotation.y)
        const z = -Math.sin(cat.rotation.y)
        turnJoint(paw, x, 0, z, -1.84 * reach)
        turnJoint(wrist, x, 0, z, -0.24 * reach)
        turnJoint(neck, x, 0, z, (0.32 - 0.28 * stroke) * reach)
        turnJoint(head, x, 0, z, (0.51 - 0.39 * stroke) * reach)
        turnJoint(head, 0, 1, 0, -0.32 * reach)
    }

    const body = required(cat.getObjectByName('cat_LOD0'), 'cat_LOD0') as T.SkinnedMesh
    const vertex = new T.Vector3()
    // Tail segments point along local Y. Bend them around the body towards the paws.
    const direction = new T.Vector3()
    const bend = new T.Quaternion()
    function bendTail(bone: T.Object3D, x: number, y: number, z: number, weight: number) {
        bone.getWorldQuaternion(orientation)
        axis.set(0, 1, 0).applyQuaternion(orientation)
        bend.setFromUnitVectors(axis, direction.set(x, y, z).normalize()).multiply(orientation)
        required(bone.parent, bone.name).getWorldQuaternion(orientation)
        bone.quaternion.slerp(bend.premultiply(orientation.invert()), weight)
    }
    function settle(t: number, dt: number) {
        const sit = 0.48
        if (t < sit) {
            pose('sit', t, dt)
            return
        }
        pose('sleep', t - sit, dt)
        const lower = smooth(t, sit, sit + timing.sleepFade)
        const roll = smooth(t, 1.05, 2.65)
        const curl = smooth(t, 1.65, 3.45)
        cat.rotation.y += 0.48 * lower
        cat.position.z -= 0.29 * lower
        cat.position.x += 0.09 * lower
        const x = Math.cos(cat.rotation.y)
        const z = -Math.sin(cat.rotation.y)
        turnJoint(hips, -z, 0, x, -1.08 * roll)
        turnJoint(spine, 0, 1, 0, -0.74 * curl)
        turnJoint(spine, 0, 0, 1, -0.29 * curl)
        turnJoint(head, x, 0, z, -0.76 * lower)
        turnJoint(head, 0, 1, 0, -0.48 * curl)
        bendTail(tail, -0.3, -0.46, 1, roll)
        bendTail(tip, 1, -0.08, 0.14, curl)
        // Keep the lowest point of the posed mesh on the roof during the roll.
        cat.updateMatrixWorld(true)
        let bottom = Infinity
        for (let i = 0; i < body.geometry.attributes.position.count; i++) {
            body.getVertexPosition(i, vertex).applyMatrix4(body.matrixWorld)
            bottom = Math.min(bottom, vertex.y)
        }
        cat.position.y += (cat.position.y - bottom) * lower
    }

    function swatYarn(t: number, dt: number) {
        pose('idle', t, dt)
        const strike = timing.yarnStrike
        const lean = smooth(t, 0, 0.65) - smooth(t, 1.08, 1.58)
        const lift = smooth(t, 0.32, 0.76) - smooth(t, 1.13, 1.48)
        const sweep = smooth(t, strike - 0.16, strike + 0.24)
        const follow = smooth(t, strike, 1.21) - smooth(t, 1.24, 1.58)

        // Reach behind the ball, then sweep the paw across the front of the roof.
        cat.rotation.y += 0.65 * lean - 0.55 * follow
        cat.position.x += 0.13 * lean
        cat.position.z -= 0.11 * lean - 0.17 * follow
        turnJoint(paw, 0, 0, 1, (1.92 - 0.45 * sweep) * lift)
        turnJoint(wrist, 0, 0, 1, -0.36 * lift)
        turnJoint(paw, 0, 1, 0, (1.14 - 2.36 * sweep) * lift)
        turnJoint(head, 0, 0, 1, -0.38 * lean)
        turnJoint(head, 0, 1, 0, -0.5 * follow)
        turnJoint(head, 1, 0, 0, 0.56 * follow)
        turnJoint(tip, 0, 1, 0, 0.64 * lift * Math.sin(t * 8))
    }

    function gesture(cue: Cue, t: number, dt: number) {
        const u = t / cue.action.duration
        const envelope = smooth(u, 0, 0.21) * (1 - smooth(u, 0.78, 1))
        switch (cue.id) {
            case 'chase_tail':
                chaseTail(u, dt)
                return
            case 'look':
                pose('idle_alt', t, dt)
                turnJoint(head, 0, 1, 0, 0.85 * Math.sin(2 * Math.PI * u) * envelope)
                turnJoint(tip, 0, 0, 1, 0.6 * Math.sin(4 * Math.PI * u))
                return
            case 'meow':
                pose('call', t, dt)
                turnJoint(head, 0, 0, 1, 0.24 * envelope)
                return
            case 'wave':
                pose('sit', t % timing.sitLoop, dt)
                turnJoint(paw, 0, 0, 1, (1.88 + 0.25 * Math.sin(t * 13)) * envelope)
                turnJoint(wrist, 0, 0, 1, -0.42 * envelope)
                turnJoint(head, 0, 0, 1, 0.24 * envelope)
                return
            case 'groom':
                groom(t, u, dt)
                return
            case 'curl': {
                const spin = timing.sleepSpin
                if (t < spin) {
                    cat.rotation.y += Math.PI * 2 * smooth(t, 0, spin)
                    pose('walk', t % timing.walkClip, dt)
                    return
                }
                settle(t - spin, dt)
                return
            }
            case 'sleep':
                settle(t, dt)
                return
            case 'yarn':
                swatYarn(t, dt)
                return
            case 'pot': {
                const hit = t < timing.reachEnd
                cat.rotation.y += 0.56 * smooth(t, 0, 0.22) * (1 - smooth(t, timing.retract, timing.reachEnd))
                pose(hit ? 'attack' : 'idle', hit ? t : t - timing.reachEnd, dt)
                const reach =
                    smooth(t, timing.reachStart, timing.strike) * (1 - smooth(t, timing.retract, timing.reachEnd))
                cat.position.x += reach * 0.08
                turnJoint(paw, 0, 0, 1, reach * 2.15)
                turnJoint(wrist, 0, 0, 1, -reach * 0.96)
                turnJoint(head, 0, 0, 1, -0.32 * reach)
                return
            }
            case 'stretch':
            case 'scratch':
            case 'shake':
            case 'look_down':
            case 'sniff':
            case 'lick_paw':
            case 'pounce':
            case 'knead':
                gestures.perform(cue, t, dt)
                return
            case 'sit':
                pose('sit', t % timing.sitLoop, dt)
                return
        }
    }

    function frame(plan: Sequence, cue: Cue, time: number, dt: number) {
        restoreLook()
        const t = time - cue.start
        cat.position.set(center(cue.step), roofs[cue.step] + 0.005, z)
        cat.rotation.y = 0.87
        shadow.visible = true
        if (cue.action.kind === 'jump') {
            jump(cue, t, dt)
        }
        if (cue.action.kind !== 'jump') {
            gesture(cue, t, dt)
        }
        shadow.position.copy(cat.position)
        const landed = Math.abs(cat.position.x - center(cue.step)) > pitch / 2
        shadow.position.y = roofs[landed ? cue.destination : cue.step] + 0.008
        const follow = plan.cues.length === 1 ? 1 : smooth(time, 0, Math.min(timing.cameraFollow, plan.duration * 0.5))
        const progress = cue.action.kind === 'jump' ? smooth(t, 0, cue.action.duration) : 0
        const height = T.MathUtils.lerp(roofs[cue.step], roofs[cue.destination], progress)
        camera.zoom = zoom + follow * (2.28 - zoom + 0.6 * smooth(time, plan.duration - 1.2, plan.duration))
        camera.position.copy(home)
        camera.position.x += follow * (first + T.MathUtils.lerp(cue.step, cue.destination, progress) * pitch + 0.14)
        camera.position.y += follow * (height + 0.4 - 2)
        camera.updateProjectionMatrix()
    }
    // Retain the seated body motion and borrow only the eyelid track from idle.
    const blink = required(
        gltf.animations.find((c) => c.name === 'idle')?.tracks.find((t) => t.name === 'Lids.position'),
        'idle/Lids.position',
    )
    const lids = required(cat.getObjectByName('Lids'), 'Lids')
    const head = required(cat.getObjectByName('Head'), 'Head')
    const tail = required(cat.getObjectByName('Tail_1'), 'Tail_1')
    const tip = required(cat.getObjectByName('Tail_2'), 'Tail_2')
    const spine = required(cat.getObjectByName('Spine'), 'Spine')
    const runDuration = required(actions.get('run'), 'run').getClip().duration
    const hips = required(cat.getObjectByName('Hips'), 'Hips')
    const neck = required(cat.getObjectByName('Neck'), 'Neck')
    const joints = body.skeleton.bones.map((bone) => ({
        bone,
        base: bone.quaternion.clone(),
    }))
    function turnJoint(bone: T.Object3D, x: number, y: number, z: number, angle: number) {
        required(bone.parent, bone.name).getWorldQuaternion(orientation)
        axis.set(x, y, z).applyQuaternion(orientation.invert())
        bone.quaternion.premultiply(orientation.setFromAxisAngle(axis, angle))
    }
    const restLids = new T.Vector3()
    const sample = new T.LinearInterpolant(blink.times, blink.values, 3)
    let looking = false
    function restoreLook() {
        if (!looking) {
            return
        }
        for (const { bone, base } of joints) {
            bone.quaternion.copy(base)
        }
        lids.position.copy(restLids)
        looking = false
    }
    function idle(time: number, reduced: boolean) {
        restoreLook()
        pose('sit', time % timing.sitLoop, 0)
        // Slow down the seated gestures instead of freezing the entire rig.
        const t = reduced ? time * 0.55 : time
        const strength = reduced ? 0.45 : 1
        const phase = t % timing.idleCycle
        const gesture = ([start, peak, release, end]: readonly number[]) =>
            smooth(phase, start, peak) - smooth(phase, release, end)
        const glance = gesture(timing.glance)
        const turn = gesture(timing.turn)
        const tilt = gesture(timing.tilt)
        turnJoint(head, 0, 1, 0, strength * (0.57 * glance - 0.62 * turn))
        turnJoint(head, 0, 0, 1, strength * (0.32 * tilt - 0.17 * glance))
        turnJoint(tail, 0, 0, 1, strength * 0.6 * Math.sin(t * 3.1))
        turnJoint(tip, 0, 0, 1, strength * 0.42 * Math.sin(t * 3.1 - 0.8))
        if (!reduced) {
            const wave = gesture(timing.wave)
            turnJoint(paw, 0, 0, 1, wave * (1.25 + 0.26 * Math.sin(t * 13)))
        }
        const blinkTime = time % timing.blinkCycle
        if (blinkTime < timing.blinkClip) {
            lids.position.fromArray(sample.evaluate(blinkTime))
        }
    }
    function reset(board: ReturnType<typeof configureBoard>) {
        roofs = board.roofs
        first = board.first
        zoom = board.zoom
        restoreLook()
        camera.position.copy(home)
        camera.zoom = zoom
        camera.updateProjectionMatrix()
        mixer.stopAllAction()
        active = undefined
        stage.visible = true
        cat.position.set(center(0), roofs[0] + 0.005, z)
        cat.rotation.y = 0.87
        shadow.visible = true
        shadow.material.opacity = 0.21
        shadow.position.set(center(0), roofs[0] + 0.008, z)
        pose('sit', 1.5, 0)
    }
    return { frame, reset, idle }
}
