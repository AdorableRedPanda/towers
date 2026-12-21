import { append, type Braid, identity, inverse, key, type Move, trivial } from './braid'
import { heights, maxWordLength } from './config'
import { parseWord } from './notation'
export type Tower = Readonly<{ id: string; height: number; crossings: number }>
export type Row = readonly Tower[]
export type Choice = Readonly<{ move: Move; next: Row }>
const outOfBounds = ({ height }: Tower) => height < heights.min || height > heights.max

export const towerIds = ['A', 'B', 'C', 'D', 'E'] as const
export const goal: Row = [5, 4, 3, 2, 1].map((height, i) => ({ id: towerIds[i], height, crossings: 0 }))
export const towers = (row: Row) => [6, ...row.map((t) => t.height), 0]
export function apply(row: Row, { index, direction }: Move): Row {
    const next = [...row]
    // Both strands participate in the same signed crossing.
    const cross = (tower: Tower) => ({ ...tower, crossings: tower.crossings + direction })
    const a = cross(row[index]),
        b = cross(row[index + 1])
    if (direction === 1) {
        next[index] = b
        next[index + 1] = { ...a, height: 2 * b.height - a.height }
        return next
    }
    next[index] = { ...b, height: 2 * a.height - b.height }
    next[index + 1] = a
    return next
}

export function options(row: Row): readonly Choice[] {
    return row.slice(1).flatMap((_, index) =>
        ([1, -1] as const)
            .map((direction) => {
                const move = { index, direction }
                return { move, next: apply(row, move) }
            })
            .filter(({ next }) => !next.some(outOfBounds)),
    )
}

function same(a: Row, b: Row) {
    return (
        a.length === b.length &&
        a.every((t, i) => t.id === b[i].id && t.height === b[i].height && t.crossings === b[i].crossings)
    )
}
export const matchesGoal = (row: Row) => same(row, goal)

export const defaultWord = '-2 -2 -1 -4 -4 -3 -2'

export type Level = Readonly<{
    input: string
    initial: Row
    scramble: readonly Move[]
    braid: Braid
    steps: ReadonlyMap<string, number>
    solution: readonly Move[]
}>

export function createLevel(input: string): Level {
    const scramble = parseWord(input, goal.length, maxWordLength)
    let initial = goal
    let braid = identity(goal.length)
    const steps = new Map([[key(braid), 0]])
    for (const [i, m] of scramble.entries()) {
        const next = apply(initial, m)
        const bad = next.find(outOfBounds)
        if (bad) {
            throw Error(
                'Ход ' +
                    (i + 1) +
                    ' (' +
                    (m.index + 1) * m.direction +
                    ') даёт башне ' +
                    bad.id +
                    ' высоту ' +
                    bad.height +
                    '. Допустимо от ' +
                    heights.min +
                    ' до ' +
                    heights.max +
                    '.',
            )
        }
        initial = next
        braid = append(braid, m)
        const state = key(braid)
        if (!steps.has(state)) {
            steps.set(state, i + 1)
        }
    }
    if (trivial(braid)) {
        throw Error('Слово равно e. Коса уже распутана.')
    }
    return { input, initial, scramble, braid, steps, solution: [...scramble].reverse().map(inverse) }
}
export const defaultLevel = createLevel(defaultWord)
