import {loadFinale} from './finale'
import {append, trivial, representative, formatWord} from './braid'
import {setupEditor} from './editor'
import {levels} from './levels'
import * as T from 'three'
import {createLevel, type Level, apply, goal, solved, suggest, inverse, options, towers, type Tower, type Move} from './game'

const renderer = new T.WebGLRenderer({canvas: document.querySelector('#scene')!, antialias:true})
renderer.setClearColor(0xe5e8ec)
const scene = new T.Scene()
const camera = new T.OrthographicCamera(-5,5,3,-3,.1,60)
camera.position.set(4,10,20)
camera.lookAt(0,2,0)
camera.updateMatrixWorld()
const sun = new T.DirectionalLight(0xffffff,2.2)
sun.position.set(-4,9,4)
scene.add(sun,new T.HemisphereLight(0xffffff,0xb1bfce,1.8))
const geometry = new T.BoxGeometry()
function box(color:number) {
    const mesh = new T.Mesh(geometry,new T.MeshStandardMaterial({color}))
    scene.add(mesh)
    return mesh
}
const unit = .5
const blocks = towers(goal).map((_,i)=>({
    x:(i-3)*1.19, fixed:i===0||i===6,
    slices:Array.from({length:36},()=>box(0xffffff)),
    body:box(0xffffff),
    seams:Array.from({length:8},()=>box(0x929ca8))
}))
const base=box(0xadb6c1)
base.scale.set(8.65,.14,1.62)
base.position.y=-.29
const canvas=document.querySelector<HTMLCanvasElement>('#input')!
const ctx=canvas.getContext('2d')!
const hint=document.querySelector('#hint')!
const undo=document.querySelector<HTMLButtonElement>('#undo')!
const menu=document.querySelector<HTMLElement>('#menu')!
const game=document.querySelector('main')!
const actions=document.querySelector<HTMLElement>('#actions')!
const finish=document.querySelector<HTMLElement>('#finish')!
const nextButton=document.querySelector<HTMLButtonElement>('#next')!
const builtIn=levels.map(({name,word,goal})=>({name,goal,level:createLevel(word)}))
let levelIndex=0
let level=builtIn[0].level
let row=[...level.initial]
let braid=level.braid
function showWord(){
    document.querySelector('#current')!.textContent=formatWord(representative(braid))
}
const moves:Move[]=[]
let choices=trivial(braid)?[]:options(row)
type Choice=typeof choices[number]
let selected:Choice|undefined
let press:{id:number,dragged:boolean,x:number,y:number,choice:Choice}|undefined
let animation=0
let scale=1

function point(x:number,y:number,z=.56){
    const v=new T.Vector3(x,y,z).project(camera)
    return [(1+v.x)*500,(1-v.y)*300] as const
}
const colors:Record<string,number>={A:0xf1ae86,B:0x87c2ee,C:0xb7a2eb,D:0x8bd2b0,E:0xf0cf74}
const helpButton=document.querySelector<HTMLButtonElement>('#suggest')!
let suggested:Choice|undefined
const goalLabel=document.querySelector<HTMLElement>('#goal')!
function showGoal(target:Tower[]|null){
    goalLabel.hidden=target===null
    goalLabel.textContent='Цель'
    if(!target)return
    for(const tower of target){
        const chip=document.createElement('span')
        chip.style.backgroundColor='#'+colors[tower.id].toString(16)
        chip.textContent=tower.id+' '+tower.height
        goalLabel.append(chip)
    }
}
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

function commit(action:Choice){
    moves.push(action.move)
    change(action.next,action.move)
}
function gesture(e:PointerEvent){
    if(!press)return
    const dx=e.clientX-press.x,dy=e.clientY-press.y
    if(Math.hypot(dx,dy)>=10)press.dragged=true
    if(!press.dragged || (dx*press.choice.move.direction>15 && Math.abs(dy)<45 && Math.abs(dx)<145))return press.choice
}
function focusChoice(choice:Choice|undefined,index:number){
    if(index!==hovered || choice!==selected){
        hovered=index
        selected=choice
        render()
    }
}
function cancel(){
    press=undefined
    focusChoice(undefined,-1)
}

function drawGroups(active:number){
    const bounds=canvas.getBoundingClientRect()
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
        if(motion||!actions.some(item=>item.choice()))return
        const rect=group.getBoundingClientRect()
        const center=(rect.left+rect.width/2-bounds.left)/scale
        ctx.save()
        ctx.strokeStyle=active===i?'#aa4711':'#8997a8'
        ctx.lineWidth=(active===i?2.5:1.2)/scale
        ctx.beginPath()
        for(const side of [0,1]){
            const [x,y]=point(blocks[i+1+side].x,-.52,.64)
            ctx.moveTo(x+(side?-12:12),y+21)
            ctx.lineTo(center,595)
        }
        ctx.lineTo(center,600)
        ctx.stroke()
        ctx.restore()
    })
}

type Motion={from:Tower[],move:Move,t:number}
let motion:Motion|undefined
const replay=document.querySelector<HTMLButtonElement>('#replay')!
let finale:Awaited<ReturnType<typeof loadFinale>>|undefined
let loading:ReturnType<typeof loadFinale>|undefined
function getFinale(){
    return loading??=loadFinale(scene,camera).then(clip=>{
        finale=clip
        clip.reset()
        return clip
    }).catch(error=>{
        loading=undefined
        throw error
    })
}
let playing=false
let finaleFrame=0
let generation=0
function stopFinale(){
    generation++
    cancelAnimationFrame(finaleFrame)
    playing=false
    finale?.reset()
    replay.hidden=true
}
async function celebrate(){
    stopFinale()
    const id=generation
    playing=true
    actions.hidden=true
    finish.hidden=false
    ctx.clearRect(0,0,1000,600)
    try{
        const clip=await getFinale()
        if(id!==generation)return
        let elapsed=0,previous=performance.now()
        function tick(now:number){
            const dt=Math.min(.08,(now-previous)/1000)
            previous=now
            elapsed+=dt
            const done=clip.frame(elapsed,dt)
            renderer.render(scene,camera)
            if(done)replay.hidden=false
            else finaleFrame=requestAnimationFrame(tick)
        }
        tick(previous)
    }catch(error){
        if(id!==generation)return
        console.error(error)
        stopFinale()
        render()
        replay.hidden=false
        hint.textContent='Готово! Не удалось загрузить финал. Попробуйте ещё раз.'
    }
}
replay.onclick=celebrate

function render(){
    if(game.hidden)return
    if(playing){renderer.render(scene,camera);return}
    const pair=hovered>=0?hovered:suggested?.move.index??-1
    const display=motion?.from??row
    const levels=towers(display)
    ctx.clearRect(0,0,1000,600)
    ctx.textAlign='center'
    const labels:{x:number,y:number,text:string,z:number}[]=[]
    blocks.forEach(({x,fixed,body,seams,slices},i)=>{
        const tower=display[i-1]
        let height=levels[i], z=0
        if(motion){
            const {move,t}=motion
            const side=i-1-move.index
            if(side===0||side===1){
                const sign=side===0?1:-1
                // Clear the adjacent block in depth before crossing its edge.
                z=sign*move.direction*1.05*Math.sin(Math.PI*t)
                const travel=T.MathUtils.smoothstep(t,.18,.82)
                x+=sign*1.19*travel
                height=T.MathUtils.lerp(height,row[i-1+sign].height,travel)
            }
        }
        const top=height*unit
        const active=pair>=0 && (i===pair+1||i===pair+2)
        body.material.color.set(fixed?0x657183:colors[tower.id])
        body.material.emissive.set(active?0x454545:0)
        const value=tower?.crossings??0
        // One signed crossing adds a 60-degree twist in six steps.
        // Limit the mesh density on long words. The badge retains the exact total.
        const count=Math.min(slices.length,6*Math.abs(value))
        const cap=count ? .09 : top+.22
        body.scale.set(1.14,cap,1.1)
        body.position.set(x,top-cap/2,z)
        const pitch=(top+.22-cap)/Math.max(1,count)
        slices.forEach((slice,j)=>{
            slice.visible=j<count
            if(!slice.visible)return
            slice.material.color.copy(body.material.color)
            slice.material.emissive.copy(body.material.emissive)
            slice.scale.set(.8,pitch*.985,.8)
            slice.position.set(x,-.22+(j+.5)*pitch,z)
            slice.rotation.y=Math.sign(value)*(j+.5)*Math.PI/18
        })
        seams.forEach((line,j)=>{
            line.visible=!count && j*unit<top-.01
            line.scale.set(1.144,.012,1.104)
            line.position.set(x,j*unit,z)
        })
        const [px,py]=point(x,top,z-.55)
        if(tower){
            const text=value>0?'+'+value:String(value)
            const [bx,by]=point(x,-.52,z+.64)
            ctx.save()
            ctx.font='bold '+Math.min(30,21/scale)+'px system-ui'
            const w=Math.max(44,ctx.measureText(text).width+18)
            ctx.fillStyle=value===0?'#ffffffbb':'#243248'
            ctx.beginPath()
            ctx.roundRect(bx-w/2,by-19,w,38,10)
            ctx.fill()
            ctx.fillStyle=value===0?'#425066':'white'
            ctx.textBaseline='middle'
            ctx.fillText(text,bx,by,88)
            ctx.restore()
        }
        if(!fixed)labels.push({x:px,y:py-14,text:(tower?tower.id+' ':'')+Math.round(height),z})
    })
    renderer.render(scene,camera)
    ctx.font='bold '+Math.min(32,20/scale)+'px system-ui'
    for(const label of labels.sort((a,b)=>a.z-b.z)){
        ctx.lineWidth=5
        ctx.strokeStyle='#e5e8ec'
        ctx.strokeText(label.text,label.x,label.y)
        ctx.fillStyle='#283546'
        ctx.fillText(label.text,label.x,label.y)
    }
    if(selected){
        const {move:{index,direction},next}=selected
        for(const i of [index,index+1]){
            const x=blocks[i+1].x
            const top=next[i].height*unit
            ctx.save()
            ctx.strokeStyle='#283546'
            ctx.lineWidth=2
            ctx.setLineDash([6,5])
            ctx.beginPath()
            ctx.moveTo(...point(x-.56,top))
            ctx.lineTo(...point(x+.56,top))
            ctx.stroke()
            ctx.restore()
        }
        const front=row[index+(direction===1?0:1)]
        const back=row[index+(direction===1?1:0)]
        const target=next[index+(direction===1?1:0)]
        hint.textContent=front.id+' проходит спереди ('+front.height+' → '+target.height+'), '+back.id+' сзади ('+back.height+'). Пересечения у обеих: '+(direction===1?'+1':'−1')+'.'
    }else if(motion)hint.textContent='Переплетение…'
    else if(trivial(braid))hint.textContent='Готово! Все башни распутаны и стоят по порядку.'
    else if(suggested){
        const i=suggested.move.index
        hint.textContent='Выберите оранжевую стрелку под парой '+row[i].id+' · '+row[i+1].id+'.'
    }else if(solved(row))hint.textContent='Башни на месте, но коса ещё запутана. Сведите слово к e.'
    else hint.textContent='Выберите пару под башнями. ↷ проводит левую башню спереди, ↶ — правую.'
    helpButton.disabled=!!motion||trivial(braid)
    drawGroups(pair)
    document.querySelector('#count')!.textContent='Ходов: '+moves.length
    undo.disabled=!moves.length||!!motion
}

function change(next:Tower[],move?:Move){
    if(playing || !finish.hidden)stopFinale()
    actions.hidden=false
    finish.hidden=true
    cancelAnimationFrame(animation)
    motion=move?{from:row,move,t:0}:undefined
    suggested=undefined
    braid=move?append(braid,move):level.braid
    showWord()
    row=next
    choices=trivial(braid)?[]:options(row)
    hovered=-1
    selected=press=undefined
    strip.style.pointerEvents=motion?'none':'auto'
    const start=performance.now()
    function frame(now:number){
        if(motion){
            motion.t=T.MathUtils.smoothstep(now-start,0,850)
            if(motion.t===1){motion=undefined;strip.style.pointerEvents='auto'}
        }
        animation=motion?requestAnimationFrame(frame):0
        render()
        if(!motion && trivial(braid))void celebrate()
    }
    frame(start)
}

window.addEventListener('blur',cancel)
window.addEventListener('keydown',e=>{if(e.key==='Escape')cancel()})
helpButton.onclick=()=>{
    const move=suggest(moves,level,braid)
    suggested=choices.find(c=>c.move.index===move?.index && c.move.direction===move.direction)
    render()
}
undo.onclick=()=>{
    const move=moves.pop()
    if(move)change(apply(row,inverse(move)),inverse(move))
}
function restart(){
    moves.length=0
    change([...level.initial])
}
function startLevel(next:Level,index=-1){
    level=next
    levelIndex=index
    menu.hidden=true
    game.hidden=false
    document.querySelector('#title')!.textContent=builtIn[index]?.name??'Свой уровень'
    showGoal(builtIn[index]?.goal??null)
    nextButton.textContent=index>=0 && index+1<builtIn.length?'Дальше →':'В меню →'
    restart()
}
function showMenu(){
    stopFinale()
    cancelAnimationFrame(animation)
    motion=press=undefined
    game.hidden=true
    menu.hidden=false
}
const list=document.querySelector('#levels')!
builtIn.forEach(({name,level},index)=>{
    const button=document.createElement('button')
    const number=document.createElement('small')
    number.textContent=String(index+1).padStart(2,'0')
    const preview=document.createElement('span')
    preview.className='skyline'
    preview.setAttribute('aria-hidden','true')
    for(const {id,height} of level.initial){
        const tower=document.createElement('i')
        tower.style.height=(8+height*11)+'%'
        tower.style.backgroundColor='#'+colors[id].toString(16)
        preview.append(tower)
    }
    button.append(preview,number,name)
    button.onclick=()=>startLevel(level,index)
    list.append(button)
})
document.querySelector<HTMLButtonElement>('#back')!.onclick=showMenu
document.querySelector<HTMLButtonElement>('#reset')!.onclick=restart
document.querySelector<HTMLButtonElement>('#again')!.onclick=restart
nextButton.onclick=()=>{
    const next=builtIn[levelIndex+1]
    if(levelIndex>=0 && next)startLevel(next.level,levelIndex+1)
    else showMenu()
}

new ResizeObserver(()=>{
    if(game.hidden)return
    scale=canvas.getBoundingClientRect().width/1000
    strip.style.setProperty("--pairs-width", (466.8*scale)+"px")
    const density=scale*devicePixelRatio
    canvas.width=Math.round(1000*density)
    canvas.height=Math.round(600*density)
    ctx.setTransform(density,0,0,density,0,0)
    renderer.setSize(canvas.width,canvas.height,false)
    render()
}).observe(canvas)

setupEditor(colors,next=>startLevel(next))

const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)')
let lastIdle=0
function idleTick(now:number){
    requestAnimationFrame(idleTick)
    if(!finale || playing || game.hidden || document.hidden || now-lastIdle<1000/30)return
    lastIdle=now
    finale.idle(now/1000,reducedMotion.matches)
    if(!motion)renderer.render(scene,camera)
}
void getFinale().then(()=>{
    if(!playing)render()
    requestAnimationFrame(idleTick)
}).catch(console.error)
