import assert from 'node:assert/strict'
import {apply, inverse, createLevel, parseWord, defaultLevel, solved, suggest, goal, options, towers} from './src/game.ts'
const {initial,solution}=defaultLevel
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
assert.ok(!solved(initial))
assert.deepEqual(towers(goal),[6,5,4,3,2,1,0])

const fixture=[4,4,5,5,3].map((height,i)=>({height,id:"ABCDE"[i],crossings:0}))
assert.deepEqual(apply(fixture,{index:0,direction:1}).map(t=>t.id),['B','A','C','D','E'])
assert.deepEqual(apply(fixture,{index:1,direction:1}).slice(1,3),[{id:'C',height:5,crossings:1},{id:'B',height:6,crossings:1}])
assert.deepEqual(apply(fixture,{index:1,direction:-1}).slice(1,3),[{id:'C',height:3,crossings:-1},{id:'B',height:4,crossings:-1}])

for (const direction of [1,-1]) {
    const m={index:0,direction}
    const twice=apply(apply(fixture,m),m)
    assert.deepEqual(towers(twice),towers(fixture))
    assert.deepEqual(twice.map(t=>t.id),fixture.map(t=>t.id))
    assert.deepEqual(twice.map(t=>t.crossings),[2*direction,2*direction,0,0,0])
    assert.deepEqual(apply(apply(twice,inverse(m)),inverse(m)),fixture)
}

assert.deepEqual(towers(initial),[6,4,4,5,5,3,0])
assert.ok(initial.every(t=>t.crossings!==0))
assert.ok(!solved(goal.map(t=>({...t,crossings:1}))))
assert.ok(!solved(goal.map((t,i)=>({...t,id:goal[4-i].id}))))
let row=initial
const history=[]
for(const move of solution){
    assert.deepEqual(suggest(history),move)
    assert.ok(options(row).some(c=>c.move.index===move.index&&c.move.direction===move.direction))
    row=apply(row,move)
    history.push(move)
}
assert.ok(solved(row))
assert.deepEqual(row,goal)
assert.equal(suggest(history),undefined)
const detour={index:0,direction:-1}
assert.deepEqual(suggest([detour]),inverse(detour))

const level=createLevel('1 -2 -2 4')
for(const text of ['σ₁σ₂⁻²σ₄','s1 s2^-2 s4','1, -2, -2, 4','σ1 · σ2^-2 * σ4']){
    assert.deepEqual(parseWord(text),level.scramble)
}
for(const bad of ['','0','5','σ₁^','1.5','s2^-','1,','1 2x','1^999999999999','-1 1','1^0']){
    assert.throws(()=>createLevel(bad),bad)
}
assert.throws(()=>createLevel('4^3'),/Ход 2/)
for(const custom of [level,createLevel('-2 1'),createLevel('1 2 1')]){
    let state=custom.initial
    const played=[]
    for(const move of custom.solution){
        const hint=suggest(played,custom)
        assert.deepEqual(hint,move)
        played.push(move)
        state=apply(state,move)
    }
    assert.ok(solved(state))
}
