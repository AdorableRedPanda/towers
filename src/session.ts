import {append, trivial, type Braid, type Move} from './braid'
import {apply, inverse, options, suggest, type Choice, type Level, type Row} from './game'

export type Session = Readonly<{
    level: Level
    row: Row
    braid: Braid
    moves: readonly Move[]
    choices: readonly Choice[]
    won: boolean
}>

function position(level:Level, row:Row, braid:Braid, moves:readonly Move[]):Session {
    const won=trivial(braid)
    return {level,row,braid,moves,won,choices:won ? [] : options(row)}
}

export function start(level:Level){
    return position(level,level.initial,level.braid,[])
}

export function play(state:Session, choice:Choice){
    if(!state.choices.includes(choice))throw Error('Ход недоступен в текущей позиции.')
    const {level,braid,moves}=state
    return position(level,choice.next,append(braid,choice.move),[...moves,choice.move])
}

export function undo(state:Session){
    const last=state.moves.at(-1)
    if(!last)return
    const move=inverse(last)
    const next=position(state.level,apply(state.row,move),append(state.braid,move),state.moves.slice(0,-1))
    return {move,next}
}

export function hintFor({level,braid,moves,choices}:Session){
    const move=suggest(moves,level,braid)
    return choices.find(c=>c.move.index===move?.index && c.move.direction===move.direction)
}
