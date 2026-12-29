import { MathUtils, type Object3D } from 'three'
import { timing } from '../config'
import { required } from '../required'
import type { Cue } from './sequence'

type Turn = (bone: Object3D, x: number, y: number, z: number, angle: number) => void
type Pose = (name: string, time: number, dt: number) => void
const smooth = MathUtils.smoothstep
const wave = (cycles: number, u: number) => Math.sin(2 * Math.PI * cycles * u)

export function createGestures(cat: Object3D, turn: Turn, pose: Pose) {
    const bone = (name: string) => required(cat.getObjectByName(name), name)
    const head = bone('Head')
    const neck = bone('Neck')
    const hips = bone('Hips')
    const spine = bone('Spine')
    const tail = bone('Tail_1')
    const tip = bone('Tail_2')
    const jaw = bone('Jaw')
    const ear = bone('Ear_R')
    const thigh = bone('BackUpperLeg_R')
    const shin = bone('BackLowerLeg_R')
    const forelegs = ['R', 'L'].map((side) => ({
        arm: bone(`FrontUpperLeg_${side}`),
        wrist: bone(`FrontLowerLeg_${side}`),
    }))
    const right = forelegs[0]
    // Positive pitch lowers the nose, positive roll tilts toward the right shoulder.
    function pitch(b: Object3D, angle: number) {
        turn(b, Math.cos(cat.rotation.y), 0, -Math.sin(cat.rotation.y), angle)
    }
    function roll(b: Object3D, angle: number) {
        turn(b, Math.sin(cat.rotation.y), 0, Math.cos(cat.rotation.y), angle)
    }
    function yaw(b: Object3D, angle: number) {
        turn(b, 0, 1, 0, angle)
    }

    function crouch(amount: number) {
        pitch(spine, 0.33 * amount)
        pitch(head, -0.29 * amount)
        for (const { arm, wrist } of forelegs) {
            pitch(arm, -1.27 * amount)
            pitch(wrist, 0.41 * amount)
        }
        pitch(tail, -0.42 * amount)
    }

    function perform(cue: Cue, t: number, dt: number) {
        const u = Math.min(1, t / cue.action.duration)
        const hold = smooth(u, 0, 0.23) - smooth(u, 0.76, 1)
        switch (cue.id) {
            case 'stretch': {
                pose('idle', t, dt)
                const extend = smooth(u, 0, 0.38) - smooth(u, 0.62, 0.94)
                cat.position.x -= 0.06 * extend
                pitch(spine, 0.46 * extend)
                for (const { arm, wrist } of forelegs) {
                    pitch(arm, -1.65 * extend)
                    pitch(wrist, -0.35 * extend)
                }
                pitch(neck, -0.23 * extend)
                pitch(head, 0.12 * extend - 0.31 * Math.sin(Math.PI * smooth(u, 0.67, 1)))
                pitch(tail, 0.94 * hold)
                yaw(tip, 0.5 * hold * wave(1.5, u))
                return
            }
            case 'scratch': {
                pose('sit', t, dt)
                const scratch = wave(6, u) * (smooth(u, 0.22, 0.31) - smooth(u, 0.69, 0.79))
                cat.rotation.y += 1.12 * hold
                yaw(head, -0.25 * hold)
                roll(neck, 0.65 * hold)
                roll(head, 0.39 * hold + 0.07 * scratch)
                pitch(neck, -0.47 * hold)
                roll(ear, 0.22 * scratch)
                yaw(thigh, -0.84 * hold)
                roll(thigh, -0.65 * hold + 0.43 * scratch)
                roll(shin, -0.48 * hold + 0.35 * scratch)
                return
            }
            case 'shake': {
                pose('idle', t, dt)
                const ripple = (lag: number) => hold * wave(4.5, u - lag)
                roll(head, 0.56 * ripple(0))
                yaw(head, 0.33 * ripple(0.03))
                roll(spine, 0.16 * ripple(0.045))
                roll(hips, 0.08 * ripple(0.08))
                yaw(tail, 0.51 * ripple(0.11))
                yaw(tip, 0.44 * ripple(0.15))
                return
            }
            case 'look_down': {
                const travel = smooth(u, 0, 0.29) - smooth(u, 0.72, 1)
                const bow = smooth(u, 0.22, 0.45) - smooth(u, 0.62, 0.8)
                pose(travel < 1 ? 'walk' : 'idle', timing.walkClip * travel, dt)
                cat.rotation.y += 0.44 * travel
                cat.position.x += 0.44 * travel
                pitch(neck, 0.37 * bow)
                pitch(head, 0.56 * bow)
                yaw(head, 0.26 * bow * wave(2, u))
                pitch(tail, 0.58 * bow)
                return
            }
            case 'sniff': {
                pose('idle', t, dt)
                const twitch = wave(5, u) * hold
                cat.position.x += 0.085 * hold + 0.012 * twitch
                pitch(neck, 0.36 * hold + 0.085 * twitch)
                pitch(head, -0.31 * hold - 0.17 * twitch)
                yaw(head, 0.41 * wave(1.5, u) * hold)
                roll(ear, 0.12 * twitch)
                return
            }
            case 'lick_paw': {
                pose('sit', t, dt)
                const lick = (0.5 + 0.5 * wave(4, u)) * hold
                cat.rotation.y += 0.36 * hold
                pitch(right.arm, -1.93 * hold)
                pitch(right.wrist, -0.31 * hold + 0.2 * lick)
                pitch(neck, 0.26 * hold)
                pitch(head, 0.22 * hold + 0.16 * lick)
                yaw(head, -0.34 * hold)
                pitch(jaw, 0.36 * lick)
                return
            }
            case 'pounce': {
                pose('idle', t, dt)
                const lower = cue.ready ? smooth(u, 0, 0.23) : hold
                const wiggle = wave(3.5, u) * hold
                cat.rotation.y += 0.56 * lower
                crouch(lower)
                yaw(hips, 0.12 * wiggle)
                yaw(spine, -0.15 * wiggle)
                cat.position.z += 0.035 * wiggle
                yaw(tail, 0.8 * wiggle)
                yaw(tip, 0.58 * wave(3.5, u - 0.05) * hold)
                return
            }
            case 'knead': {
                pose('idle', t, dt)
                const rhythm = wave(4, u) * hold
                roll(spine, -0.11 * rhythm)
                pitch(head, 0.34 * hold + 0.07 * Math.abs(rhythm))
                for (const [i, { arm, wrist }] of forelegs.entries()) {
                    const lift = Math.max(0, i === 0 ? rhythm : -rhythm)
                    pitch(arm, -0.85 * lift)
                    pitch(wrist, 1.45 * lift)
                }
                yaw(tip, 0.35 * hold * wave(1.5, u))
                return
            }
        }
    }
    return { perform, crouch, pitch }
}
