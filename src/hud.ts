import { representative } from './braid'
import { frontIndex } from './controls'
import { matchesGoal } from './game'
import { formatWord } from './notation'
import { element } from './required'
import type { Session } from './session'

const actions = element<HTMLElement>('#actions')
const finish = element<HTMLElement>('#finish')
const replay = element<HTMLButtonElement>('#replay')
const hint = element('#hint')
const helpButton = element<HTMLButtonElement>('#suggest')
const undoButton = element<HTMLButtonElement>('#undo')
const count = element('#count')
const current = element('#current')

export function showPosition({ braid, moves }: Session) {
    current.textContent = formatWord(representative(braid))
    count.textContent = `Ходов: ${moves.length}`
}

export function updateHint(state: Session, motion: boolean, picked = -1) {
    hint.textContent = hintText(state, motion, picked)
}

function hintText({ row, won, suggested, moves }: Session, motion: boolean, picked: number) {
    if (motion) {
        return 'Переплетение…'
    }
    if (won) {
        return 'Готово! Все башни распутаны и стоят по порядку.'
    }
    if (suggested) {
        const first = frontIndex(suggested.move)
        const second = first + suggested.move.direction
        if (picked < 0) {
            return `Сначала нажмите на башню ${row[first].id}, затем на ${row[second].id}.`
        }
        if (picked === first) {
            return `Теперь нажмите на башню ${row[second].id}.`
        }
    }
    if (picked >= 0) {
        return `Башня ${row[picked].id} пройдёт спереди. Выберите подсвеченную соседнюю башню.`
    }
    if (matchesGoal(row)) {
        return 'Башни на месте, но коса ещё запутана. Сведите слово к e.'
    }
    return moves.length ? '' : 'Нажмите на две соседние башни. Первая пройдёт спереди.'
}

export function updateActions({ won, moves }: Session, motion: boolean) {
    actions.hidden = won && !motion
    finish.hidden = !actions.hidden
    replay.hidden = true
    helpButton.disabled = motion || won
    undoButton.disabled = !moves.length || motion
}

export function bindActions(help: () => void, undo: () => void, restart: () => void, repeat: () => void) {
    replay.onclick = repeat
    helpButton.onclick = help
    undoButton.onclick = undo
    element<HTMLButtonElement>('#reset').onclick = restart
    element<HTMLButtonElement>('#again').onclick = restart
}

export function showReplay(failed: boolean) {
    replay.hidden = false
    if (failed) {
        hint.textContent = 'Готово! Не удалось загрузить финал. Попробуйте ещё раз.'
    }
}
