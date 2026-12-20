export type Move = { index: number, direction: 1 | -1 }
export type Tower = { id: string, height: number, crossings: number }
export const initial = [4,4,5,5,3].map((height,i)=>({id:'ABCDE'[i],height,crossings:0}))
export const towers = (row: Tower[]) => [6,...row.map(t=>t.height),0]
export const inverse = ({index, direction}: Move): Move =>
    ({index, direction: direction === 1 ? -1 : 1})


export function apply(row: Tower[], {index, direction}: Move) {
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

export function options(row: Tower[]) {
    return row.slice(1).flatMap((_,index) =>
        ([1,-1] as const).map(direction => {
            const move = {index,direction}
            return {move,next:apply(row,move)}
        }).filter(({next})=>next.every(t=>t.height>=0 && t.height<=8))
    )
}

export function water(levels: number[]) {
    let flowing = true
    return levels.map((v,i) => {
        if (i) flowing &&= levels[i-1] >= v && levels[i-1] - v <= 1
        return flowing
    })
}
