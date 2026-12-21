// Classical left Garside form in Bₙ: Δ^power followed by simple braids.
// A simple braid is uniquely encoded by the strand order at its bottom.
// Only simple factors use permutations; the full braid keeps their order.
export type Move = Readonly<{ index: number; direction: 1 | -1 }>

export const inverse = ({ index, direction }: Move): Move => ({ index, direction: direction === 1 ? -1 : 1 })

type Simple = readonly number[]
export type Braid = Readonly<{ strands: number; power: number; factors: readonly Simple[] }>

export function identity(strands: number): Braid {
    if (!Number.isSafeInteger(strands) || strands < 2) {
        throw RangeError('Нужно минимум две нити.')
    }
    return { strands, power: 0, factors: [] }
}

export const key = ({ strands, power, factors }: Braid) =>
    `${strands}:${power}:${factors.map((f) => f.join(',')).join('.')}`
export const trivial = ({ power, factors }: Braid) => power === 0 && factors.length === 0

const ordered = (n: number) => Array.from({ length: n }, (_, i) => i)
const reversed = (n: number) => ordered(n).reverse()
const flip = (s: Simple) => s.map((x) => s.length - 1 - x).reverse()

function swap(s: Simple, i: number) {
    const result = s.slice()
    result[i] = s[i + 1]
    result[i + 1] = s[i]
    return result
}

// Move every available common prefix of the right complement of a and b
// across the boundary. An adjacent pair may cross only once in a simple.
function weight(a: Simple, b: Simple): [Simple, Simple] {
    for (let i = 0; i < a.length - 1; i++) {
        const x = b.indexOf(i),
            y = b.indexOf(i + 1)
        if (a[i] < a[i + 1] && x > y) {
            a = swap(a, i)
            const p = b.slice()
            p[x] = i + 1
            p[y] = i
            b = p
            i = -1
        }
    }
    return [a, b]
}

export function append(braid: Braid, { index, direction }: Move): Braid {
    const { strands } = braid
    if (!Number.isInteger(index) || index < 0 || index >= strands - 1) {
        throw RangeError('Недопустимый индекс порождающей.')
    }
    let { power } = braid
    // σᵢ⁻¹ = Δ⁻¹ (Δ σᵢ⁻¹); moving Δ⁻¹ left conjugates every factor.
    const fs = direction === 1 ? braid.factors.slice() : braid.factors.map(flip)
    if (direction === -1) {
        power--
    }
    const factor = swap(direction === 1 ? ordered(strands) : reversed(strands), index)
    if (!factor.every((v, j) => v === j)) {
        fs.push(factor)
    }
    // Recheck both neighbouring boundaries after a transfer.
    let i = fs.length - 2
    while (i >= 0 && i + 1 < fs.length) {
        const [a, b] = weight(fs[i], fs[i + 1])
        if (a === fs[i]) {
            i++
            continue
        }
        fs[i] = a
        fs[i + 1] = b
        if (b.every((v, j) => v === j)) {
            fs.splice(i + 1, 1)
        }
        i = Math.max(0, i - 1)
    }
    while (fs[0]?.every((v, j) => v === strands - 1 - j)) {
        power++
        fs.shift()
    }
    return { strands, power, factors: fs }
}

export const normalize = (strands: number, word: readonly Move[]) => word.reduce(append, identity(strands))

// Deterministic positive lift of a permutation via adjacent swaps.
function lift(simple: Simple) {
    let order = ordered(simple.length)
    const word: number[] = []
    for (let i = 0; i < simple.length; i++) {
        for (let j = order.indexOf(simple[i]); j > i; j--) {
            order = swap(order, j - 1)
            word.push(j)
        }
    }
    return word
}

export function representative({ strands, power, factors }: Braid) {
    const delta = reversed(strands)
    // Pair negative half twists with the longest simples to keep the
    // display compact. Δ⁻¹ s = (s⁻¹ Δ)⁻¹. This need not be geodesic.
    const ranked = factors.map((s, i) => ({ i, length: lift(s).length }))
    ranked.sort((a, b) => b.length - a.length)
    const negative = new Set(ranked.slice(0, Math.max(0, -power)).map((f) => f.i))
    let remaining = negative.size
    const extra = power + remaining
    const half =
        extra < 0
            ? lift(delta)
                  .reverse()
                  .map((n) => -n)
            : lift(delta)
    const out: number[] = []
    for (let i = 0; i < Math.abs(extra); i++) {
        out.push(...half)
    }
    factors.forEach((s, i) => {
        const neg = negative.has(i)
        if (neg) {
            remaining--
        }
        if (remaining % 2) {
            s = flip(s)
        }
        if (neg) {
            const complement = delta.map((c) => s.indexOf(c))
            out.push(
                ...lift(complement)
                    .reverse()
                    .map((n) => -n),
            )
            return
        }
        out.push(...lift(s))
    })
    const reduced: number[] = []
    for (const n of out) {
        if (reduced.at(-1) === -n) {
            reduced.pop()
            continue
        }
        reduced.push(n)
    }
    return reduced
}
