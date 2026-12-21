import {loadFinale} from './finale'
import {camera,scene,paint,clearOverlay} from './renderer'
import {timing} from './config'

const actions=document.querySelector<HTMLElement>('#actions')!
const finish=document.querySelector<HTMLElement>('#finish')!
const replay=document.querySelector<HTMLButtonElement>('#replay')!
let finale:Awaited<ReturnType<typeof loadFinale>>|undefined
let loading:ReturnType<typeof loadFinale>|undefined
function getFinale(){
    return loading??=loadFinale(scene,camera).then(clip=>{
        finale=clip
        clip.reset()
        return clip
    }).catch(error=>{
        loading=undefined
        throw error
    })
}
let playing=false
let finaleFrame=0
let generation=0
export function stopFinale(){
    actions.hidden=false
    finish.hidden=true
    generation++
    cancelAnimationFrame(finaleFrame)
    playing=false
    finale?.reset()
    replay.hidden=true
}
export async function celebrate(){
    stopFinale()
    const id=generation
    playing=true
    actions.hidden=true
    finish.hidden=false
    clearOverlay()
    try{
        const clip=await getFinale()
        if(id!==generation)return
        let elapsed=0,previous=performance.now()
        function tick(now:number){
            const dt=Math.min(timing.maxFrameSeconds,(now-previous)/1000)
            previous=now
            elapsed+=dt
            const done=clip.frame(elapsed,dt)
            paint()
            if(done)replay.hidden=false
            else finaleFrame=requestAnimationFrame(tick)
        }
        tick(previous)
    }catch(error){
        if(id!==generation)return
        console.error(error)
        playing=false
        replay.hidden=false
        document.querySelector('#hint')!.textContent='Готово! Не удалось загрузить финал. Попробуйте ещё раз.'
    }
}

replay.onclick=celebrate
export const isPlaying=()=>playing

const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
let lastIdle=0
export function setupIdle(visible:()=>boolean,moving:()=>boolean){
    function idleTick(now:number){
        requestAnimationFrame(idleTick)
        if(!finale || playing || !visible() || document.hidden || now-lastIdle<1000/timing.idleFps)return
        lastIdle=now
        finale.idle(now/1000,reducedMotion.matches)
        if(!moving())paint()
    }
    void getFinale().then(()=>requestAnimationFrame(idleTick)).catch(console.error)
}
