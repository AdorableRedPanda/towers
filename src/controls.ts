import {gesturePx} from './config'
import {goal, type Choice} from './game'
import type {Session} from './session'

export function setupControls(commit:(action:Choice)=>void, redraw:()=>void){
    let choices:Session['choices']=[]
    let motion=false
    let selected:Choice|undefined
    let press:{id:number,dragged:boolean,x:number,y:number,choice:Choice}|undefined
    let hovered=-1
    const strip=document.querySelector<HTMLElement>('#pairs')!
    const groups=goal.slice(1).map((_,index)=>{
        const group=document.createElement('div')
        group.className='pair'
        group.setAttribute('role','group')
        const label=document.createElement('strong')
        group.append(label)
        const actions=([-1,1] as const).map(direction=>{
            const button=document.createElement('button')
            button.textContent=direction===1?'↷':'↶'
            group.append(button)
            const choice=()=>choices.find(c=>c.move.index===index && c.move.direction===direction)
            function preview(){
                if(!motion && !press)focusChoice(choice(),index)
            }
            button.onpointerenter=preview
            button.onfocus=preview
            button.onpointerleave=()=>{if(!press&&!motion)focusChoice(undefined,index)}
            button.onpointerdown=e=>{
                const action=choice()
                if(!action||motion||press||e.button!==0)return
                button.setPointerCapture(e.pointerId)
                press={id:e.pointerId,x:e.clientX,y:e.clientY,dragged:false,choice:action}
                focusChoice(action,index)
            }
            button.onpointermove=e=>{
                if(!press||press.id!==e.pointerId)return
                focusChoice(gesture(e),index)
            }
            button.onpointerup=e=>{
                if(!press||press.id!==e.pointerId)return
                const action=gesture(e)
                if(action && action===selected)commit(action)
                else cancel()
            }
            button.onpointercancel=button.onlostpointercapture=e=>{
                if(press?.id===e.pointerId)cancel()
            }
            button.onclick=e=>{
                const action=choice()
                if(e.detail===0 && action && !motion && !press)commit(action)
            }
            return {button,direction,choice}
        })
        group.onpointerenter=()=>{if(!press&&!motion)focusChoice(undefined,index)}
        group.onpointerleave=()=>{if(!press)cancel()}
        group.addEventListener('focusout',e=>{if(!group.contains(e.relatedTarget as Node)&&!press)cancel()})
        strip.append(group)
        return {group,label,actions}
    })

    function gesture(e:PointerEvent){
        if(!press)return
        const dx=e.clientX-press.x,dy=e.clientY-press.y
        if(Math.hypot(dx,dy)>=gesturePx.dragThreshold)press.dragged=true
        if(!press.dragged || (dx*press.choice.move.direction>gesturePx.minTravel && Math.abs(dy)<gesturePx.maxVerticalDrift && Math.abs(dx)<gesturePx.maxTravel))return press.choice
    }
    function focusChoice(choice:Choice|undefined,index:number){
        if(index!==hovered || choice!==selected){
            hovered=index
            selected=choice
            redraw()
        }
    }
    function cancel(){
        press=undefined
        focusChoice(undefined,-1)
    }

    window.addEventListener('blur',cancel)
    window.addEventListener('keydown',e=>{if(e.key==='Escape')cancel()})

    function reset(){
        hovered=-1
        selected=press=undefined
    }

    function update(state:Session, moving:boolean, suggested?:Choice):Selection{
        choices=state.choices
        motion=moving
        strip.style.pointerEvents=moving?'none':'auto'
        const active=hovered>=0?hovered:suggested?.move.index??-1
        const {row}=state
        groups.forEach(({group,label,actions},i)=>{
            const a=row[i],b=row[i+1]
            label.textContent=a.id+' · '+b.id
            group.setAttribute('aria-label','Пара '+a.id+' и '+b.id)
            group.classList.toggle('active',i===active)
            group.classList.toggle('empty',!actions.some(item=>item.choice()))
            for(const {button,direction,choice} of actions){
                const c=choice()
                button.disabled=!c||!!motion
                button.hidden=!c
                button.classList.toggle('marked',!!c && (c===selected || c===suggested))
                const front=direction===1?a:b,back=direction===1?b:a
                button.setAttribute('aria-label',front.id+' перед '+back.id)
            }
        })
        const centers=groups.map(({group})=>{
            if(moving||group.classList.contains('empty'))return
            const rect=group.getBoundingClientRect()
            return rect.left+rect.width/2
        })
        return {active,selected,centers}
    }

    return {reset,update,setWidth:(width:number)=>strip.style.setProperty('--pairs-width',width+'px')}
}

export type Selection = Readonly<{
    active:number
    selected:Choice|undefined
    centers:readonly (number|undefined)[]
}>
