import { colors } from './config'
import { createLevel, defaultLevel, defaultWord, type Level, towerCounts } from './game'
import { element } from './required'

const key = 'towers.word.v1'
const countKey = 'towers.towerCount.v1'
export function loadLevel() {
    try {
        return createLevel(
            localStorage.getItem(key) ?? defaultWord,
            Number(localStorage.getItem(countKey) ?? towerCounts.default),
        )
    } catch {
        return defaultLevel
    }
}

function exampleWord(n: number) {
    if (n === towerCounts.default) {
        return defaultWord
    }
    return Array.from({ length: n - 1 }, (_, i) => i + 1).join(' ')
}

export function setupEditor(play: (level: Level) => void) {
    const dialog = element<HTMLDialogElement>('#editor')
    const count = element<HTMLInputElement>('#towerCount')
    count.min = String(towerCounts.min)
    count.max = String(towerCounts.max)
    const group = element('#braidGroup')
    const help = element('#wordHelp')
    const word = element<HTMLTextAreaElement>('#word')
    const preview = element<HTMLElement>('#preview')
    const status = element<HTMLElement>('#status')
    const start = element<HTMLButtonElement>('#play')
    const words = new Map<number, string>()
    const example = element<HTMLButtonElement>('#example')
    let draft: Level | undefined
    function update() {
        draft = undefined
        preview.replaceChildren()
        const n = count.valueAsNumber
        example.disabled = !count.validity.valid
        group.textContent = count.validity.valid ? `B${String.fromCodePoint(0x2080 + n)}` : ''
        const range = n === 2 ? 'Доступна одна пара.' : `Номер пары — от 1 до ${n - 1}.`
        help.textContent = count.validity.valid
            ? `${range} Ход 1 проводит первую башню перед второй, −1 — вторую перед первой.`
            : ''
        try {
            draft = createLevel(word.value, n)
            const { initial, scramble } = draft
            status.textContent = `Начальная позиция · ходов в слове — ${scramble.length}`
            for (const { id, height, crossings } of initial) {
                const column = document.createElement('div')
                const bar = document.createElement('b')
                bar.style.height = `${26 + height * 9}px`
                bar.style.backgroundColor = `#${colors[id].toString(16)}`
                bar.textContent = `${id} ${height}`
                column.append(bar, crossings > 0 ? `+${crossings}` : String(crossings))
                preview.append(column)
            }
        } catch (e) {
            status.textContent = e instanceof Error ? e.message : 'Проверьте запись слова.'
        }
        status.classList.toggle('error', !draft)
        start.disabled = !draft
    }
    element<HTMLButtonElement>('#custom').onclick = () => {
        const saved = loadLevel()
        words.clear()
        words.set(saved.towerCount, saved.input)
        count.valueAsNumber = saved.towerCount
        word.value = saved.input
        update()
        dialog.showModal()
        word.select()
    }
    count.oninput = () => {
        if (count.validity.valid) {
            const n = count.valueAsNumber
            word.value = words.get(n) ?? exampleWord(n)
        }
        update()
    }
    word.oninput = () => {
        if (count.validity.valid) {
            words.set(count.valueAsNumber, word.value)
        }
        update()
    }
    example.onclick = () => {
        words.delete(count.valueAsNumber)
        word.value = exampleWord(count.valueAsNumber)
        update()
        word.focus()
    }
    element<HTMLButtonElement>('#close').onclick = () => dialog.close()
    start.onclick = () => {
        if (!draft) {
            return
        }
        try {
            localStorage.setItem(key, draft.input)
            localStorage.setItem(countKey, String(draft.towerCount))
        } catch {
            /* Storage may be unavailable. */
        }
        play(draft)
        dialog.close()
    }
}
