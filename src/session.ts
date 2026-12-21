import { append, type Braid, inverse, key, type Move, trivial } from './braid'
import { apply, type Choice, type Level, options, type Row } from './game'

export type Session = Readonly<{
    level: Level
    row: Row
    braid: Braid
    moves: readonly Move[]
    choices: readonly Choice[]
    suggested?: Choice
    won: boolean
}>

function position(level: Level, row: Row, braid: Braid, moves: readonly Move[]): Session {
    const won = trivial(braid)
    return { level, row, braid, moves, won, choices: won ? [] : options(row) }
}

export function start(level: Level) {
    return position(level, level.initial, level.braid, [])
}

export function play(state: Session, choice: Choice) {
    if (!state.choices.includes(choice)) {
        throw Error('Ход недоступен в текущей позиции.')
    }
    const { level, braid, moves } = state
    return position(level, choice.next, append(braid, choice.move), [...moves, choice.move])
}

export function undo(state: Session) {
    const last = state.moves.at(-1)
    if (!last) {
        return
    }
    const move = inverse(last)
    const next = position(state.level, apply(state.row, move), append(state.braid, move), state.moves.slice(0, -1))
    return { move, next }
}

export function restart(state: Session) {
    return start(state.level)
}

export function requestHint(state: Session): Session {
    const move = suggest(state)
    const suggested = state.choices.find((c) => c.move.index === move?.index && c.move.direction === move.direction)
    return { ...state, suggested }
}

function suggest({ level, braid, moves }: Session) {
    const { steps, scramble } = level
    const step = steps.get(key(braid)) ?? -1
    if (step > 0) {
        return inverse(scramble[step - 1])
    }
    if (step === 0) {
        return
    }
    // Retrace deviations without repeating moves already reversed.
    const stack: Move[] = []
    for (const move of moves) {
        const last = stack.at(-1)
        if (last && last.index === move.index && last.direction === -move.direction) {
            stack.pop()
            continue
        }
        stack.push(move)
    }
    const last = stack.at(-1)
    return last && inverse(last)
}
