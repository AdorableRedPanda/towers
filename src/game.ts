import {append, identity, key, trivial, type Braid, type Move} from './braid'
import {heights, maxWordLength} from './config'
export type Tower = Readonly<{id:string, height:number, crossings:number}>
export type Row = readonly Tower[]
export type Choice = Readonly<{move:Move, next:Row}>
const outOfBounds=({height}:Tower)=>height<heights.min || height>heights.max

export const goal:Row = [5,4,3,2,1].map((height,i)=>({id:'ABCDE'[i],height,crossings:0}))
export const towers = (row: Row) => [6,...row.map(t=>t.height),0]
export const inverse = ({index, direction}: Move): Move =>
    ({index, direction: direction === 1 ? -1 : 1})


export function apply(row: Row, {index, direction}: Move):Row {
    const next = [...row]
    // Both strands participate in the same signed crossing.
    const cross = (tower: Tower) => ({...tower, crossings:tower.crossings+direction})
    const a = cross(row[index]), b = cross(row[index+1])
    if (direction === 1) {
        next[index] = b
        next[index+1] = {...a, height: 2*b.height-a.height}
    } else {
        next[index] = {...b, height: 2*a.height-b.height}
        next[index+1] = a
    }
    return next
}

export function options(row: Row):readonly Choice[] {
    return row.slice(1).flatMap((_,index) =>
        ([1,-1] as const).map(direction => {
            const move = {index,direction}
            return {move,next:apply(row,move)}
        }).filter(({next})=>!next.some(outOfBounds))
    )
}

function same(a:Row,b:Row){
    return a.length===b.length && a.every((t,i)=>t.id===b[i].id &&
        t.height===b[i].height && t.crossings===b[i].crossings)
}
export const matchesGoal=(row:Row)=>same(row,goal)

export const defaultWord = '-2 -2 -1 -4 -4 -3 -2'

export function parseWord(input:string):readonly Move[]{
    const source=input.trim().replaceAll('−','-')
        .replace(/[₀-₉]/g,c=>String('₀₁₂₃₄₅₆₇₈₉'.indexOf(c)))
        .replace(/[⁻⁺⁰¹²³⁴⁵⁶⁷⁸⁹]+/gu,s=>'^'+Array.from(s,c=>'0123456789-+'['⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺'.indexOf(c)]).join(''))
    if(!source)throw Error('Введите хотя бы одну порождающую.')
    const word:Move[]=[]
    const token=/([+-]?)(?:σ|s)?([0-9]+)(?:\^([+-]?[0-9]+))?/iy
    const separator=/(?:\s*[,·*]\s*|\s+|(?=[σs]))/iy
    let pos=0
    while(pos<source.length){
        token.lastIndex=pos
        const match=token.exec(source)
        if(!match)throw Error('Не удалось прочитать фрагмент «'+source.slice(pos,pos+14)+'». Пример: 1 -2 3.')
        const index=Number(match[2])-1
        if(index<0||index>=goal.length-1)throw Error('Индекс '+match[2]+' вне диапазона 1–4.')
        const exponent=Number(match[3]??1)*(match[1]==='-'?-1:1)
        if(word.length+Math.abs(exponent)>maxWordLength)throw Error('После раскрытия степеней допускается до '+maxWordLength+' ходов.')
        for(let j=0;j<Math.abs(exponent);j++)word.push({index,direction:exponent<0?-1:1})
        pos=token.lastIndex
        if(pos===source.length)break
        separator.lastIndex=pos
        if(!separator.exec(source)||separator.lastIndex===source.length)
            throw Error('Проверьте запись после «'+match[0]+'». Разделяйте числа пробелами.')
        pos=separator.lastIndex
    }
    return word
}

export type Level = Readonly<{
    input:string
    initial:Row
    scramble:readonly Move[]
    braid:Braid
    steps:ReadonlyMap<string,number>
    solution:readonly Move[]
}>

export function createLevel(input:string):Level{
    const scramble=parseWord(input)
    let initial=goal
    let braid=identity
    const steps=new Map([[key(identity),0]])
    for(const [i,m] of scramble.entries()){
        const next=apply(initial,m)
        const bad=next.find(outOfBounds)
        if(bad)throw Error('Ход '+(i+1)+' ('+((m.index+1)*m.direction)+') даёт башне '+bad.id+' высоту '+bad.height+'. Допустимо от '+heights.min+' до '+heights.max+'.')
        initial=next
        braid=append(braid,m)
        const state=key(braid)
        if(!steps.has(state))steps.set(state,i+1)
    }
    if(trivial(braid))throw Error('Слово равно e. Коса уже распутана.')
    return {input,initial,scramble,braid,steps,solution:[...scramble].reverse().map(inverse)}
}
export const defaultLevel=createLevel(defaultWord)

export function suggest(moves:readonly Move[],level:Level=defaultLevel,braid:Braid=moves.reduce(append,level.braid)){
    const {steps,scramble}=level
    const step=steps.get(key(braid))??-1
    if(step>0)return inverse(scramble[step-1])
    if(step===0)return
    // Retrace deviations without repeating moves already reversed.
    const stack:Move[]=[]
    for(const move of moves){
        const last=stack.at(-1)
        if(last && last.index===move.index && last.direction===-move.direction)stack.pop()
        else stack.push(move)
    }
    const last=stack.at(-1)
    return last && inverse(last)
}
