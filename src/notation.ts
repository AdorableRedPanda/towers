import type { Move } from './braid'

export function parseWord(input: string, strands: number, maxWordLength: number): readonly Move[] {
    const source = input
        .trim()
        .replaceAll('−', '-')
        .replace(/[₀-₉]/g, (c) => String('₀₁₂₃₄₅₆₇₈₉'.indexOf(c)))
        .replace(
            /[⁻⁺⁰¹²³⁴⁵⁶⁷⁸⁹]+/gu,
            (s) => `^${Array.from(s, (c) => '0123456789-+'['⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺'.indexOf(c)]).join('')}`,
        )
    if (!source) {
        throw Error('Введите хотя бы одну порождающую.')
    }
    const word: Move[] = []
    const token = /([+-]?)(?:σ|s)?([0-9]+)(?:\^([+-]?[0-9]+))?/iy
    const separator = /(?:\s*[,·*]\s*|\s+|(?=[σs]))/iy
    let pos = 0
    while (pos < source.length) {
        token.lastIndex = pos
        const match = token.exec(source)
        if (!match) {
            throw Error(`Не удалось прочитать фрагмент «${source.slice(pos, pos + 14)}». Пример: 1 -2 3.`)
        }
        const index = Number(match[2]) - 1
        if (index < 0 || index >= strands - 1) {
            throw Error(`Индекс ${match[2]} вне диапазона 1–${strands - 1}.`)
        }
        const exponent = Number(match[3] ?? 1) * (match[1] === '-' ? -1 : 1)
        if (word.length + Math.abs(exponent) > maxWordLength) {
            throw Error(`После раскрытия степеней допускается до ${maxWordLength} ходов.`)
        }
        for (let j = 0; j < Math.abs(exponent); j++) {
            word.push({ index, direction: exponent < 0 ? -1 : 1 })
        }
        pos = token.lastIndex
        if (pos === source.length) {
            break
        }
        separator.lastIndex = pos
        if (!separator.exec(source) || separator.lastIndex === source.length) {
            throw Error(`Проверьте запись после «${match[0]}». Разделяйте числа пробелами.`)
        }
        pos = separator.lastIndex
    }
    return word
}

export function formatWord(word: readonly number[]) {
    if (!word.length) {
        return 'e'
    }
    const parts: string[] = []
    for (let i = 0; i < word.length; ) {
        let j = i + 1
        while (word[j] === word[i]) {
            j++
        }
        const count = j - i
        const exponent =
            count === 1 && word[i] > 0
                ? ''
                : (word[i] < 0 ? '⁻' : '') + Array.from(String(count), (c) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(c)]).join('')
        parts.push(`σ${String(Math.abs(word[i])).replace(/\d/g, (d) => '₀₁₂₃₄₅₆₇₈₉'[Number(d)])}${exponent}`)
        i = j
    }
    return parts.join(' ')
}
