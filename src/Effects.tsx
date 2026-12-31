import { memo, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { sfx } from './audio'
import type { Agent } from './game'

export type Vfx={k:'dash'|'blink'|'slam'|'vanish'|'shot'|'grapple'|'tag'|'pad'|'orb';id:number;a:number[];b?:number[];by?:number}
const HUES:Record<Vfx['k'],string[]>={dash:['#5aa9ff','#ffffff','#ffd84d'],blink:['#b57bff','#ff6ad5','#6ae3ff'],slam:['#ff8a3d','#ff3b3b','#ffe14d'],vanish:['#4fd18b','#b6ff5a','#2fd6ff'],
  shot:['#ff4f6d','#ffd45e','#ff9a3d'],grapple:['#3fe0d0','#b6ff5a','#5a8dff'],tag:['#ff3f5c','#ffd84d','#63c7ff'],pad:['#8fd14f','#e8ff7a','#3fe0d0'],orb:['#63c7ff','#b57bff','#ffffff']}
export const queue:Vfx[]=[], pops:Record<number,number>={}
const MAX=420, V=()=>new THREE.Vector3(), rnd=(n:number)=>(Math.random()-.5)*n
const glow=(color:string,opacity=1)=>new THREE.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,fog:false})

// Every effect comes from small fixed pools, so casting a power never allocates meshes or recompiles shaders.
export const Effects=memo(function Effects({agents,me}:{agents:()=>Agent[];me:()=>number}){
  const fx=useMemo(()=>{
    const bits=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),glow('#ffffff'),MAX); bits.frustumCulled=false
    const none=new THREE.Matrix4().makeScale(0,0,0), white=new THREE.Color('#ffffff'); for(let i=0;i<MAX;i++){ bits.setMatrixAt(i,none); bits.setColorAt(i,white) }
    const pool=(n:number,geo:THREE.BufferGeometry,color:string)=>Array.from({length:n},()=>{ const m=new THREE.Mesh(geo,glow(color)); m.visible=false; return {m,t:0,d:1,from:1,to:1,o:1} })
    return { bits, next:0, p:Array.from({length:MAX},()=>({life:0,max:1,p:V(),v:V(),s:.1,g:0,long:false})),
      rings:pool(6,new THREE.RingGeometry(.78,1,28).rotateX(-Math.PI/2),'#ffffff'), columns:pool(3,new THREE.CylinderGeometry(.55,.75,4.5,12,1,true).translate(0,2.25,0),'#b57bff'),
      ghosts:pool(12,new THREE.CapsuleGeometry(.34,.85,3,8).translate(0,.8,0),'#3f8cff'), dash:{} as Record<number,number>, ghostAt:0, idle:true, shake:0 }
  },[])
  const tmp=useRef({m:new THREE.Matrix4(),q:new THREE.Quaternion(),s:V(),z:new THREE.Vector3(0,0,1),d:V(),c:new THREE.Color()}).current
  useFrame(({camera},raw)=>{
    const dt=Math.min(raw,.05), list=agents(), self=list[me()]
    const bit=(p:THREE.Vector3,v:THREE.Vector3,life:number,s:number,color:string,g=0,long=false)=>{ const i=fx.next=(fx.next+1)%MAX, q=fx.p[i]
      q.p.copy(p); q.v.copy(v); q.life=q.max=life; q.s=s; q.g=g; q.long=long; fx.bits.setColorAt(i,tmp.c.set(color)); if(fx.bits.instanceColor) fx.bits.instanceColor.needsUpdate=true; fx.idle=false }
    const shape=(pool:typeof fx.rings,x:number,y:number,z:number,d:number,from:number,to:number,o:number,color?:string)=>{ const e=pool.reduce((a,b)=>a.t<=b.t?a:b)
      e.m.position.set(x,y,z); e.t=e.d=d; e.from=from; e.to=to; e.o=o; if(color) e.m.material.color.set(color) }
    for(const f of queue.splice(0)){
      const [x,y,z]=f.a, [bx,by,bz]=f.b??f.a, H=HUES[f.k], mine=f.id===me(), near=self?1/(1+((x-self.x)**2+(z-self.z)**2)*.006):1
      const hue=(i:number)=>H[i%3], at=(px:number,py:number,pz:number)=>V().set(px,py,pz)
      const burst=(p:THREE.Vector3,n:number,speed:number,life:number,size=.14,g=-6)=>{ for(let i=0;i<n;i++) bit(p,V().set(rnd(1),rnd(1),rnd(1)).setLength(speed*(.4+Math.random())),life*(.6+Math.random()*.6),size,hue(i),g) }
      const rings=(px:number,py:number,pz:number,to:number)=>H.forEach((c,i)=>shape(fx.rings,px,py+.1+i*.05,pz,.3+i*.13,.2,to*(1-i*.2),.8,c))
      const trail=(n:number,twist:number,rise=0)=>{ for(let i=0;i<n;i++){ const t=i/(n-1), a=t*twist
        bit(at(x+(bx-x)*t+Math.cos(a)*.22,y+(by-y)*t+Math.sin(a)*.22+rise,z+(bz-z)*t),at(rnd(.6),rnd(.6),rnd(.6)),.22+t*.35,.2,hue(i)) } }
      sfx(f.k,near,self?Math.max(-1,Math.min(1,((x-self.x)*Math.cos(self.yaw)-(z-self.z)*Math.sin(self.yaw))/12)):0)
      if(f.k==='dash'){ fx.dash[f.id]=.42; rings(x,y,z,3); burst(at(x,y+.8,z),24,5,.3); }
      if(f.k==='blink'){ rings(x,y,z,2.6); rings(bx,by,bz,3.6); shape(fx.columns,x,y,z,.3,1,.05,.6,H[0]); shape(fx.columns,bx,by,bz,.5,1.5,.15,.8,H[1])
        burst(at(x,y+1,z),36,3,.3); burst(at(bx,by+1,bz),60,6,.45); trail(24,14,1); pops[f.id]=performance.now(); }
      if(f.k==='slam'){ rings(x,y,z,7); burst(at(x,y+.2,z),80,9,.6,.2,-18); shape(fx.columns,x,y,z,.25,.5,1.6,.32,H[2]); fx.shake=.45*near; }
      if(f.k==='vanish'){ shape(fx.columns,x,y,z,.6,1.4,.2,.7,H[0]); rings(x,y,z,2.2); for(let i=0;i<50;i++){ const a=i*.55; bit(at(x+Math.cos(a)*.7,y+i*.04,z+Math.sin(a)*.7),at(-Math.sin(a)*2,1.5,Math.cos(a)*2),.4+i*.008,.12,hue(i)) } }
      if(f.k==='shot'){ burst(at(x,y,z),18,5,.18,.16,0); burst(at(bx,by,bz),45,6,.45); trail(34,9); shape(fx.rings,bx,by-.9,bz,.35,.2,1.8,1,H[1]); }
      if(f.k==='grapple'){ trail(60,38); burst(at(bx,by,bz),30,4,.35); rings(bx,by-1,bz,1.8); }
      if(f.k==='tag'){ rings(x,y,z,4); burst(at(x,y+1.4,z),90,7,.7,.17,-9); shape(fx.columns,x,y,z,.45,1.2,.1,.6,H[1]); }
      if(f.k==='pad'){ rings(x,y,z,2.2); for(let i=0;i<24;i++) bit(at(x+rnd(1.4),y+rnd(.5),z+rnd(1.4)),at(0,7+Math.random()*5,0),.4,.07,hue(i),-9,true); }
      if(f.k==='orb'){ burst(at(x,y,z),36,3.5,.55,.12,2); rings(x,y-1,z,1.6); }
      if(mine&&(f.k==='dash'||f.k==='blink')) (camera as THREE.PerspectiveCamera).fov=f.k==='dash'?96:56
      if(mine||(f.k==='tag'&&f.by===me())){ const el=document.getElementById('fx'); if(el){ el.className=''; void el.offsetWidth; el.className=f.k } }
    }
    fx.ghostAt-=dt; const drop=fx.ghostAt<=0; if(drop) fx.ghostAt=.045
    for(const id in fx.dash){ const a=list[+id]; if((fx.dash[id]-=dt)<=0||!a){ delete fx.dash[id]; continue }
      if(a.hide>0) continue
      if(drop&&Math.hypot(a.vx,a.vz)>6) shape(fx.ghosts,a.x-a.vx*.07,a.y,a.z-a.vz*.07,.24,.9,.5,.22,HUES.dash[Math.floor(performance.now()/90)%3])
      const back=V().set(-a.vx,0,-a.vz)
      for(let i=0;i<3;i++) bit(V().set(a.x+rnd(1.1),a.y+.3+Math.random()*1.4,a.z+rnd(1.1)),back.clone().multiplyScalar(.35),.2,.06,HUES.dash[i],0,true)
      if(a.ground) bit(V().set(a.x+rnd(.5),a.y+.1,a.z+rnd(.5)),V().set(rnd(2),Math.random()*2,rnd(2)),.45,.16,'#7a6a52',-6) }
    for(const pool of [fx.rings,fx.columns,fx.ghosts]) for(const e of pool){ e.t-=dt; if(!(e.m.visible=e.t>0)) continue
      const k=1-e.t/e.d, s=THREE.MathUtils.lerp(e.from,e.to,1-(1-k)**3); if(pool===fx.ghosts) e.m.scale.setScalar(s*.4+.6); else e.m.scale.set(s,1,s); e.m.material.opacity=e.o*(1-k) }
    if(!fx.idle){ let alive=false
      fx.p.forEach((q,i)=>{ if(q.life<=0) return
        q.life-=dt; q.v.y+=q.g*dt; q.p.addScaledVector(q.v,dt); const s=Math.max(0,q.life/q.max)*q.s; alive||=q.life>0
        if(q.long){ tmp.q.setFromUnitVectors(tmp.z,tmp.d.copy(q.v).normalize()); tmp.s.set(s*.5,s*.5,s*14) } else { tmp.q.identity(); tmp.s.setScalar(s) }
        fx.bits.setMatrixAt(i,tmp.m.compose(q.p,tmp.q,tmp.s)) })
      fx.bits.instanceMatrix.needsUpdate=true; fx.idle=!alive }
    list.forEach(a=>{ if(a.crouch&&a.ground&&a.hide<=0&&Math.hypot(a.vx,a.vz)>6) for(let i=0;i<2;i++) bit(V().set(a.x+rnd(.7),a.y+.1,a.z+rnd(.7)),V().set(rnd(2),1+Math.random()*2,rnd(2)),.35,.13,i?'#ffd84d':'#b59a72',-7) })
    const cam=camera as THREE.PerspectiveCamera
    if(fx.shake>.01){ cam.position.x+=rnd(fx.shake); cam.position.y+=rnd(fx.shake); fx.shake*=Math.exp(-7*dt) }
    const wide=75+THREE.MathUtils.clamp((self?Math.hypot(self.vx,self.vz)-7.5:0)*2.4,0,18)
    if(Math.abs(cam.fov-wide)>.1){ cam.fov=THREE.MathUtils.damp(cam.fov,wide,7,dt); cam.updateProjectionMatrix() }
  })
  return <><primitive object={fx.bits}/>{[...fx.rings,...fx.columns,...fx.ghosts].map((e,i)=><primitive key={i} object={e.m}/>)}</>
})
