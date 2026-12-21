import { MathUtils } from 'three'
import type { Script } from './animation/sequence'
import type { Move } from './braid'
import { timing } from './config'
import { setupControls } from './controls'
import { bindActions, showPosition, showReplay, updateActions, updateHint } from './hud'
import { setupMenu } from './menu'
import { celebrate, isPlaying, setupIdle, stopFinale } from './playback'
import { drawBoard, type Motion, observeBoard, paint } from './renderer'
import { play, requestHint, restart, type Session, start, undo } from './session'

let session: Session | undefined
let motion: Motion | undefined
let animation = 0
let offsets: readonly number[] = []
let focus: ReturnType<typeof controls.highlight> = { active: -1, selected: undefined }

const moving = () => !!motion
const controls = setupControls(
    () => session,
    moving,
    (choice) => {
        if (session && !motion) {
            change(play(session, choice), choice.move)
        }
    },
    refreshFocus,
)

function draw() {
    if (!session) {
        return
    }
    if (isPlaying()) {
        return paint()
    }
    drawBoard(session.row, motion, { ...focus, offsets, choices: session.choices })
}

function refreshFocus() {
    if (!session || isPlaying()) {
        return
    }
    focus = controls.highlight(session.suggested)
    updateHint(session, !!motion, focus.selected)
    draw()
}

function refreshActions(state: Session) {
    controls.lock(!!motion)
    updateActions(state, !!motion)
    refreshFocus()
}

function repeat() {
    if (!session?.won || motion) {
        return
    }
    updateActions(session, false)
    void celebrate(showReplay)
}

function change(next: Session, move?: Move, script?: Script) {
    cancelAnimationFrame(animation)
    if (!move) {
        stopFinale(script)
    }
    const transition = session && move ? { from: session.row, move } : undefined
    session = next
    motion = transition && { ...transition, t: 0 }
    showPosition(next)
    controls.updatePosition(next)
    refreshActions(next)
    if (!transition) {
        return
    }

    const started = performance.now()
    const frame = (now: number) => {
        const t = MathUtils.smoothstep(now - started, 0, timing.moveMs)
        if (t < 1) {
            motion = { ...transition, t }
            draw()
            animation = requestAnimationFrame(frame)
            return
        }
        motion = undefined
        refreshActions(next)
        if (next.won) {
            void celebrate(showReplay)
        }
    }
    animation = requestAnimationFrame(frame)
}

bindActions(
    () => {
        if (!session || motion) {
            return
        }
        session = requestHint(session)
        refreshFocus()
    },
    () => {
        if (!session || motion) {
            return
        }
        const result = undo(session)
        if (result) {
            change(result.next, result.move)
        }
    },
    () => {
        if (session) {
            change(restart(session))
        }
    },
    repeat,
)

setupMenu(
    (level, script) => {
        change(start(level), undefined, script)
    },
    () => {
        cancelAnimationFrame(animation)
        stopFinale()
        controls.reset()
        motion = session = undefined
    },
)
observeBoard((width) => {
    offsets = controls.resize(width)
    draw()
})
setupIdle(() => !!session, moving)
