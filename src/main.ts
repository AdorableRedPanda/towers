import {MathUtils} from 'three'
import type {Move} from './braid'
import {timing} from './config'
import {setupControls} from './controls'
import type {Choice} from './game'
import {bindActions, showPosition, updateHint} from './hud'
import {setupMenu} from './menu'
import {celebrate, isPlaying, setupIdle, stopFinale} from './playback'
import {drawBoard, observeBoard, paint, type Motion} from './renderer'
import {hintFor, play, start, undo, type Session} from './session'

let session:Session|undefined
let suggested:Choice|undefined
let motion:Motion|undefined
let animation=0

const controls=setupControls(choice=>{
    if(session && !motion)change(play(session,choice),choice.move)
},render)

function render(){
    if(!session)return
    if(isPlaying())return paint()
    const selection=controls.update(session,!!motion,suggested)
    updateHint(session,!!motion,selection.selected,suggested)
    drawBoard(session.row,motion,selection)
}

function change(next:Session,move?:Move){
    cancelAnimationFrame(animation)
    if(!move)stopFinale()
    const previous=session
    session=next
    suggested=undefined
    controls.reset()
    showPosition(next)
    if(!previous || !move){
        motion=undefined
        return render()
    }
    const from=previous.row
    const transition={from,move}
    const started=performance.now()
    function frame(now:number){
        const t=MathUtils.smoothstep(now-started,0,timing.moveMs)
        motion=t<1 ? {...transition,t} : undefined
        if(motion && now>started){
            drawBoard(next.row,motion,{active:-1,selected:undefined,centers:[]})
        }else render()
        if(motion)animation=requestAnimationFrame(frame)
        else if(next.won)void celebrate()
    }
    frame(started)
}

bindActions(()=>{
    if(!session)return
    suggested=hintFor(session)
    render()
},()=>{
    if(!session || motion)return
    const result=undo(session)
    if(result)change(result.next,result.move)
},()=>{
    if(session)change(start(session.level))
})

setupMenu(level=>change(start(level)),()=>{
    cancelAnimationFrame(animation)
    stopFinale()
    controls.reset()
    motion=session=undefined
})
observeBoard(width=>{
    controls.setWidth(width)
    render()
})
setupIdle(()=>!!session,()=>!!motion)
