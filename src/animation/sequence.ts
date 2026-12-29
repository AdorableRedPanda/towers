import { timing } from '../config'
import { towerIds } from '../game'

export type Prop = 'pot' | 'yarn'

function jump(
    label: string,
    approach: number,
    flight: number,
    lift: number,
    prepare = 0,
    direction: 1 | -1 = 1,
    target?: Prop,
) {
    return {
        kind: 'jump',
        label,
        approach,
        flight,
        lift,
        prepare,
        direction,
        target,
        duration: prepare + approach + flight,
    } as const
}

function attack(label: string, target: Prop) {
    return jump(label, 0, timing.attackFlight, 0.08, 0, 1, target)
}

export const actions = {
    jump_normal: jump('Обычный', timing.walk, timing.jump, 0),
    jump_careful: jump('Осторожный', 0.62, 1.04, 0, 0.94),
    jump_playful: jump('Игривый', 0.33, 1.04, 0.15, 0.72),
    jump_up: jump('На ступень вверх', 0.25, 1.16, 0.13, 0.48, -1),
    jump_pot: attack('Прыжок на горшок', 'pot'),
    jump_yarn: attack('Прыжок на клубок', 'yarn'),
    stretch: { kind: 'gesture', label: 'Потянуться', duration: 2.65 },
    scratch: { kind: 'gesture', label: 'Почесать за ухом', duration: 2.6 },
    shake: { kind: 'gesture', label: 'Отряхнуться', duration: 1.45 },
    look_down: { kind: 'gesture', label: 'Заглянуть вниз', duration: 2.3 },
    sniff: { kind: 'gesture', label: 'Принюхаться', duration: 1.85 },
    lick_paw: { kind: 'gesture', label: 'Облизать лапку', duration: 2.5 },
    pounce: { kind: 'gesture', label: 'Приготовиться к атаке', duration: 1.4 },
    knead: { kind: 'gesture', label: 'Потоптаться', duration: 3.1 },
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
export type Props = Readonly<Partial<Record<Platform, Prop>>>
export type Scene = Readonly<{ towerCount: number; finale: Script; props: Props }>
export function sequence(script: Script, towerCount: number, startStep = 0) {
    const platforms: Platform[] = ['start', ...towerIds.slice(0, towerCount), 'end']
    let duration = 0
    let position = startStep
    let jumps = 0
    let finish = 0
    const cues = script.map((id, index) => {
        const action = actions[id]
        const start = duration
        const step = position
        let target: Prop | undefined
        let contact = 0
        if (action.kind === 'jump') {
            jumps++
            position += action.direction
            if (position < 0 || position >= platforms.length) {
                throw new RangeError(`Шаг ${index + 1} выходит за край лестницы.`)
            }
            target = action.target
            contact =
                action.prepare + action.approach + (action.flight * (timing.liftOff + timing.flight)) / timing.jumpClip
        }
        if (id === 'pot' || id === 'yarn') {
            target = id
            contact = id === 'pot' ? timing.strike : timing.yarnStrike
        }
        const strike = start + contact
        if (target) {
            const fall = target === 'pot' ? timing.potSlide + timing.potFall : timing.yarnFall
            finish = Math.max(finish, strike + fall)
        }
        duration += action.duration
        const next = actions[script[index + 1]]
        const primed = script[index - 1] === 'pounce'
        const ready = id === 'pounce' && next?.kind === 'jump' && !!next.target
        return { id, step, destination: position, target, strike, ready, primed, start, end: duration, action }
    })
    // Objects can still be falling while the cat starts its next action.
    return { platforms, cues, duration: Math.max(duration, finish), steps: position, jumps }
}
export type Sequence = ReturnType<typeof sequence>
export type Cue = Sequence['cues'][number]
