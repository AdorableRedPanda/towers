import type { Move } from './braid'
import type { Choice } from './game'
import { towerPosition } from './renderer'
import { element } from './required'
import type { Session } from './session'

export function frontIndex(move: Move) {
    return move.index + (move.direction === -1 ? 1 : 0)
}

export function setupControls(commit: (action: Choice) => void, onFocus: () => void) {
    const strip = element<HTMLElement>('#towers')
    let buttons: HTMLButtonElement[] = []
    let picked = -1
    let hovered = -1

    function reset() {
        picked = hovered = -1
    }

    function cancel() {
        if (picked >= 0) {
            reset()
            onFocus()
        }
    }
    window.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
            cancel()
        }
    })
    element('#input').onclick = cancel

    function updatePosition({ row, choices }: Session) {
        reset()
        strip.replaceChildren()
        buttons = row.map(({ id, height }, index) => {
            const button = document.createElement('button')
            button.type = 'button'
            button.setAttribute('aria-label', `Башня ${id}, высота ${height}`)
            const bounds = towerPosition(index, height)
            button.style.left = `${bounds.left * 100}%`
            button.style.top = `${bounds.top * 100}%`
            button.style.width = `${bounds.width * 100}%`
            button.style.height = `${bounds.height * 100}%`
            button.onclick = () => {
                if (picked === index) {
                    cancel()
                    return
                }
                if (picked < 0) {
                    picked = index
                    onFocus()
                    return
                }
                const action = choices.find(
                    ({ move }) => frontIndex(move) === picked && picked + move.direction === index,
                )
                if (action) {
                    commit(action)
                }
            }
            button.onpointerenter = button.onfocus = () => {
                hovered = index
                onFocus()
            }
            button.onpointerleave = button.onblur = () => {
                hovered = -1
                onFocus()
            }
            strip.append(button)
            return button
        })
    }

    function highlight({ choices, suggested }: Session) {
        const targets = choices.filter(({ move }) => frontIndex(move) === picked)
        const neighbors = targets.map(({ move }) => picked + move.direction)
        const selected = targets.find(({ move }) => picked + move.direction === hovered)
        const first = suggested ? frontIndex(suggested.move) : -1
        const hint = suggested && first === picked ? first + suggested.move.direction : first
        buttons.forEach((button, index) => {
            button.disabled =
                picked < 0
                    ? !choices.some(({ move }) => frontIndex(move) === index)
                    : index !== picked && !neighbors.includes(index)
            button.setAttribute('aria-pressed', String(index === picked))
        })
        const showHint = picked < 0 || first === picked
        const move = selected?.move ?? (showHint ? suggested?.move : undefined)
        return {
            active: move?.index ?? -1,
            direction: move?.direction,
            selected,
            picked,
            neighbors,
            hint: showHint ? hint : -1,
        }
    }

    function lock(locked: boolean) {
        strip.hidden = locked
    }

    return { reset, updatePosition, lock, highlight }
}
