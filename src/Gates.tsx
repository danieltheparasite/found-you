import { memo, useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { rng, type Level } from './game'

const ACCENT=['#ff6a3d','#3fe0d0','#b57bff','#ffd84d','#ff4f8d']
const box=(w:number,h:number,d:number)=>new THREE.BoxGeometry(w,h,d), cyl=(r:number,h:number)=>new THREE.CylinderGeometry(r,r,h,8)
// Every obstacle is assembled from parts and merged into one mesh, so dozens cost a single draw call.
export const Gates=memo(function Gates({level}:{level:Level}){
  const geo=useMemo(()=>{
    const parts:THREE.BufferGeometry[]=[]
    for(const g of level.gates){
      const r=rng((g.x*71+g.z*13)|0), accent=ACCENT[g.hue]
      const add=(geometry:THREE.BufferGeometry,color:string,x:number,y:number,z=0)=>{ const p=geometry.toNonIndexed(); p.translate(x,y,z); if(g.turn) p.rotateY(Math.PI/2); p.translate(g.x,0,g.z)
        const c=new THREE.Color(color); p.setAttribute('color',new THREE.Float32BufferAttribute(Array.from({length:p.attributes.position.count},()=>[c.r,c.g,c.b]).flat(),3)); parts.push(p) }
      const deep=g.kind===4?1.6:.5, wood='#8a5a34', stone='#8a8793'
      for(const s of [-1.75,1.75]){ add(box(.3,1.7,g.kind===4?1.6:.4),g.kind===0?stone:wood,s,.85); add(box(.4,.14,g.kind===4?1.7:.5),accent,s,1.76) }
      // Hazard stripes mark the lip you slide beneath.
      for(let i=0;i<10;i++) for(const z of [-deep/2-.02,deep/2+.02]) add(box(.34,.09,.04),i%2?'#2a2233':'#ffd84d',-1.53+i*.34,1.095,z)
      if(g.kind===0){ add(box(3.4,.55,.5),stone,0,1.325); for(let i=0;i<5;i++) add(box(.2+r()*.4,.08+r()*.12,.52),'#5f7d45',r()*3-1.5,1.62) }
      if(g.kind===1){ add(cyl(.27,3.4).rotateZ(Math.PI/2),wood,0,1.33); for(let i=0;i<3;i++) add(cyl(.3,.12).rotateZ(Math.PI/2),accent,-1.1+i*1.1+r()*.3,1.33) }
      if(g.kind===2){ add(box(3.4,.25,.3),wood,0,1.25); for(let i=0;i<11;i++) add(new THREE.ConeGeometry(.07,.14,5).rotateX(Math.PI),'#c8d0d8',-1.5+i*.3,1.1)
        for(let i=0;i<8;i++) add(box(.09,1,.09),'#4a4e5a',-1.4+i*.4,1.85); add(box(3.4,.14,.2),'#4a4e5a',0,2.3) }
      if(g.kind===3){ add(box(3.4,.2,.34),wood,0,2.25); const other=ACCENT[(g.hue+2)%5]; for(let i=0;i<8;i++) add(box(.42,i%2?1.1:1.02,.1),i%2?accent:other,-1.47+i*.42,i%2?1.6:1.64) }
      if(g.kind===4){ add(box(3.4,.18,1.6),wood,0,1.14); add(box(1,.04,1.66),accent,r()*1.6-.8,1.25); for(let i=0;i<4;i++) add(cyl(.09,.24),ACCENT[r()*5|0],r()*3-1.5,1.35,r()-.5) }
    }
    return parts.length?mergeGeometries(parts):null
  },[level])
  return geo&&<mesh geometry={geo} castShadow receiveShadow><meshLambertMaterial vertexColors flatShading/></mesh>
})
