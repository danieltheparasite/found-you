import { memo, useEffect, useMemo, useRef } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { type Level, type Box } from './game'

const NAMES=['wall','wall_cracked','wall_shelves','wall_gated','wall_archedwindow_gated','pillar','pillar_decorated','column','floor_wood_large','floor_wood_large_dark','floor_foundation_allsides','box_large','box_stacked','barrel_large','barrel_small','torch_lit','banner_red','banner_blue','keg','stairs_wood','table_medium_decorated_A','chest_gold','barrel_small_stack','trunk_large_A','table_medium_tablecloth_decorated_B','shelf_large','candle_triple','rubble_half','coin_stack_large']
// Which kit model dresses a collision box. The box stays authoritative for physics.
function pick(b:Box,k:number):string|null{
  const h=b.y1-b.y0, long=Math.max(b.w,b.d)
  if(b.m.startsWith('p:')) return b.m.slice(2)
  switch(b.m){
    case 'floor': return null
    case 'crate': return 'box_large'
    case 'locker': return 'keg'
    case 'torch': return 'torch_lit'
    case 'rust': return b.round!==undefined?(h>1?'barrel_large':'barrel_small'):h>=1?'column':null
    case 'window': return k%3?null:k%2?'banner_red':'banner_blue'
    case 'trim': return h>=3&&long<=1.1?'column':null
    case 'plank': if(h<=.3) return 'floor_wood_large'
      if(!(b.w===.33||(b.w===.6&&b.d===1.8))&&h>=2) return k%19?'wall':'wall_cracked'
      return null
    case 'metal': if(b.y0>8) return null
      return h<=.45?'floor_wood_large_dark':long<.5?'column':'wall_gated'
    case 'brick': case 'stone': case 'panel':
      if(b.w>=4&&b.d>=4) return 'pillar_decorated'
      if(long<2) return 'pillar'
      return b.m==='panel'&&k%11===0?'wall_shelves':k%13===0?'wall_archedwindow_gated':k%19===0?'wall_cracked':'wall'
    default: return null
  }
}
// Zone colours, so each quarter of the map reads differently.
const TINT:Record<string,string>={brick:'#ffb296',panel:'#c9dba0',plank:'#e8c492',stone:'#ffffff'}
const tile=(n:string):[number,number,number]=>n.startsWith('wall')?[4,4,9]:n.startsWith('floor')?[n==='floor_tile_large'?2.5:4,9,n==='floor_tile_large'?2.5:4]:n==='column'?[9,4,9]:n==='pillar_decorated'?[9,4.7,9]:n==='keg'?[9,1.35,9]:[9,9,9]

export const Scenery=memo(function Scenery({level}:{level:Level}){
  const gltfs=useLoader(GLTFLoader,NAMES.map(n=>`/models/${n}.glb`))
  // Normalise every model to a 1x1x1 box standing on the ground.
  const kit=useMemo(()=>({step:{geo:new THREE.BoxGeometry(1,1,1).translate(0,.5,0) as THREE.BufferGeometry,mat:new THREE.MeshLambertMaterial({color:'#8d7a66'}) as THREE.Material},...Object.fromEntries(gltfs.map((g,i)=>{
    const parts:THREE.BufferGeometry[]=[]; let mat:THREE.Material|undefined
    g.scene.updateMatrixWorld(true)
    g.scene.traverse(o=>{ const m=o as THREE.Mesh; if(m.isMesh){ parts.push(m.geometry.clone().applyMatrix4(m.matrixWorld)); mat??=m.material as THREE.Material } })
    const geo=mergeGeometries(parts); geo.computeBoundingBox()
    const bb=geo.boundingBox!, s=bb.getSize(new THREE.Vector3()), c=bb.getCenter(new THREE.Vector3())
    geo.translate(-c.x,-bb.min.y,-c.z).scale(1/s.x,1/s.y,1/s.z)
    const std=mat as THREE.MeshStandardMaterial, flat=new THREE.MeshLambertMaterial({map:std.map,color:std.color})
    return [NAMES[i],{geo,mat:flat}]
  }))}),[gltfs])
  // Instanced, and split into 40 m chunks so off-screen areas are culled.
  const groups=useMemo(()=>{
    const out:Record<string,{n:string;tint:string;ms:THREE.Matrix4[]}>={}, up=new THREE.Vector3(0,1,0)
    const torches=level.lamps.map(p=>({x:p[0]-.6,z:p[2]-.6,w:.5,d:.5,y0:3.6,y1:5,m:'torch',solid:false}))
    ;([...level.boxes,...torches] as Box[]).forEach((b,k)=>{
      const n=pick(b,k); if(!n) return
      const rot=b.yaw!==undefined?Math.abs(Math.sin(b.yaw))>.5:b.d>b.w, L=rot?b.d:b.w, T=rot?b.w:b.d, h=b.y1-b.y0, [tx,ty,tz]=tile(n)
      const nx=Math.max(1,Math.round(L/tx)), ny=Math.max(1,Math.round(h/ty)), nz=Math.max(1,Math.round(T/tz))
      const q=new THREE.Quaternion().setFromAxisAngle(up,b.yaw??(rot?Math.PI/2:0)), tint=n.startsWith('wall')?TINT[b.m]??'#ffffff':'#ffffff', g=out[`${n}|${tint}|${Math.floor(b.x/30)}|${Math.floor(b.z/30)}`]??={n,tint,ms:[]}
      for(let i=0;i<nx;i++) for(let y=0;y<ny;y++) for(let z=0;z<nz;z++){
        const o=new THREE.Vector3(((i+.5)/nx-.5)*L,0,((z+.5)/nz-.5)*T).applyQuaternion(q)
        g.ms.push(new THREE.Matrix4().compose(new THREE.Vector3(b.x+o.x,b.y0+y*h/ny,b.z+o.z),q,new THREE.Vector3(L/nx,h/ny,T/nz)))
      }
    })
    // Built once per level. Rebuilding them on each HUD update was a source of stutter.
    const shapes=kit as Record<string,{geo:THREE.BufferGeometry;mat:THREE.Material}>
    return Object.values(out).map(({n,tint,ms})=>{ const m=new THREE.InstancedMesh(shapes[n].geo,shapes[n].mat,ms.length), c=new THREE.Color(tint)
      ms.forEach((x,i)=>{ m.setMatrixAt(i,x); m.setColorAt(i,c) }); m.computeBoundingSphere(); m.castShadow=m.receiveShadow=true; m.matrixAutoUpdate=false; return m })
  },[level,kit])
  useEffect(()=>()=>groups.forEach(m=>m.dispose()),[groups])
  // The floor is one textured plane instead of thousands of modelled tiles.
  const size=level.boxes.find(b=>b.m==='floor')!.w
  const floor=useMemo(()=>{ const c=document.createElement('canvas'); c.width=c.height=64; const g=c.getContext('2d')!
    for(let y=0;y<4;y++) for(let x=0;x<4;x++){ g.fillStyle=['#5d5650','#655d54','#57514d','#6a6055'][(x*3+y*5+x*y)%4]; g.fillRect(x*16,y*16,16,16); g.fillStyle='#342f31'; g.fillRect(x*16,y*16,16,1); g.fillRect(x*16+(y%2)*8,y*16,1,16); g.fillStyle='#7a7064'; g.fillRect(x*16+3,y*16+4+x,2,1) }
    const t=new THREE.CanvasTexture(c); t.wrapS=t.wrapT=THREE.RepeatWrapping; t.magFilter=THREE.NearestFilter; t.colorSpace=THREE.SRGBColorSpace; return t },[])
  floor.repeat.set(size/8,size/8)
  return <>
    <mesh rotation-x={-Math.PI/2} receiveShadow><planeGeometry args={[size,size]}/><meshLambertMaterial map={floor}/></mesh>
    {groups.map(m=><primitive key={m.uuid} object={m}/>)}
    {level.boxes.filter(b=>b.m==='roof'||(b.m==='glow'&&Math.max(b.w,b.d)>1)).map((b,i)=><mesh key={i} position={[b.x,(b.y0+b.y1)/2,b.z]}>
      {b.m==='roof'?<><coneGeometry args={[b.w/1.5,b.y1-b.y0,8]}/><meshLambertMaterial color="#4c4660" flatShading/></>:<><boxGeometry args={[b.w,b.y1-b.y0,b.d]}/><meshBasicMaterial color="#ffc766"/></>}</mesh>)}
  </>
})
// Four real lights follow the nearest lamps. Shadows are static, redrawn only as you cross into a new area.
export function Lights({level,at}:{level:Level;at:THREE.Vector3}){
  const pool=useRef<THREE.PointLight[]>([]), sun=useRef<THREE.DirectionalLight>(null!), wait=useRef(0), cell=useRef('')
  const flames=useMemo(()=>{ const m=new THREE.InstancedMesh(new THREE.OctahedronGeometry(.22),new THREE.MeshBasicMaterial({color:'#ff9a2e'}),level.lamps.length), x=new THREE.Matrix4()
    level.lamps.forEach((p,i)=>m.setMatrixAt(i,x.makeTranslation(p[0]-.6,4.95,p[2]-.6))); m.computeBoundingSphere(); return m },[level])
  useFrame(({gl},dt)=>{
    if((wait.current-=dt)<=0){ wait.current=.3
      const d=(p:number[])=>(p[0]-at.x)**2+(p[2]-at.z)**2
      ;[...level.lamps].sort((a,b)=>d(a)-d(b)).slice(0,4).forEach((p,i)=>pool.current[i]?.position.set(p[0],p[1],p[2])) }
    pool.current.forEach((l,i)=>l.intensity=48+Math.sin(performance.now()/90+i*2)*5)
    const x=Math.round(at.x/10)*10, z=Math.round(at.z/10)*10
    gl.shadowMap.autoUpdate=false
    if(cell.current!==x+','+z){ cell.current=x+','+z; sun.current.position.set(x+14,32,z+9); sun.current.target.position.set(x,0,z); sun.current.target.updateMatrixWorld(); gl.shadowMap.needsUpdate=true }
  })
  return <>
    <primitive object={flames}/>
    <color attach="background" args={['#17121a']}/><fog attach="fog" args={['#17121a',12,58]}/>
    <hemisphereLight args={['#8f86b0','#3a2a20',1.7]}/>
    <directionalLight ref={sun} color="#ffd2a6" intensity={1.8} castShadow shadow-mapSize={[1024,1024]} shadow-camera-left={-34} shadow-camera-right={34} shadow-camera-top={34} shadow-camera-bottom={-34} shadow-camera-far={80}/>
    {[0,1,2,3].map(i=><pointLight key={i} ref={l=>{if(l) pool.current[i]=l}} color="#ffae52" distance={18} decay={1.4}/>)}
  </>
}
