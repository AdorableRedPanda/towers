import { createProps } from './animation/props'
import { type Scene, sequence } from './animation/sequence'
import { timing } from './config'
import { loadFinale } from './finale'
import { towerCounts } from './game'
import { camera, clearOverlay, configureBoard, paint, roofAnchors, scene } from './renderer'

const props = createProps(roofAnchors)
let board = configureBoard(towerCounts.default)
let plan = sequence([], towerCounts.default)
let paused = false
export function togglePause() {
    paused = !paused
    return paused
}

let finale: Awaited<ReturnType<typeof loadFinale>> | undefined
let loading: ReturnType<typeof loadFinale> | undefined
function getFinale() {
    loading ??= loadFinale(scene, camera)
        .then((clip) => {
            finale = clip
            clip.reset(board)
            return clip
        })
        .catch((error) => {
            loading = undefined
            throw error
        })
    return loading
}
let playing = false
let finaleFrame = 0
let generation = 0
export function stopFinale(level?: Scene, startStep = 0) {
    if (level) {
        board = configureBoard(level.towerCount)
        plan = sequence(level.finale, level.towerCount, startStep)
        props.place(level.props, plan)
    }
    paused = false
    generation++
    cancelAnimationFrame(finaleFrame)
    playing = false
    props.frame(0)
    finale?.reset(board)
}
export async function celebrate(onDone: (failed: boolean) => void, onCue?: (index: number) => void) {
    stopFinale()
    if (!plan.cues.length) {
        return
    }
    const id = generation
    playing = true
    clearOverlay()
    try {
        const clip = await getFinale()
        if (id !== generation) {
            return
        }
        let index = 0
        onCue?.(index)
        let elapsed = 0,
            previous = performance.now()
        function tick(now: number) {
            const dt = Math.min(timing.maxFrameSeconds, (now - previous) / 1000)
            previous = now
            if (paused) {
                finaleFrame = requestAnimationFrame(tick)
                return
            }
            elapsed = Math.min(plan.duration, elapsed + dt)
            while (index + 1 < plan.cues.length && elapsed >= plan.cues[index].end) {
                index++
                onCue?.(index)
            }
            props.frame(elapsed)
            clip.frame(plan, plan.cues[index], elapsed, dt)
            const done = elapsed >= plan.duration
            paint()
            if (done) {
                onDone(false)
                return
            }
            finaleFrame = requestAnimationFrame(tick)
        }
        tick(previous)
    } catch (error) {
        if (id !== generation) {
            return
        }
        console.error(error)
        playing = false
        onDone(true)
    }
}

export const isPlaying = () => playing

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)')
let lastIdle = 0
export function setupIdle(visible: () => boolean, moving: () => boolean) {
    function idleTick(now: number) {
        requestAnimationFrame(idleTick)
        if (!finale || playing || !visible() || document.hidden || now - lastIdle < 1000 / timing.idleFps) {
            return
        }
        lastIdle = now
        finale.idle(now / 1000, reducedMotion.matches)
        if (!moving()) {
            paint()
        }
    }
    void getFinale()
        .then(() => requestAnimationFrame(idleTick))
        .catch(console.error)
}
