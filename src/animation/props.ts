import * as T from 'three'
import { timing } from '../config'
import type { Props, Sequence } from './sequence'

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

function yarnBall() {
    const ball = new T.Group()
    const core = new T.Mesh(new T.SphereGeometry(0.14, 24, 16), new T.MeshStandardMaterial({ color: 0xca4363 }))
    ball.add(core)
    const thread = new T.MeshStandardMaterial({ color: 0xff9aa2 })
    const loop = new T.TorusGeometry(0.14, 0.008, 6, 40)
    for (let i = 0; i < 11; i++) {
        const ring = new T.Mesh(loop, thread)
        ring.rotation.set(i * 0.21, Math.floor(i / 4) * 1.1, i * 0.5)
        ball.add(ring)
    }
    return ball
}

export function createProps(anchors: readonly T.Group[]) {
    const velocity = new T.Vector3(-0.68, 0, 1.42)
    const rollAxis = new T.Vector3(0, 1, 0).cross(velocity).normalize()
    const templates = { pot: flowerpot(), yarn: yarnBall() }
    interface PlacedProp {
        model: T.Group
        type: keyof typeof templates
        strike: number
        airborne: boolean
    }
    const placed: PlacedProp[] = []

    function place(props: Props, plan: Sequence) {
        for (const { model } of placed) {
            model.removeFromParent()
        }
        placed.length = 0
        plan.platforms.forEach((platform, step) => {
            const type = props[platform]
            if (!type) {
                return
            }
            const model = templates[type].clone()
            anchors[step].add(model)
            const cue = plan.cues.find((c) => c.destination === step && c.target === type)
            const strike = cue?.strike ?? Infinity
            placed.push({ model, type, strike, airborne: cue?.action.kind === 'jump' })
        })
    }

    function frame(time: number) {
        for (const { model, type, strike, airborne } of placed) {
            const x = 0.415
            const hit = Math.max(0, time - strike)
            if (type === 'pot') {
                const fall = Math.max(0, hit - timing.potSlide)
                model.visible = fall < timing.potFall
                model.position.set(x + hit * 1.6, 0.006 - 4.9 * fall * fall, 0.27 + hit * (airborne ? 0.96 : 0.28))
                model.rotation.z = -0.35 * T.MathUtils.smoothstep(hit, 0, timing.potSlide) - fall * 5
                continue
            }
            if (airborne) {
                // The landing launches the ball over the front edge.
                model.visible = hit < timing.yarnFall
                model.position.set(x + 1.4 * hit, 0.15 + 1.55 * hit - 4.9 * hit * hit, 0.27 + 1.38 * hit)
                model.rotation.z = -12 * hit
                continue
            }
            // Roll to the front edge before gravity takes over.
            const fall = Math.max(0, hit - (0.55 - 0.27) / velocity.z)
            model.visible = fall < 1
            model.position.set(x + hit * velocity.x, 0.15 - 4.9 * fall * fall, 0.27 + hit * velocity.z)
            model.quaternion.setFromAxisAngle(rollAxis, (hit * velocity.length()) / 0.15)
        }
    }
    return { place, frame }
}
