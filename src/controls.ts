import { gesturePx } from './config'
import type { Choice } from './game'
import { element } from './required'
import type { Session } from './session'

interface PointerPress {
    id: number
    dragged: boolean
    x: number
    y: number
    choice: Choice
}

export function setupControls(
    current: () => Session | undefined,
    moving: () => boolean,
    commit: (action: Choice) => void,
    onFocus: () => void,
) {
    let selected: Choice | undefined
    let press: PointerPress | undefined
    let hovered = -1
    const strip = element<HTMLElement>('#pairs')
    let groups: ReturnType<typeof createGroup>[] = []
    function createGroup(index: number) {
        const group = document.createElement('div')
        group.className = 'pair'
        group.setAttribute('role', 'group')
        const label = document.createElement('strong')
        group.append(label)
        const actions = ([-1, 1] as const).map((direction) => {
            const button = document.createElement('button')
            button.textContent = direction === 1 ? '↷' : '↶'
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
            button.onpointerdown = (e) => {
                const action = choice()
                if (!action || moving() || press || e.button !== 0) {
                    return
                }
                button.setPointerCapture(e.pointerId)
                press = { id: e.pointerId, x: e.clientX, y: e.clientY, dragged: false, choice: action }
                focusChoice(action, index)
            }
            button.onpointermove = (e) => {
                if (!press || press.id !== e.pointerId) {
                    return
                }
                focusChoice(gesture(e), index)
            }
            button.onpointerup = (e) => {
                if (!press || press.id !== e.pointerId) {
                    return
                }
                const action = gesture(e)
                if (!action || action !== selected) {
                    cancel()
                    return
                }
                commit(action)
            }
            button.onpointercancel = button.onlostpointercapture = (e) => {
                if (press?.id === e.pointerId) {
                    cancel()
                }
            }
            button.onclick = (e) => {
                const action = choice()
                if (e.detail === 0 && action && !moving() && !press) {
                    commit(action)
                }
            }
            return { button, direction, choice }
        })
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
        return { group, label, actions }
    }

    function gesture(e: PointerEvent) {
        if (!press) {
            return
        }
        const dx = e.clientX - press.x,
            dy = e.clientY - press.y
        if (Math.hypot(dx, dy) >= gesturePx.dragThreshold) {
            press.dragged = true
        }
        if (
            !press.dragged ||
            (dx * press.choice.move.direction > gesturePx.minTravel &&
                Math.abs(dy) < gesturePx.maxVerticalDrift &&
                Math.abs(dx) < gesturePx.maxTravel)
        ) {
            return press.choice
        }
    }
    function focusChoice(choice: Choice | undefined, index: number) {
        if (index !== hovered || choice !== selected) {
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
        selected = press = undefined
    }

    function updatePosition({ row, choices }: Session) {
        reset()
        if (groups.length !== row.length - 1) {
            strip.replaceChildren()
            groups = Array.from({ length: row.length - 1 }, (_, index) => createGroup(index))
            strip.style.setProperty('--pairs', String(groups.length))
        }
        groups.forEach(({ group, label, actions }, i) => {
            const a = row[i],
                b = row[i + 1]
            label.textContent = `${a.id} · ${b.id}`
            group.setAttribute('aria-label', `Пара ${a.id} и ${b.id}`)
            group.classList.toggle('empty', !choices.some((c) => c.move.index === i))
            for (const { button, direction, choice } of actions) {
                button.hidden = !choice()
                const front = direction === 1 ? a : b,
                    back = direction === 1 ? b : a
                button.setAttribute('aria-label', `${front.id} перед ${back.id}`)
            }
        })
    }

    function lock(locked: boolean) {
        strip.style.pointerEvents = locked ? 'none' : 'auto'
        for (const { actions } of groups) {
            for (const { button } of actions) {
                button.disabled = locked || !!button.hidden
            }
        }
    }

    function highlight(suggested?: Choice) {
        const active = hovered >= 0 ? hovered : (suggested?.move.index ?? -1)
        groups.forEach(({ group, actions }, i) => {
            group.classList.toggle('active', i === active)
            for (const { button, choice } of actions) {
                const c = choice()
                button.classList.toggle('marked', !!c && (c === selected || c === suggested))
            }
        })
        return { active, selected }
    }

    // Both the strip and the canvas are centered on the same axis.
    function resize(width: number) {
        strip.style.setProperty('--pairs-width', `${width}px`)
        const spacing = strip.getBoundingClientRect().width / groups.length
        return groups.map((_, i) => (i - (groups.length - 1) / 2) * spacing)
    }

    return { reset, updatePosition, lock, highlight, resize }
}
