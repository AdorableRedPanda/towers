import { timing } from './config'
import { loadFinale } from './finale'
import { camera, clearOverlay, paint, scene } from './renderer'

let finale: Awaited<ReturnType<typeof loadFinale>> | undefined
let loading: ReturnType<typeof loadFinale> | undefined
function getFinale() {
    loading ??= loadFinale(scene, camera)
        .then((clip) => {
            finale = clip
            clip.reset()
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
export function stopFinale() {
    generation++
    cancelAnimationFrame(finaleFrame)
    playing = false
    finale?.reset()
}
export async function celebrate(onDone: (failed: boolean) => void) {
    stopFinale()
    const id = generation
    playing = true
    clearOverlay()
    try {
        const clip = await getFinale()
        if (id !== generation) {
            return
        }
        let elapsed = 0,
            previous = performance.now()
        function tick(now: number) {
            const dt = Math.min(timing.maxFrameSeconds, (now - previous) / 1000)
            previous = now
            elapsed += dt
            const done = clip.frame(elapsed, dt)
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
