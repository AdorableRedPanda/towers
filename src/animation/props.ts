import * as T from 'three'
import { layout, timing } from '../config'
import type { Sequence } from './sequence'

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

export function createProps() {
    const group = new T.Group()
    const pot = flowerpot()
    const ball = yarnBall()
    group.add(pot, ball)
    let origin = 0
    let roofs: readonly number[] = []
    function frame(plan: Sequence, time: number) {
        pot.visible = ball.visible = false
        const cue = plan.cues.find((c) => c.action.kind === 'prop' && c.end > time)
        if (!cue) {
            return
        }
        // Only the fixed end platform can carry a prop before the puzzle is solved.
        if (time < 0 && cue.step !== roofs.length - 1) {
            return
        }
        const x = origin + cue.step * layout.towerSpacing + 0.415
        const y = roofs[cue.step]
        const hit = Math.max(0, time - cue.start - timing.strike)
        const fall = Math.max(0, hit - timing.potSlide)
        if (cue.id === 'pot') {
            pot.visible = fall < timing.potFall
            pot.position.set(x + hit * 1.6, y + 0.006 - 4.9 * fall * fall, 0.27 + hit * 0.28)
            pot.rotation.z = -0.35 * T.MathUtils.smoothstep(hit, 0, timing.potSlide) - fall * 5
            return
        }
        ball.visible = fall < timing.potFall
        ball.position.set(x + hit * 0.68, y + 0.15 + hit * 1.5 - 4.9 * fall * fall, 0.27 + hit * 1.85)
        ball.rotation.x = hit * 12
    }
    function reset(plan: Sequence, first: number, heights: readonly number[]) {
        origin = first
        roofs = heights
        frame(plan, -1)
    }
    return { group, frame, reset }
}
