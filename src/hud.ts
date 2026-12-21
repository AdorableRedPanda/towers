import { representative } from './braid'
import { type Choice, matchesGoal } from './game'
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

export function updateHint({ row, won, suggested }: Session, motion: boolean, selected?: Choice) {
    if (selected) {
        const {
            move: { index, direction },
            next,
        } = selected
        const front = row[index + (direction === 1 ? 0 : 1)]
        const back = row[index + (direction === 1 ? 1 : 0)]
        const target = next[index + (direction === 1 ? 1 : 0)]
        hint.textContent =
            front.id +
            ' проходит спереди (' +
            front.height +
            ' → ' +
            target.height +
            '), ' +
            back.id +
            ' сзади (' +
            back.height +
            '). Пересечения у обеих: ' +
            (direction === 1 ? '+1' : '−1') +
            '.'
    } else if (motion) hint.textContent = 'Переплетение…'
    else if (won) hint.textContent = 'Готово! Все башни распутаны и стоят по порядку.'
    else if (suggested) {
        const i = suggested.move.index
        hint.textContent = `Выберите оранжевую стрелку под парой ${row[i].id} · ${row[i + 1].id}.`
    } else if (matchesGoal(row)) hint.textContent = 'Башни на месте, но коса ещё запутана. Сведите слово к e.'
    else hint.textContent = 'Выберите пару под башнями. ↷ проводит левую башню спереди, ↶ — правую.'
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
    if (failed) hint.textContent = 'Готово! Не удалось загрузить финал. Попробуйте ещё раз.'
}
