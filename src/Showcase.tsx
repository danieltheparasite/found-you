import { Suspense, useEffect, useMemo } from 'react'
import { Canvas, useFrame, useLoader } from '@react-three/fiber'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { Character, URLS, makeModel } from './Character'
import type { Agent } from './game'

function Hero({char}:{char:number}){
  const a=useMemo(()=>({char,x:0,y:0,z:0,vx:0,vz:0,yaw:0,ground:true,crouch:false,stun:0,tag:1.2,hide:0}) as Agent,[char])
  useFrame(({clock},dt)=>{ a.yaw=-Math.PI+Math.sin(clock.elapsedTime*.7)*.5; a.tag-=dt })
  return <Character key={char} agent={a} self={false} first={()=>false}/>
}
// Head shots for the menu and scoreboard, rendered once from the real models.
let cached:string[]|undefined
function Faces({done}:{done:(f:string[])=>void}){
  const models=useLoader(GLTFLoader,URLS)
  useEffect(()=>{
    if(cached){ done(cached); return }
    const r=new THREE.WebGLRenderer({alpha:true,antialias:true}); r.setSize(160,160)
    const cam=new THREE.PerspectiveCamera(30,1,.1,20); cam.position.set(.5,1.8,3.4); cam.lookAt(0,1.6,0)
    done(cached=models.map((g,i)=>{ const s=new THREE.Scene(); const m=makeModel(g,i,models), mx=new THREE.AnimationMixer(m); mx.clipAction(g.animations.find(c=>c.name==='Idle')!).play(); mx.update(.1); s.add(m,new THREE.HemisphereLight('#ffffff','#776655',3.2)); r.render(s,cam); return r.domElement.toDataURL() }))
    r.dispose(); r.forceContextLoss()
  },[models])
  return null
}
export function Showcase({char,onFaces}:{char:number;onFaces:(f:string[])=>void}){
  return <Canvas flat camera={{position:[0,1.5,4.3],fov:32}} onCreated={({camera})=>camera.lookAt(0,.95,0)}>
    <hemisphereLight args={['#fff1da','#43306b',2.3]}/><directionalLight position={[3,4,2]} intensity={1.6}/>
    <Suspense fallback={null}><Hero char={char}/><Faces done={onFaces}/></Suspense>
  </Canvas>
}
