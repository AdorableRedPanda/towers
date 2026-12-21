// Classical left Garside form in B5: Δ^power followed by simple braids.
// A simple braid is uniquely encoded by the strand order at its bottom.
// Only simple factors use permutations; the full braid keeps their order.
export type Move = Readonly<{index: number, direction: 1 | -1}>

const one='01234'
const delta='43210'
export type Braid=Readonly<{power:number, factors:readonly string[]}>
export const identity:Braid={power:0,factors:[]}
export const key=({power,factors}:Braid)=>power+':'+factors.join('.')
export const trivial=({power,factors}:Braid)=>power===0 && factors.length===0

function swap(s:string,i:number){
    return s.slice(0,i)+s[i+1]+s[i]+s.slice(i+2)
}
function flip(s:string){
    return Array.from(s,c=>delta[Number(c)]).reverse().join('')
}

// Move every available common prefix of the right complement of a and b
// across the boundary. An adjacent pair may cross only once in a simple.
function weight(a:string,b:string):[string,string]{
    for(let i=0;i<4;i++){
        const x=b.indexOf(one[i]),y=b.indexOf(one[i+1])
        if(a[i]<a[i+1] && x>y){
            a=swap(a,i)
            const p=b.split('')
            p[x]=one[i+1]
            p[y]=one[i]
            b=p.join('')
            i=-1
        }
    }
    return [a,b]
}

export function append(braid:Braid,{index,direction}:Move):Braid{
    let {power}=braid
    // σᵢ⁻¹ = Δ⁻¹ (Δ σᵢ⁻¹); moving Δ⁻¹ left conjugates every factor.
    const fs=direction===1 ? braid.factors.slice() : braid.factors.map(flip)
    if(direction===-1)power--
    fs.push(swap(direction===1?one:delta,index))
    // Recheck both neighbouring boundaries after a transfer.
    let i=fs.length-2
    while(i>=0 && i+1<fs.length){
        const [a,b]=weight(fs[i],fs[i+1])
        if(a===fs[i]){i++;continue}
        fs[i]=a
        if(b===one)fs.splice(i+1,1)
        else fs[i+1]=b
        i=Math.max(0,i-1)
    }
    while(fs[0]===delta){power++;fs.shift()}
    return {power,factors:fs}
}

export const normalize=(word:readonly Move[])=>word.reduce(append,identity)

// Deterministic positive lift of a permutation via adjacent swaps.
function lift(simple:string){
    let order=one
    const word:number[]=[]
    for(let i=0;i<5;i++){
        for(let j=order.indexOf(simple[i]);j>i;j--){
            order=swap(order,j-1)
            word.push(j)
        }
    }
    return word
}

export function representative({power,factors}:Braid){
    // Pair negative half twists with the longest simples to keep the
    // display compact. Δ⁻¹ s = (s⁻¹ Δ)⁻¹. This need not be geodesic.
    const ranked=factors.map((s,i)=>({i,length:lift(s).length}))
    ranked.sort((a,b)=>b.length-a.length)
    const negative=new Set(ranked.slice(0,Math.max(0,-power)).map(f=>f.i))
    let remaining=negative.size
    const extra=power+remaining
    const half=extra<0?lift(delta).reverse().map(n=>-n):lift(delta)
    const out:number[]=[]
    for(let i=0;i<Math.abs(extra);i++)out.push(...half)
    factors.forEach((s,i)=>{
        const neg=negative.has(i)
        if(neg)remaining--
        if(remaining%2)s=flip(s)
        if(neg){
            const complement=Array.from(delta,c=>s.indexOf(c)).join('')
            out.push(...lift(complement).reverse().map(n=>-n))
        }else out.push(...lift(s))
    })
    const reduced:number[]=[]
    for(const n of out){
        if(reduced.at(-1)===-n)reduced.pop()
        else reduced.push(n)
    }
    return reduced
}

export function formatWord(word:readonly number[]){
    if(!word.length)return 'e'
    const parts:string[]=[]
    for(let i=0;i<word.length;){
        let j=i+1
        while(word[j]===word[i])j++
        const count=j-i
        const exponent=count===1 && word[i]>0?'':(word[i]<0?'⁻':'')+
            Array.from(String(count),c=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(c)]).join('')
        parts.push('σ'+'₀₁₂₃₄'[Math.abs(word[i])]+exponent)
        i=j
    }
    return parts.join(' ')
}
