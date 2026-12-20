import assert from 'node:assert/strict'
import {apply, inverse, initial, options, water, towers} from './src/game.ts'
const word=(h,...indices)=>indices.reduce((state,index)=>apply(state,{index,direction:1}),h)
for(let a=0;a<=8;a++)for(let b=0;b<=8;b++)for(let c=0;c<=8;c++){
    const h=[a,b,c,2].map((height,id)=>({height,id,crossings:0}))
    assert.deepEqual(word(h,0,1,0),word(h,1,0,1))
    assert.deepEqual(word(h,0,2),word(h,2,0))
    for(const direction of [1,-1]){
        const m={index:0,direction}
        const next=apply(h,m)
        assert.equal(next[1].height-next[0].height,b-a)
        assert.deepEqual(apply(next,inverse(m)),h)
        assert.equal(options(h).some(o=>o.move.index===0&&o.move.direction===direction),next.every(v=>v.height>=0&&v.height<=8))
    }
}
assert.equal(options(initial).length,8)
assert.equal(water(towers(initial)).at(-1),false)
assert.equal(water(towers([5,4,3,2,1].map(height=>({height,crossings:0})))).at(-1),true)

assert.deepEqual(apply(initial,{index:0,direction:1}).map(t=>t.id),['B','A','C','D','E'])
assert.deepEqual(apply(initial,{index:1,direction:1}).slice(1,3),[{id:'C',height:5,crossings:1},{id:'B',height:6,crossings:1}])
assert.deepEqual(apply(initial,{index:1,direction:-1}).slice(1,3),[{id:'C',height:3,crossings:-1},{id:'B',height:4,crossings:-1}])

for (const direction of [1,-1]) {
    const m={index:0,direction}
    const twice=apply(apply(initial,m),m)
    assert.deepEqual(towers(twice),towers(initial))
    assert.deepEqual(twice.map(t=>t.id),initial.map(t=>t.id))
    assert.deepEqual(twice.map(t=>t.crossings),[2*direction,2*direction,0,0,0])
    assert.deepEqual(apply(apply(twice,inverse(m)),inverse(m)),initial)
}
