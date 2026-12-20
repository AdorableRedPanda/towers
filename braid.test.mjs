import {normalize,representative,key} from './src/braid.ts'
import assert from 'node:assert/strict'
const moves=w=>w.map(n=>({index:Math.abs(n)-1,direction:Math.sign(n)}))
const form=w=>normalize(moves(w))
let seed=32
const rnd=n=>((seed=Math.imul(seed,1664525)+1013904223>>>10)%n)
const random=()=>Array.from({length:rnd(20)},()=>[1,2,3,4,-1,-2,-3,-4][rnd(8)])
for(let k=0;k<500;k++){
 const a=random(), b=random(),i=1+rnd(3),j=i+1
 const check=(u,v)=>assert.equal(key(form([...a,...u,...b])),key(form([...a,...v,...b])))
 check([i,j,i],[j,i,j]);check([i,-i],[]);check([-i,i],[]);check([1,-4],[-4,1])
 const f=form(a)
 assert.deepEqual(form(representative(f)),f)
}

assert.deepEqual(form([1,2,1,-2,-1,-2]),form([]))
assert.notDeepEqual(form([1,1]),form([]))
const half=[1,2,3,4,1,2,3,1,2,1]
assert.deepEqual(form(half),{power:1,factors:[]})
for(let i=1;i<=4;i++)assert.deepEqual(form([...half,i]),form([5-i,...half]))
for(let i=0;i<100;i++){
    const a=random(),b=random(),c=random()
    const inverse=a.slice().reverse().map(n=>-n)
    assert.deepEqual(form([...a,...inverse]),form([]))
    assert.deepEqual(form([...representative(form([...a,...b])),...c]),
        form([...a,...representative(form([...b,...c]))]))
}
