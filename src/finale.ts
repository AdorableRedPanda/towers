import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createProps } from './animation/props'
import type { Cue, Sequence } from './animation/sequence'
import { layout, timing } from './config'
import { goal, towers } from './game'
import { required } from './required'

export async function loadFinale(scene: T.Scene, camera: T.OrthographicCamera) {
    const gltf = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}vuena/animal_cat.glb`)
    const cat = gltf.scene
    required(cat.getObjectByName('cat_LOD1'), 'cat_LOD1').visible = false
    cat.scale.setScalar(1.48)
    const props = createProps()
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
    stage.add(cat, props.group, shadow)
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
                    Math.min(timing.crossFade * (name === 'sleep' || name === 'sit' ? 3 : 1), 0.28),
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
    const smooth = T.MathUtils.smoothstep
    const pitch = layout.towerSpacing
    const roofs = towers(goal).map((height) => height * layout.heightUnit)
    const jumps = roofs.length - 1
    const last = (jumps * pitch) / 2
    const first = -last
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
        const lead = 0.31
        const turn = smooth(t, 0, 0.24)
        cat.rotation.y = 0.87 + 0.56 * turn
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
        const clipTime = ((approach - action.approach) / action.flight) * timing.jumpClip
        const u = T.MathUtils.clamp((clipTime - timing.liftOff) / timing.flight, 0, 1)
        cat.position.x = start + lead + (pitch - lead) * u
        cat.position.y -= (top - roofs[step + 1]) * u * u
        cat.position.y += action.lift * 4 * u * (1 - u)
        shadow.visible = u === 0 || u === 1
        pose('jump', clipTime, dt)
        if (id === 'jump_playful') {
            const arc = Math.sin(Math.PI * u)
            cat.position.z -= 0.18 * arc
            cat.rotation.y += 0.36 * Math.sin(Math.PI * 2 * u)
            turnJoint(tip, 0, 0, 1, arc * 0.85)
        }
        cat.rotation.y -= 0.56 * smooth(clipTime, timing.liftOff + timing.flight, timing.jumpClip)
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
            case 'groom': {
                const lick = Math.cos(t * 10)
                pose('sit', t % timing.sitLoop, dt)
                turnJoint(head, 0, 1, 0, -0.37 * envelope)
                turnJoint(head, 0, 0, 1, (-0.48 + 0.12 * lick) * envelope)
                turnJoint(paw, 0, 0, 1, (1.62 - 0.17 * lick) * envelope)
                turnJoint(wrist, 0, 0, 1, 1.05 * envelope)
                return
            }
            case 'curl': {
                const spin = 1.6
                if (t < spin) {
                    cat.rotation.y += Math.PI * 2 * smooth(t, 0, spin)
                    pose('walk', t % timing.walkClip, dt)
                    return
                }
                pose('sleep', t - spin, dt)
                return
            }
            case 'sleep':
                pose('sleep', t, dt)
                return
            case 'pot':
            case 'yarn': {
                const hit = t < timing.attack
                cat.rotation.y += 0.56 * smooth(t, 0, 0.22) * (1 - smooth(t, timing.attack, timing.turnEnd))
                pose(hit ? 'attack' : 'sit', hit ? t : t - timing.attack, dt)
                const reach =
                    smooth(t, timing.reachStart, timing.strike) * (1 - smooth(t, timing.retract, timing.reachEnd))
                const batting = cue.id === 'yarn'
                cat.position.x += reach * 0.08
                turnJoint(paw, 0, 0, 1, reach * (batting ? 1.36 : 2.15))
                turnJoint(wrist, 0, 0, 1, -reach * (batting ? 0.28 : 0.96))
                turnJoint(head, 0, 0, 1, -0.53 * smooth(t, 0.72, 1.15) * (1 - smooth(t, 1.65, 2.36)))
                return
            }
            default:
                pose('sit', t % timing.sitLoop, dt)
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
        shadow.position.y = roofs[cue.step] + 0.008
        if (cue.action.kind === 'jump' && cat.position.x > center(cue.step) + pitch / 2) {
            shadow.position.y = roofs[cue.step + 1] + 0.008
        }
        props.frame(plan, time)
        const follow = plan.cues.length === 1 ? 1 : smooth(time, 0, Math.min(timing.cameraFollow, plan.duration * 0.5))
        const progress = cue.action.kind === 'jump' ? smooth(t, 0, cue.action.duration) : 0
        const height = T.MathUtils.lerp(roofs[cue.step], roofs[cue.step + 1] ?? roofs[cue.step], progress)
        camera.zoom = 1 + follow * (1.28 + 0.6 * smooth(time, plan.duration - 1.2, plan.duration))
        camera.position.copy(home)
        camera.position.x += follow * (first + (cue.step + progress) * pitch + 0.14)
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
    const joints = [head, tail, tip, paw, wrist, spine].map((bone) => ({ bone, base: bone.quaternion.clone() }))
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
    function reset(plan: Sequence) {
        restoreLook()
        camera.position.copy(home)
        camera.zoom = 1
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
        props.reset(plan, first, roofs)
    }
    return { frame, reset, idle }
}
