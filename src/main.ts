import { MathUtils } from 'three'
import type { Scene } from './animation/sequence'
import type { Move } from './braid'
import { timing } from './config'
import { setupControls } from './controls'
import { bindActions, showPosition, showReplay, updateActions, updateHint } from './hud'
import { setupMenu } from './menu'
import { celebrate, isPlaying, setupIdle, stopFinale } from './playback'
import { drawBoard, gearPosition, type Motion, observeBoard, paint } from './renderer'
import { play, requestHint, restart, type Session, start, undo } from './session'

let session: Session | undefined
let motion: Motion | undefined
let animation = 0
let focus: ReturnType<typeof controls.highlight> = { active: -1, selected: undefined, progress: 0 }

const moving = () => !!motion
const controls = setupControls(
    () => session,
    moving,
    (choice, progress) => {
        if (session && !motion) {
            change(play(session, choice), choice.move, undefined, progress)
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
    if (focus.selected && focus.progress > 0) {
        const { next, move } = focus.selected
        return drawBoard(next, { from: session.row, move, t: focus.progress }, focus)
    }
    drawBoard(session.row, motion, focus)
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

function change(next: Session, move?: Move, scene?: Scene, progress = 0) {
    cancelAnimationFrame(animation)
    if (!move) {
        stopFinale(scene)
    }
    const transition = session && move ? { from: session.row, move } : undefined
    session = next
    motion = transition && { ...transition, t: progress }
    showPosition(next)
    controls.updatePosition(next)
    if (!move) {
        controls.place(gearPosition)
    }
    refreshActions(next)
    if (!transition) {
        return
    }

    const started = performance.now()
    const frame = (now: number) => {
        const remaining = 1 - progress
        const t = progress + remaining * MathUtils.smoothstep(now - started, 0, timing.moveMs * remaining)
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
    (level, scene) => {
        change(start(level), undefined, scene)
    },
    () => {
        cancelAnimationFrame(animation)
        stopFinale()
        controls.reset()
        motion = session = undefined
    },
)
observeBoard(draw)
setupIdle(() => !!session, moving)
