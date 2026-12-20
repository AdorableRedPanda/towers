import * as T from 'three'
import {apply, initial, inverse, options, towers, water, type Tower, type Move} from './game'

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
const blocks = towers(initial).map((_,i)=>({
    x:(i-3)*1.19, fixed:i===0||i===6,
    body:box(0xffffff), channel:box(0xffffff), fall:box(0x00bada),
    seams:Array.from({length:8},()=>box(0x929ca8))
}))
const base=box(0xadb6c1)
base.scale.set(8.65,.14,1.62)
base.position.y=-.29
const canvas=document.querySelector<HTMLCanvasElement>('#input')!
const ctx=canvas.getContext('2d')!
const hint=document.querySelector('#hint')!
const undo=document.querySelector<HTMLButtonElement>('#undo')!
let row=[...initial]
const moves:Move[]=[]
let choices=options(row)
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
let hovered=-1
const ray=new T.Raycaster()
const surfaces=blocks.flatMap(b=>[b.body,b.channel])
function owner({move:{index,direction}}:Choice){
    return index+(direction===1?0:1)
}
function towerAt(e:PointerEvent){
    const rect=canvas.getBoundingClientRect()
    ray.setFromCamera(new T.Vector2(
        2*(e.clientX-rect.left)/rect.width-1,
        1-2*(e.clientY-rect.top)/rect.height
    ),camera)
    const surface=ray.intersectObjects(surfaces,false)[0]?.object
    return blocks.findIndex(b=>b.body===surface||b.channel===surface)-1
}
function anchor(choice:Choice){
    const {direction}=choice.move
    const i=owner(choice)
    return point(blocks[i+1].x+direction*.30,row[i].height*unit-.09)
}

type Motion={from:Tower[],move:Move,t:number}
let motion:Motion|undefined
function render(){
    const display=motion?.from??row
    const levels=towers(display)
    const wet=water(towers(row))
    ctx.clearRect(0,0,1000,600)
    ctx.textAlign='center'
    const labels:{x:number,y:number,text:string,z:number}[]=[]
    blocks.forEach(({x,fixed,body,channel,fall,seams},i)=>{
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
        const active=selected && [selected.move.index+1,selected.move.index+2].includes(i)
        body.material.color.set(fixed?0x657183:colors[tower.id])
        body.material.emissive.set(active?0x454545:0)
        body.scale.set(1.14,top+.22,1.1)
        body.position.set(x,(top-.22)/2,z)
        seams.forEach((line,j)=>{
            line.visible=j*unit<top-.01
            line.scale.set(1.144,.012,1.104)
            line.position.set(x,j*unit,z)
        })
        channel.scale.set(1.19,.04,.35)
        channel.position.set(x,top+.02,z)
        channel.material.color.set(wet[i]&&(!motion||i===0)?0x00bfdb:0x596573)
        fall.visible=!motion&&i>0&&wet[i]&&levels[i-1]>levels[i]
        if(fall.visible){
            const drop=(levels[i-1]-levels[i])*unit
            fall.scale.set(.055,drop+.04,.35)
            fall.position.set(x-.595,top+drop/2,0)
        }
        const [px,py]=point(x,top,z-.55)
        if(tower){
            const value=motion && motion.t>=.5
                ? row.find(t=>t.id===tower.id)!.crossings : tower.crossings
            const text=value>0?'+'+value:String(value)
            const [bx,by]=height<1.5 ? [px,py-65] : point(x,(top-.22)/2-.1,z+.56)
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
        labels.push({x:px,y:py-14,text:(tower?tower.id+' ':'')+Math.round(height),z})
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
        const [cx,cy]=point(blocks[index+1].x+.595,-.23)
        for(const sign of [-1,1]){
            ctx.beginPath()
            ctx.moveTo(cx-direction*sign*56,cy+31)
            ctx.quadraticCurveTo(cx,cy+31+sign*44,cx+direction*sign*56,cy+31)
            ctx.lineTo(cx+direction*sign*43,cy+31+sign*2)
            ctx.moveTo(cx+direction*sign*56,cy+31)
            ctx.lineTo(cx+direction*sign*53,cy+31+sign*13)
            ctx.lineWidth=4
            ctx.strokeStyle=sign===1?'#253345':'#8392a5'
            ctx.stroke()
        }
        const front=row[index+(direction===1?0:1)]
        const back=row[index+(direction===1?1:0)]
        const target=next[index+(direction===1?1:0)]
        hint.textContent=front.id+' проходит спереди ('+front.height+' → '+target.height+'), '+back.id+' сзади ('+back.height+'). Пересечения у обеих: '+(direction===1?'+1':'−1')+'.'
    }else hint.textContent=motion?'Переплетение…':wet.at(-1)?'Вода дошла!':'Наведите курсор на башню или коснитесь её. Нажмите на стрелку или потяните её к соседней башне.'
    if(!motion) for(const choice of choices){
        if(owner(choice)!==hovered)continue
        const [x,y]=anchor(choice)
        const r=Math.min(25,19/scale)
        ctx.fillStyle=choice===selected?'#aa4711':'#253345'
        ctx.beginPath()
        ctx.arc(x,y,r,0,Math.PI*2)
        ctx.fill()
        ctx.strokeStyle='white'
        ctx.lineWidth=2
        ctx.stroke()
        ctx.save()
        ctx.translate(x,y)
        ctx.scale(choice.move.direction*r/20,r/20)
        ctx.beginPath()
        ctx.moveTo(-11,-5)
        ctx.quadraticCurveTo(0,16,11,-5)
        ctx.lineTo(2,-3)
        ctx.moveTo(11,-5)
        ctx.lineTo(13,4)
        ctx.stroke()
        ctx.restore()
    }
    document.querySelector('#count')!.textContent='Ходов: '+moves.length
    undo.disabled=!moves.length||!!motion
}

function change(next:Tower[],move?:Move){
    cancelAnimationFrame(animation)
    motion=move?{from:row,move,t:0}:undefined
    row=next
    choices=options(row)
    hovered=-1
    selected=press=undefined
    canvas.style.cursor='default'
    const start=performance.now()
    function frame(now:number){
        if(motion){
            motion.t=T.MathUtils.smoothstep(now-start,0,850)
            if(motion.t===1)motion=undefined
        }
        animation=motion?requestAnimationFrame(frame):0
        render()
    }
    frame(start)
}

function hit(e:PointerEvent){
    const rect=canvas.getBoundingClientRect()
    let best:Choice|undefined
    let radius=Math.min(36,23/scale)
    for(const choice of choices){
        const [x,y]=anchor(choice)
        const d=Math.hypot((e.clientX-rect.left)/scale-x,(e.clientY-rect.top)/scale-y)
        if(d<radius){best=choice;radius=d}
    }
    return best
}
function focusChoice(choice?:Choice, tower=hovered){
    canvas.style.cursor=choice?'pointer':'default'
    if(choice!==selected||tower!==hovered){
        hovered=tower
        selected=choice
        render()
    }
}
function gesture(e:PointerEvent){
    if(!press)return hit(e)
    const dx=e.clientX-press.x,dy=press.y-e.clientY
    if(Math.hypot(dx,dy)>=10)press.dragged=true
    if(!press.dragged)return hit(e)===press.choice?press.choice:undefined
    if(dx*press.choice.move.direction>15 && Math.abs(dy)<60 && Math.abs(dx)<165*scale)return press.choice
}
canvas.onpointerdown=e=>{
    if(animation||press||e.button!==0)return
    const choice=hit(e)
    if(!choice||owner(choice)!==hovered){
        focusChoice(undefined,towerAt(e))
        return
    }
    canvas.setPointerCapture(e.pointerId)
    press={dragged:false,id:e.pointerId,x:e.clientX,y:e.clientY,choice}
    focusChoice(choice)
}
canvas.onpointermove=e=>{
    if(animation||(press&&press.id!==e.pointerId))return
    if(!press && e.pointerType==='touch')return
    const choice=gesture(e)
    focusChoice(choice,press?hovered:choice?owner(choice):towerAt(e))
}
function cancel(){
    press=undefined
    focusChoice(undefined,-1)
}
canvas.onpointerup=e=>{
    if(press?.id!==e.pointerId)return
    const choice=gesture(e)
    if(!choice||choice!==selected)return cancel()
    moves.push(choice.move)
    change(choice.next,choice.move)
}
canvas.onpointercancel=canvas.onlostpointercapture=e=>{
    if(press?.id===e.pointerId)cancel()
}
canvas.onpointerleave=e=>{if(!press&&e.pointerType!=='touch')cancel()}
window.addEventListener('blur',cancel)
window.addEventListener('keydown',e=>{if(e.key==='Escape')cancel()})
undo.onclick=()=>{
    const move=moves.pop()
    if(move)change(apply(row,inverse(move)),inverse(move))
}
document.querySelector<HTMLButtonElement>('#reset')!.onclick=()=>{
    moves.length=0
    change([...initial])
}
new ResizeObserver(()=>{
    scale=canvas.getBoundingClientRect().width/1000
    const density=scale*devicePixelRatio
    canvas.width=Math.round(1000*density)
    canvas.height=Math.round(600*density)
    ctx.setTransform(density,0,0,density,0,0)
    renderer.setSize(canvas.width,canvas.height,false)
    render()
}).observe(canvas)
