import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { layout, timing } from './config'
import { goal, towers } from './game'
import { required } from './required'

function flowerpot() {
    const pot = new T.Group()
    function part(shape: T.BufferGeometry, color: number, x: number, y: number, z: number) {
        const mesh = new T.Mesh(shape, new T.MeshStandardMaterial({ color }))
        mesh.position.set(x, y, z)
        pot.add(mesh)
        return mesh
    }
    part(new T.CylinderGeometry(0.127, 0.09, 0.21, 16), 0xdf633e, 0, 0.105, 0)
    part(new T.CylinderGeometry(0.14, 0.14, 0.045, 16), 0xff8650, 0, 0.206, 0)
    part(new T.CylinderGeometry(0.117, 0.117, 0.01, 16), 0x593628, 0, 0.23, 0)
    part(new T.CylinderGeometry(0.012, 0.012, 0.31, 8), 0x368654, 0, 0.38, 0)
    const sphere = new T.SphereGeometry(1, 12, 8)
    for (const side of [-1, 1]) {
        const leaf = part(sphere, 0x4aab55, side * 0.059, 0.347 + side * 0.028, 0)
        leaf.scale.set(0.085, 0.033, 0.024)
        leaf.rotation.z = side * 0.55
    }
    for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4
        const petal = part(sphere, 0xfff9e5, 0.08 * Math.cos(a), 0.55 + 0.08 * Math.sin(a), 0)
        petal.scale.set(0.073, 0.045, 0.028)
        petal.rotation.z = a
    }
    part(sphere, 0xffb000, 0, 0.55, 0.032).scale.set(0.064, 0.064, 0.042)
    return pot
}

export async function loadFinale(scene: T.Scene, camera: T.OrthographicCamera) {
    const gltf = await new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}vuena/animal_cat.glb`)
    const cat = gltf.scene
    required(cat.getObjectByName('cat_LOD1'), 'cat_LOD1').visible = false
    cat.scale.setScalar(1.48)
    const pot = flowerpot()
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
    stage.add(cat, pot, shadow)
    stage.visible = false
    scene.add(stage)
    const home = camera.position.clone()
    const mixer = new T.AnimationMixer(cat)
    const paw = required(cat.getObjectByName('FrontUpperLeg_R'), 'FrontUpperLeg_R')
    const wrist = required(cat.getObjectByName('FrontLowerLeg_R'), 'FrontLowerLeg_R')
    const axis = new T.Vector3()
    const armBase = paw.quaternion.clone(),
        wristBase = wrist.quaternion.clone()
    let adjusted = false
    function restoreArm() {
        if (!adjusted) {
            return
        }
        paw.quaternion.copy(armBase)
        wrist.quaternion.copy(wristBase)
        adjusted = false
    }
    const orientation = new T.Quaternion()
    const actions = new Map(gltf.animations.map((clip) => [clip.name, mixer.clipAction(clip)]))
    let active: T.AnimationAction | undefined
    function pose(name: string, time: number, dt: number) {
        const action = required(actions.get(name), name)
        if (action !== active) {
            action.reset().play()
            if (active) {
                active.crossFadeTo(action, timing.crossFade, false)
            }
            active = action
        }
        action.paused = true
        action.time = time
        mixer.update(dt)
    }
    const smooth = T.MathUtils.smoothstep
    const pitch = layout.towerSpacing
    const roofs = towers(goal).map((height) => height * layout.heightUnit)
    const jumps = roofs.length - 1
    const last = (jumps * pitch) / 2
    const first = -last
    const stride = timing.walk + timing.jump
    const arrival = jumps * stride
    const strike = arrival + timing.strike
    const end = strike + timing.afterStrike

    function positionCat(time: number, dt: number, i: number, phase: number) {
        const center = first + i * pitch
        const top = roofs[i]
        let x = center - 0.24
        let y = top
        cat.rotation.y = 1.43
        if (time >= arrival) {
            x = last - 0.072
            y = 0
            const t = time - arrival
            if (t < timing.attack) {
                pose('attack', t, dt)
                // A short reach on top of the stock pounce, in the camera plane.
                const reach =
                    smooth(t, timing.reachStart, timing.strike) * (1 - smooth(t, timing.retract, timing.reachEnd))
                x += reach * 0.06
                armBase.copy(paw.quaternion)
                wristBase.copy(wrist.quaternion)
                adjusted = true
                required(paw.parent, paw.name).getWorldQuaternion(orientation)
                axis.set(0, 0, 1).applyQuaternion(orientation.invert())
                paw.quaternion.premultiply(orientation.setFromAxisAngle(axis, reach * 2.15))
                paw.getWorldQuaternion(orientation)
                axis.set(0, 0, 1).applyQuaternion(orientation.invert())
                wrist.quaternion.premultiply(orientation.setFromAxisAngle(axis, -reach * 0.96))
                return { x, y }
            }
            cat.rotation.y -= 0.77 * smooth(t, timing.attack, timing.turnEnd)
            pose('sit', t - timing.attack, dt)
            return { x, y }
        }
        if (phase < timing.walk) {
            x += (0.48 * phase) / timing.walk
            pose('walk', (phase / timing.walk) * timing.walkClip, dt)
            return { x, y }
        }
        const clipTime = ((phase - timing.walk) / timing.jump) * timing.jumpClip
        // Vuena's clip supplies the vertical leap. Add only the drop
        // between roofs, timed to the airborne portion of the clip.
        const flight = T.MathUtils.clamp((clipTime - timing.liftOff) / timing.flight, 0, 1)
        x += 0.48 + (pitch - 0.48 + (i === jumps - 1 ? 0.168 : 0)) * flight
        y -= (top - roofs[i + 1]) * flight * flight
        pose('jump', clipTime, dt)
        return { x, y }
    }

    function frame(time: number, dt: number) {
        restoreArm()
        stage.visible = true
        const i = Math.min(jumps - 1, Math.floor(time / stride))
        const phase = time - i * stride
        const { x, y } = positionCat(time, dt, i, phase)
        cat.position.set(x, y + 0.005, 0.326)
        const airborne = time < arrival && phase > timing.shadowOff && phase < timing.shadowOn
        shadow.visible = !airborne
        shadow.material.opacity = 0.21
        shadow.position.set(x, y + 0.008, 0.326)

        // Slide to the lip, then fall under constant acceleration.
        const hit = Math.max(0, time - strike)
        const fall = Math.max(0, hit - timing.potSlide)
        pot.position.set(last + 0.415 + hit * 1.6, 0.006 - 4.9 * fall * fall, 0.33 + hit * 0.28)
        pot.rotation.z = -0.35 * smooth(hit, 0, timing.potSlide) - fall * 5
        pot.visible = fall < timing.potFall
        const follow = smooth(time, 0, timing.cameraFollow)
        const finish = smooth(time, arrival - timing.zoomLead, arrival + timing.zoomTail)
        const progress = Math.min(1, time / arrival)
        camera.zoom = 1 + follow * 0.72 + finish * 0.55
        camera.position.copy(home)
        camera.position.x += follow * (first + progress * jumps * pitch + 0.53)
        camera.position.y += follow * (roofs[0] * (1 - progress) + 0.44 - 0.4 * finish - 2)
        camera.updateProjectionMatrix()
        return time >= end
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
    const joints = [head, tail, tip, paw].map((bone) => ({ bone, base: bone.quaternion.clone() }))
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
        for (const { bone, base } of joints) {
            base.copy(bone.quaternion)
        }
        restLids.copy(lids.position)
        looking = true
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
    function reset() {
        restoreLook()
        restoreArm()
        camera.position.copy(home)
        camera.zoom = 1
        camera.updateProjectionMatrix()
        mixer.stopAllAction()
        active = undefined
        stage.visible = true
        cat.position.set(first - 0.24, roofs[0] + 0.005, 0.326)
        cat.rotation.y = 0.87
        shadow.visible = true
        shadow.material.opacity = 0.21
        shadow.position.set(first - 0.24, roofs[0] + 0.008, 0.326)
        pose('sit', 1.5, 0)
        pot.visible = true
        pot.rotation.z = 0
        pot.position.set(last + 0.415, 0.006, 0.33)
    }
    return { frame, reset, idle }
}
