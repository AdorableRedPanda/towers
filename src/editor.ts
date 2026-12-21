import { colors } from './config'
import { createLevel, defaultLevel, defaultWord, type Level } from './game'
import { element } from './required'

const key = 'towers.word.v1'
export function loadLevel() {
    try {
        return createLevel(localStorage.getItem(key) ?? defaultWord)
    } catch {
        return defaultLevel
    }
}

export function setupEditor(play: (level: Level) => void) {
    const dialog = element<HTMLDialogElement>('#editor')
    const word = element<HTMLTextAreaElement>('#word')
    const preview = element<HTMLElement>('#preview')
    const status = element<HTMLElement>('#status')
    const start = element<HTMLButtonElement>('#play')
    let draft: Level | undefined
    function update() {
        draft = undefined
        preview.replaceChildren()
        try {
            draft = createLevel(word.value)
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
        word.value = loadLevel().input
        update()
        dialog.showModal()
        word.select()
    }
    word.oninput = update
    element<HTMLButtonElement>('#example').onclick = () => {
        word.value = defaultWord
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
        } catch {
            /* Storage may be unavailable. */
        }
        play(draft)
        dialog.close()
    }
}
