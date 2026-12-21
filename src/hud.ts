import {formatWord} from './notation'
import {representative} from './braid'
import {matchesGoal, type Choice} from './game'
import type {Session} from './session'

const actions=document.querySelector<HTMLElement>('#actions')!
const finish=document.querySelector<HTMLElement>('#finish')!
const replay=document.querySelector<HTMLButtonElement>('#replay')!
const hint=document.querySelector('#hint')!
const helpButton=document.querySelector<HTMLButtonElement>('#suggest')!
const undoButton=document.querySelector<HTMLButtonElement>('#undo')!
const count=document.querySelector('#count')!
const current=document.querySelector('#current')!

export function showPosition({braid,moves}:Session){
    current.textContent=formatWord(representative(braid))
    count.textContent='Ходов: '+moves.length
}

export function updateHint({row,won,suggested}:Session, motion:boolean, selected?:Choice){
    if(selected){
        const {move:{index,direction},next}=selected
        const front=row[index+(direction===1?0:1)]
        const back=row[index+(direction===1?1:0)]
        const target=next[index+(direction===1?1:0)]
        hint.textContent=front.id+' проходит спереди ('+front.height+' → '+target.height+'), '+back.id+' сзади ('+back.height+'). Пересечения у обеих: '+(direction===1?'+1':'−1')+'.'
    }else if(motion)hint.textContent='Переплетение…'
    else if(won)hint.textContent='Готово! Все башни распутаны и стоят по порядку.'
    else if(suggested){
        const i=suggested.move.index
        hint.textContent='Выберите оранжевую стрелку под парой '+row[i].id+' · '+row[i+1].id+'.'
    }else if(matchesGoal(row))hint.textContent='Башни на месте, но коса ещё запутана. Сведите слово к e.'
    else hint.textContent='Выберите пару под башнями. ↷ проводит левую башню спереди, ↶ — правую.'
}

export function updateActions({won,moves}:Session,motion:boolean){
    actions.hidden=won&&!motion
    finish.hidden=!actions.hidden
    replay.hidden=true
    helpButton.disabled=motion||won
    undoButton.disabled=!moves.length||motion
}

export function bindActions(help:()=>void,undo:()=>void,restart:()=>void,repeat:()=>void){
    replay.onclick=repeat
    helpButton.onclick=help
    undoButton.onclick=undo
    document.querySelector<HTMLButtonElement>('#reset')!.onclick=restart
    document.querySelector<HTMLButtonElement>('#again')!.onclick=restart
}

export function showReplay(failed:boolean){
    replay.hidden=false
    if(failed)hint.textContent='Готово! Не удалось загрузить финал. Попробуйте ещё раз.'
}
