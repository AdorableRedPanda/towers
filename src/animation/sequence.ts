import { timing } from '../config'
import { towerIds } from '../game'

function jump(label: string, approach: number, flight: number, lift: number, prepare = 0) {
    return { kind: 'jump', label, approach, flight, lift, prepare, duration: prepare + approach + flight } as const
}

export const actions = {
    jump_normal: jump('Обычный', timing.walk, timing.jump, 0),
    jump_careful: jump('Осторожный', 0.62, 1.04, 0, 0.94),
    jump_playful: jump('Игривый', 0.33, 1.04, 0.15, 0.72),
    look: { kind: 'gesture', label: 'Осмотреться', duration: 2.4 },
    meow: { kind: 'gesture', label: 'Мяукнуть', duration: 1.6 },
    groom: { kind: 'gesture', label: 'Умыться', duration: 3.8 },
    chase_tail: { kind: 'gesture', label: 'Поймать хвост', duration: 4.4 },
    wave: { kind: 'gesture', label: 'Помахать', duration: 2.15 },
    yarn: { kind: 'prop', label: 'Смахнуть клубок', duration: 1.58 },
    pot: { kind: 'prop', label: 'Сбить цветок', duration: timing.reachEnd },
    sit: { kind: 'rest', label: 'Присесть', duration: 1.8 },
    sleep: { kind: 'rest', label: 'Уснуть', duration: timing.sleepDuration },
    curl: { kind: 'rest', label: 'Покружиться и уснуть', duration: timing.sleepSpin + timing.sleepDuration },
} as const
export type Action = keyof typeof actions
export type Script = readonly Action[]
type Platform = 'start' | (typeof towerIds)[number] | 'end'
export type Props = Readonly<Partial<Record<Platform, 'pot' | 'yarn'>>>
export type Scene = Readonly<{ towerCount: number; finale: Script; props: Props }>
export function sequence(script: Script, towerCount: number) {
    const platforms: Platform[] = ['start', ...towerIds.slice(0, towerCount), 'end']
    let duration = 0
    let steps = 0
    const cues = script.map((id) => {
        const action = actions[id]
        const start = duration
        const step = steps
        if (action.kind === 'jump') {
            steps++
        }
        duration += action.duration
        return { id, step, start, end: duration, action }
    })
    if (steps >= platforms.length) {
        throw new RangeError('Маршрут выходит за край лестницы.')
    }
    // The pot falls independently. Only a final strike needs extra playback time.
    const last = cues.at(-1)
    if (last?.id === 'pot') {
        duration = Math.max(duration, last.start + timing.strike + timing.potSlide + timing.potFall)
    }
    return { platforms, cues, duration, steps }
}
export type Sequence = ReturnType<typeof sequence>
export type Cue = Sequence['cues'][number]
