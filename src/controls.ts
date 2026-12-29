import { gesturePx } from './config'
import type { Choice } from './game'
import type { gearPosition } from './renderer'
import { element } from './required'
import type { Session } from './session'

interface PointerPress {
    id: number
    dragged: boolean
    x: number
    y: number
    index: number
    width: number
    choice?: Choice
}

export function setupControls(
    current: () => Session | undefined,
    moving: () => boolean,
    commit: (action: Choice, progress: number) => void,
    onFocus: () => void,
) {
    let selected: Choice | undefined
    let press: PointerPress | undefined
    let hovered = -1
    let progress = 0
    const strip = element<HTMLElement>('#pairs')
    let groups: ReturnType<typeof createGroup>[] = []
    function createGroup(index: number) {
        const group = document.createElement('div')
        group.className = 'pair'
        group.setAttribute('role', 'group')
        const actions = ([-1, 1] as const).map((direction) => {
            const button = document.createElement('button')
            button.type = 'button'
            button.dataset.direction = String(direction)
            group.append(button)
            const choice = () =>
                current()?.choices.find((c) => c.move.index === index && c.move.direction === direction)
            function preview() {
                if (!moving() && !press) {
                    focusChoice(choice(), index)
                }
            }
            button.onpointerenter = preview
            button.onfocus = preview
            button.onpointerleave = () => {
                if (!press && !moving()) {
                    focusChoice(undefined, index)
                }
            }
            button.onclick = (e) => {
                const action = choice()
                if (e.detail === 0 && action && !moving() && !press) {
                    commit(action, 0)
                }
            }
            return { button, direction, choice }
        })
        group.onpointerdown = (e) => {
            if (moving() || press || e.button !== 0) {
                return
            }
            const action = actions.find(({ button }) => button === e.target)?.choice()
            group.setPointerCapture(e.pointerId)
            press = {
                id: e.pointerId,
                index,
                x: e.clientX,
                y: e.clientY,
                dragged: false,
                width: group.getBoundingClientRect().width,
                choice: action,
            }
            focusChoice(action, index)
        }
        group.onpointermove = (e) => {
            if (press?.id === e.pointerId) {
                previewDrag(e)
            }
        }
        group.onpointerup = (e) => {
            if (press?.id !== e.pointerId) {
                return
            }
            const action = previewDrag(e)
            if (!action) {
                cancel()
                return
            }
            commit(action, progress)
        }
        group.onpointercancel = group.onlostpointercapture = (e) => {
            if (press?.id === e.pointerId) {
                cancel()
            }
        }
        group.onpointerenter = () => {
            if (!press && !moving()) {
                focusChoice(undefined, index)
            }
        }
        group.onpointerleave = () => {
            if (!press) {
                cancel()
            }
        }
        group.addEventListener('focusout', (e) => {
            if (!group.contains(e.relatedTarget as Node) && !press) {
                cancel()
            }
        })
        strip.append(group)
        return { group, actions }
    }

    function previewDrag(e: PointerEvent) {
        if (!press) {
            return
        }
        const dx = e.clientX - press.x,
            dy = e.clientY - press.y
        if (Math.hypot(dx, dy) >= gesturePx.dragThreshold) {
            press.dragged = true
        }
        if (!press.dragged) {
            return press.choice
        }
        const distance = Math.abs(dx)
        const action =
            distance >= Math.abs(dy)
                ? groups[press.index].actions.find((a) => a.direction === Math.sign(dx))?.choice()
                : undefined
        const fraction = action ? Math.min(0.7, distance / (2 * press.width)) : 0
        focusChoice(action, press.index, fraction)
        return distance >= gesturePx.minTravel ? action : undefined
    }
    function focusChoice(choice: Choice | undefined, index: number, fraction = 0) {
        if (index !== hovered || choice !== selected || progress !== fraction) {
            progress = fraction
            hovered = index
            selected = choice
            onFocus()
        }
    }
    function cancel() {
        press = undefined
        focusChoice(undefined, -1)
    }

    window.addEventListener('blur', cancel)
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            cancel()
        }
    })

    function reset() {
        hovered = -1
        progress = 0
        selected = press = undefined
    }

    function updatePosition({ row, choices }: Session) {
        reset()
        if (groups.length !== row.length - 1) {
            strip.replaceChildren()
            groups = Array.from({ length: row.length - 1 }, (_, index) => createGroup(index))
        }
        groups.forEach(({ group, actions }, i) => {
            const a = row[i],
                b = row[i + 1]
            group.setAttribute('aria-label', `Пара ${a.id} и ${b.id}`)
            group.hidden = !choices.some((c) => c.move.index === i)
            for (const { button, direction, choice } of actions) {
                button.disabled = !choice()
                const front = direction === 1 ? a : b,
                    back = direction === 1 ? b : a
                button.setAttribute(
                    'aria-label',
                    `${direction === 1 ? 'Вправо' : 'Влево'} · ${front.id} перед ${back.id}`,
                )
            }
        })
    }

    function lock(locked: boolean) {
        strip.hidden = locked
    }

    function highlight(suggested?: Choice) {
        const active = hovered >= 0 ? hovered : (suggested?.move.index ?? -1)
        groups.forEach(({ actions }) => {
            for (const { button, choice } of actions) {
                const c = choice()
                button.classList.toggle('marked', !!c && c === (selected ?? suggested))
            }
        })
        return { active, selected, progress }
    }

    function place(project: typeof gearPosition) {
        groups.forEach(({ group }, i) => {
            const { left, top, width } = project(i)
            group.style.left = `${left * 100}%`
            group.style.top = `${top * 100}%`
            group.style.width = `${width * 100}%`
        })
    }

    return { reset, updatePosition, lock, highlight, place }
}
