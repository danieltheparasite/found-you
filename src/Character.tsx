import { useMemo, useRef } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { CHARS } from './chars'
import { outfit } from './gear'
import { pops } from './Effects'
import type { Agent } from './game'

export const URLS=CHARS.map(c=>`/models/${c.model}.glb`)
useLoader.preload(GLTFLoader,URLS)
export function makeModel(gltf:{scene:THREE.Object3D},char:number,all:{scene:THREE.Object3D}[]){
  const model=clone(gltf.scene), hide=char===5?/Hat|Cape|Spellbook|Wand|Staff/:char===4?/Cape|Sword|Shield|Wand|Staff|Spellbook|Axe|Mug|Crossbow|Knife|Throwable/:/Sword|Shield|Wand|Staff|Spellbook|Axe|Mug|Crossbow|Knife|Throwable/
  model.traverse(o=>{ if(hide.test(o.name)) o.visible=false })
  outfit(model,char,all)
  model.traverse(o=>{ o.castShadow=false; o.frustumCulled=false })
  return model
}
export function Character({agent:a,self,first}:{agent:Agent;self:boolean;first:()=>boolean}){
  const all=useLoader(GLTFLoader,URLS), gltf=all[a.char], root=useRef<THREE.Group>(null!), cur=useRef(''), blob=useRef<THREE.Mesh>(null!)
  const {model,mixer,acts,size}=useMemo(()=>{
    const model=makeModel(gltf,a.char,all)
    const mixer=new THREE.AnimationMixer(model)
    return {model,mixer,acts:Object.fromEntries(gltf.animations.map(c=>[c.name,mixer.clipAction(c)])),size:.82}
  },[gltf,a.char])
  useFrame(({camera},dt)=>{
    const g=root.current, sp=Math.hypot(a.vx,a.vz)
    const name=a.stun>0?'Hit_A':a.tag>0?(a.char>=4?'1H_Ranged_Shoot':'Interact'):!a.ground?'Jump_Idle':sp>4.8?'Running_A':sp>.4?'Walking_A':a.char>=4?'1H_Ranged_Aiming':'Idle'
    if(name!==cur.current){ acts[cur.current]?.fadeOut(.15); acts[name]?.reset().fadeIn(.15).play(); cur.current=name }
    if(Math.hypot(camera.position.x-a.x,camera.position.z-a.z)<55) mixer.update(dt)
    blob.current.visible=a.ground
    g.visible=self?!first():a.hide<=0; g.position.set(a.x,a.y,a.z); const slide=a.crouch&&sp>6
    g.rotation.set(slide?-1:0,a.yaw+Math.PI,0,'YXZ')
    const pop=Math.max(0,1-(performance.now()-(pops[a.id]??-999))/240)
    g.scale.set(size*(1-.75*pop),size*(slide?.85:a.crouch?.62:1)*(1+.7*pop),size*(1-.75*pop))
  })
  return <group ref={root}><primitive object={model}/><mesh ref={blob} rotation-x={-Math.PI/2} position-y={.04}><circleGeometry args={[.55,14]}/><meshBasicMaterial color="#000" transparent opacity={.35} depthWrite={false}/></mesh></group>
}
