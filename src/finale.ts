import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

function flowerpot(){
    const pot=new T.Group()
    function part(shape:T.BufferGeometry,color:number,x:number,y:number,z:number){
        const mesh=new T.Mesh(shape,new T.MeshStandardMaterial({color}))
        mesh.position.set(x,y,z)
        pot.add(mesh)
        return mesh
    }
    part(new T.CylinderGeometry(.127,.09,.21,16),0xdf633e,0,.105,0)
    part(new T.CylinderGeometry(.14,.14,.045,16),0xff8650,0,.206,0)
    part(new T.CylinderGeometry(.117,.117,.01,16),0x593628,0,.23,0)
    part(new T.CylinderGeometry(.012,.012,.31,8),0x368654,0,.38,0)
    const sphere=new T.SphereGeometry(1,12,8)
    for(const side of [-1,1]){
        const leaf=part(sphere,0x4aab55,side*.059,.347+side*.028,0)
        leaf.scale.set(.085,.033,.024)
        leaf.rotation.z=side*.55
    }
    for(let i=0;i<8;i++){
        const a=i*Math.PI/4
        const petal=part(sphere,0xfff9e5,.08*Math.cos(a),.55+.08*Math.sin(a),0)
        petal.scale.set(.073,.045,.028)
        petal.rotation.z=a
    }
    part(sphere,0xffb000,0,.55,.032).scale.set(.064,.064,.042)
    return pot
}

export async function loadFinale(scene:T.Scene,camera:T.OrthographicCamera){
    const gltf=await new GLTFLoader().loadAsync(import.meta.env.BASE_URL+'vuena/animal_cat.glb')
    const cat=gltf.scene
    cat.getObjectByName('cat_LOD1')!.visible=false
    cat.scale.setScalar(1.48)
    const pot=flowerpot()
    const shadow=new T.Mesh(new T.CircleGeometry(1,32),new T.MeshBasicMaterial({
        color:0x21334a,transparent:true,depthWrite:false
    }))
    shadow.rotation.x=-Math.PI/2
    shadow.scale.set(.29,.13,1)
    const stage=new T.Group()
    stage.add(cat,pot,shadow)
    stage.visible=false
    scene.add(stage)
    const home=camera.position.clone()
    const mixer=new T.AnimationMixer(cat)
    const paw=cat.getObjectByName('FrontUpperLeg_R')!
    const wrist=cat.getObjectByName('FrontLowerLeg_R')!
    const axis=new T.Vector3()
    const armBase=paw.quaternion.clone(),wristBase=wrist.quaternion.clone()
    let adjusted=false
    function restoreArm(){
        if(!adjusted)return
        paw.quaternion.copy(armBase)
        wrist.quaternion.copy(wristBase)
        adjusted=false
    }
    const orientation=new T.Quaternion()
    const actions=new Map(gltf.animations.map(clip=>[clip.name,mixer.clipAction(clip)]))
    let active:T.AnimationAction|undefined
    function pose(name:string,time:number,dt:number){
        const action=actions.get(name)!
        if(action!==active){
            action.reset().play()
            if(active)active.crossFadeTo(action,.085,false)
            active=action
        }
        action.paused=true
        action.time=time
        mixer.update(dt)
    }
    const smooth=T.MathUtils.smoothstep
    const pitch=1.19
    const first=-3*pitch
    const last=3*pitch
    const stride=1.22
    const arrival=6*stride
    const strike=arrival+.48
    const end=strike+2.2

    function frame(time:number,dt:number){
        restoreArm()
        stage.visible=true
        const i=Math.min(5,Math.floor(time/stride))
        const phase=time-i*stride
        const center=first+i*pitch
        const top=(6-i)*.5
        let x=center-.24
        let y=top
        cat.rotation.y=1.43
        if(time>=arrival){
            x=last-.072
            y=0
            const t=time-arrival
            if(t<1.2){
                pose('attack',t,dt)
                // A short reach on top of the stock pounce, in the camera plane.
                const reach=smooth(t,.2,.48)*(1-smooth(t,.54,.86))
                x+=reach*.06
                armBase.copy(paw.quaternion)
                wristBase.copy(wrist.quaternion)
                adjusted=true
                paw.parent!.getWorldQuaternion(orientation)
                axis.set(0,0,1).applyQuaternion(orientation.invert())
                paw.quaternion.premultiply(orientation.setFromAxisAngle(axis,reach*2.15))
                paw.getWorldQuaternion(orientation)
                axis.set(0,0,1).applyQuaternion(orientation.invert())
                wrist.quaternion.premultiply(orientation.setFromAxisAngle(axis,-reach*.96))
            }
            else{
                cat.rotation.y-=.77*smooth(t,1.2,1.85)
                pose('sit',t-1.2,dt)
            }
        }else if(phase<.36){
            x+=.48*phase/.36
            pose('walk',phase/.36*.8,dt)
        }else{
            const clipTime=(phase-.36)/.86*4/3
            // Vuena's clip supplies the vertical leap. Add only the drop
            // between roofs, timed to the airborne portion of the clip.
            const flight=T.MathUtils.clamp((clipTime-.32)/.56,0,1)
            x+=.48+(pitch-.48+(i===5 ? .168 : 0))*flight
            y-=.5*flight*flight
            pose('jump',clipTime,dt)
        }
        cat.position.set(x,y+.005,.326)
        const airborne=time<arrival && phase>.56 && phase<.935
        shadow.visible=!airborne
        shadow.material.opacity=.21
        shadow.position.set(x,y+.008,.326)

        // Slide to the lip, then fall under constant acceleration.
        const hit=Math.max(0,time-strike)
        const fall=Math.max(0,hit-.14)
        pot.position.set(last+.415+hit*1.6,.006-4.9*fall*fall,.33+hit*.28)
        pot.rotation.z=-.35*smooth(hit,0,.14)-fall*5
        pot.visible=fall<1
        const follow=smooth(time,0,1.3)
        const finish=smooth(time,arrival-.9,arrival+.3)
        const progress=Math.min(1,time/arrival)
        camera.zoom=1+follow*.72+finish*.55
        camera.position.copy(home)
        camera.position.x+=follow*(first+progress*6*pitch+.53)
        camera.position.y+=follow*(3*(1-progress)+.44-.4*finish-2)
        camera.updateProjectionMatrix()
        return time>=end
    }
    // Retain the seated body motion and borrow only the eyelid track from idle.
    const blink=gltf.animations.find(c=>c.name==='idle')!.tracks.find(t=>t.name==='Lids.position')!
    const lids=cat.getObjectByName('Lids')!
    const head=cat.getObjectByName('Head')!
    const tail=cat.getObjectByName('Tail_1')!
    const tip=cat.getObjectByName('Tail_2')!
    const joints=[head,tail,tip,paw].map(bone=>({bone,base:bone.quaternion.clone()}))
    function turnJoint(bone:T.Object3D,x:number,y:number,z:number,angle:number){
        bone.parent!.getWorldQuaternion(orientation)
        axis.set(x,y,z).applyQuaternion(orientation.invert())
        bone.quaternion.premultiply(orientation.setFromAxisAngle(axis,angle))
    }
    const restLids=new T.Vector3()
    const sample=new T.LinearInterpolant(blink.times,blink.values,3)
    let looking=false
    function restoreLook(){
        if(!looking)return
        for(const {bone,base} of joints)bone.quaternion.copy(base)
        lids.position.copy(restLids)
        looking=false
    }
    function idle(time:number,reduced:boolean){
        restoreLook()
        pose('sit',time%2,0)
        for(const {bone,base} of joints)base.copy(bone.quaternion)
        restLids.copy(lids.position)
        looking=true
        // Slow down the seated gestures instead of freezing the entire rig.
        const t=reduced ? time*.55 : time
        const strength=reduced ? .45 : 1
        const phase=t%6
        const glance=smooth(phase,0,.7)-smooth(phase,1.6,2.35)
        const turn=smooth(phase,2.5,3.1)-smooth(phase,4.8,5.8)
        const tilt=smooth(phase,3.1,3.6)-smooth(phase,4.2,4.85)
        turnJoint(head,0,1,0,strength*(.57*glance-.62*turn))
        turnJoint(head,0,0,1,strength*(.32*tilt-.17*glance))
        turnJoint(tail,0,0,1,strength*.6*Math.sin(t*3.1))
        turnJoint(tip,0,0,1,strength*.42*Math.sin(t*3.1-.8))
        if(!reduced){
            const wave=smooth(phase,3,3.42)-smooth(phase,4.35,4.85)
            turnJoint(paw,0,0,1,wave*(1.25+.26*Math.sin(t*13)))
        }
        const blinkTime=time%4.3
        if(blinkTime<2)lids.position.fromArray(sample.evaluate(blinkTime))
    }
    function reset(){
        restoreLook()
        restoreArm()
        camera.position.copy(home)
        camera.zoom=1
        camera.updateProjectionMatrix()
        mixer.stopAllAction()
        active=undefined
        stage.visible=true
        cat.position.set(first-.24,3.005,.326)
        cat.rotation.y=.87
        shadow.visible=true
        shadow.material.opacity=.21
        shadow.position.set(first-.24,3.008,.326)
        pose('sit',1.5,0)
        pot.visible=true
        pot.rotation.z=0
        pot.position.set(last+.415,.006,.33)
    }
    return {frame,reset,idle}
}
