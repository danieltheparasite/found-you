import * as THREE from 'three'
type V=[number,number,number]
const V3=(x:number,y:number,z:number)=>new THREE.Vector3(x,y,z)
const mat=(color:string,extra:THREE.MeshStandardMaterialParameters={})=>new THREE.MeshStandardMaterial({color,flatShading:true,...extra})
const part=(to:THREE.Object3D,geo:THREE.BufferGeometry,color:string,p:V=[0,0,0],r:V=[0,0,0],extra={})=>{ const m=new THREE.Mesh(geo,mat(color,extra)); m.position.set(...p); m.rotation.set(...r); to.add(m); return m }
const box=(w:number,h:number,d:number)=>new THREE.BoxGeometry(w,h,d)
const cyl=(r:number,h:number)=>new THREE.CylinderGeometry(r,r,h,10)
const tube=(p:THREE.Vector3[],r:number)=>new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p),24,r,5)
const C=V3(0,1.7,0), smooth=THREE.MathUtils.smoothstep

// Split the donor head by texture region: u in [1/8,1/4) is hair and brows, the rest is skin.
function splitHead(geo:THREE.BufferGeometry){
  const g=geo.index?geo.toNonIndexed():geo.clone(), uv=g.attributes.uv, skin:number[]=[], hair:number[]=[]
  for(let i=0;i<uv.count;i+=3){ const u=(uv.getX(i)+uv.getX(i+1)+uv.getX(i+2))/3; (u>=.125&&u<.25?hair:skin).push(i,i+1,i+2) }
  const pick=(ids:number[])=>{ const out=new THREE.BufferGeometry()
    for(const [name,a] of Object.entries(g.attributes)){ const data:number[]=[]; for(const i of ids) for(let k=0;k<a.itemSize;k++) data.push(a.getComponent(i,k))
      out.setAttribute(name,name==='skinIndex'?new THREE.Uint16BufferAttribute(data,a.itemSize):new THREE.Float32BufferAttribute(data,a.itemSize)) }
    return out }
  return {skin:pick(skin),hair:pick(hair)}
}
// Subdivide the hair and push it into a style. Vertices on the hairline stay put, so it never gaps or clips.
function sculpt(hair:THREE.BufferGeometry,skin:THREE.BufferGeometry,shape:(p:THREE.Vector3)=>THREE.Vector3){
  const at=(g:THREE.BufferGeometry,i:number)=>V3(0,0,0).fromBufferAttribute(g.attributes.position as THREE.BufferAttribute,i)
  const key=(v:THREE.Vector3)=>`${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`, edges=new Set<string>(), line:THREE.Line3[]=[]
  const each=(g:THREE.BufferGeometry,f:(a:THREE.Vector3,b:THREE.Vector3)=>void)=>{ for(let i=0;i<g.attributes.position.count;i+=3) for(let k=0;k<3;k++) f(at(g,i+k),at(g,i+(k+1)%3)) }
  each(skin,(a,b)=>edges.add([key(a),key(b)].sort().join('|')))
  each(hair,(a,b)=>{ if(edges.has([key(a),key(b)].sort().join('|'))) line.push(new THREE.Line3(a,b)) })
  const P=hair.attributes.position, out:number[]=[], si:number[]=[], sw:number[]=[], near=V3(0,0,0)
  const put=(v:THREE.Vector3,src:number)=>{ let d=1; for(const l of line) d=Math.min(d,l.closestPointToPoint(v,true,near).distanceTo(v))
    const brow=v.y<1.82&&v.z>.2, q=brow?v:v.clone().lerp(shape(v),Math.min(1,d/.13)); out.push(q.x,q.y,q.z)
    for(let k=0;k<4;k++){ si.push(hair.attributes.skinIndex.getComponent(src,k)); sw.push(hair.attributes.skinWeight.getComponent(src,k)) } }
  const split=(a:THREE.Vector3,b:THREE.Vector3,c:THREE.Vector3,n:number,src:number)=>{
    if(!n){ put(a,src); put(b,src); put(c,src); return }
    const ab=a.clone().add(b).multiplyScalar(.5), bc=b.clone().add(c).multiplyScalar(.5), ca=c.clone().add(a).multiplyScalar(.5)
    split(a,ab,ca,n-1,src); split(ab,b,bc,n-1,src); split(ca,bc,c,n-1,src); split(ab,bc,ca,n-1,src) }
  for(let i=0;i<P.count;i+=3) split(at(hair,i),at(hair,i+1),at(hair,i+2),2,i)
  const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(out,3))
  g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(si,4)); g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(sw,4)); g.computeVertexNormals(); return g
}
// Slicked back: a smooth raised sweep, a side part and comb lines.
const slick=(p:THREE.Vector3)=>{ const d=p.clone().sub(C), r=d.length(); d.divideScalar(r)
  const dome=1/Math.hypot(d.x/.53,d.y/.55,d.z/.53), sweep=.11*Math.exp(-((d.y-.8)**2+(d.z-.45)**2)/.12)
  const lines=.012*Math.sin(p.x*42), part=-.035*Math.exp(-(((p.x+.2)/.035)**2))*smooth(p.y,1.95,2.1)
  return C.clone().addScaledVector(d,THREE.MathUtils.lerp(r,dome+sweep+lines+part,smooth(p.y,1.72,1.95))) }
// Mad scientist: swept-out tufts at the sides and back, flat on top for the goggles.
const TUFTS=([[-1,.35,0],[1,.35,0],[-.9,.6,-.35],[.9,.6,-.35],[-.85,.1,-.5],[.85,.1,-.5],[-.45,.7,-.6],[.45,.7,-.6],[0,.55,-.85],[-.4,.2,-.9],[.4,.2,-.9]] as V[]).map(t=>V3(...t).normalize())
const wild=(p:THREE.Vector3)=>{ const d=p.clone().sub(C), r=Math.min(d.length(),.57); d.normalize()
  let lift=0; for(const t of TUFTS) lift=Math.max(lift,.24*Math.max(0,1-d.angleTo(t)/.36))
  return C.clone().addScaledVector(d,r+.02+lift) }

export function outfit(model:THREE.Object3D,char:number,all:{scene:THREE.Object3D}[]){
  model.updateMatrixWorld(true)
  const paint=(re:RegExp,color:string)=>model.traverse(o=>{ const m=o as THREE.Mesh; if(m.isMesh&&re.test(m.name)) m.material=new THREE.MeshStandardMaterial({color}) })
  const bone=(n:string)=>model.getObjectByName(n)!
  const fix=(n:string,m:THREE.Object3D)=>{ model.add(m); m.updateMatrixWorld(true); bone(n).attach(m) }
  const make=(geo:THREE.BufferGeometry,color:string,p:V=[0,0,0],r:V=[0,0,0],n='head')=>{ const g=new THREE.Group(); part(g,geo,color,p,r); fix(n,g) }
  if(char<4) return
  let head:THREE.SkinnedMesh|undefined; model.traverse(o=>{ if((o as THREE.SkinnedMesh).isSkinnedMesh&&/_Head$/.test(o.name)) head=o as THREE.SkinnedMesh })
  const donor=all[0].scene.getObjectByName('Knight_Head') as THREE.SkinnedMesh|undefined
  if(!head||!donor) return
  const {skin,hair}=splitHead(donor.geometry), style=sculpt(hair,skin,char===4?slick:wild)
  head.geometry=skin; head.material=donor.material
  const colour=char===4?'#17141c':'#d5d9de', locks=new THREE.SkinnedMesh(style,mat(colour,{side:THREE.DoubleSide,roughness:.7}))
  locks.position.copy(head.position); locks.quaternion.copy(head.quaternion); locks.scale.copy(head.scale); head.parent!.add(locks); locks.bind(head.skeleton,head.bindMatrix)

  // Ray hits let added pieces rest exactly on the surface beneath them.
  const ray=new THREE.Raycaster()
  const surface=(geo:THREE.BufferGeometry,from:THREE.Vector3,dir:THREE.Vector3)=>{ ray.set(from,dir); return ray.intersectObject(new THREE.Mesh(geo,mat('#fff',{side:THREE.DoubleSide})))[0]?.point }
  const gun=new THREE.Group(), mount=all[4].scene.getObjectByName('1H_Crossbow'), slot=model.getObjectByName('handslotr')
  if(mount&&slot){ gun.position.copy(mount.position); gun.quaternion.copy(mount.quaternion); slot.add(gun); gun.scale.setScalar(.85); gun.name='gun' }
  if(char===4){ paint(/Body|Arm|Leg/,'#20222c')
    let body:THREE.BufferGeometry|undefined; model.traverse(o=>{ if(/_Body$/.test(o.name)) body=(o as THREE.Mesh).geometry })
    const panel=(width:(t:number)=>number,lift:number,color:string,low:number,high:number)=>{ const v:number[]=[], rows:THREE.Vector3[][]=[]
      for(let i=0;i<=10;i++){ const t=i/10, y=low+(high-low)*t; rows.push([-1,-.5,0,.5,1].map(s=>{ const x=s*width(t)/2, h=surface(body!,V3(x,y,2),V3(0,0,-1)); return V3(x,y,(h?h.z:.3)+lift) })) }
      for(let i=0;i<10;i++) for(let j=0;j<4;j++) for(const q of [rows[i][j],rows[i][j+1],rows[i+1][j+1],rows[i][j],rows[i+1][j+1],rows[i+1][j]]) v.push(q.x,q.y,q.z)
      const g=new THREE.BufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute(v,3)); g.computeVertexNormals(); make(g,color,[0,0,0],[0,0,0],'chest') }
    if(body){ panel(t=>.03+.2*t,.014,'#f1ede2',.86,1.17); panel(t=>t>.85?.08:.05+.03*(1-t),.028,'#b3262e',.84,1.15) }
    // Sunglasses sit just ahead of the nose, with arms running back to the ears.
    const shades=new THREE.Group()
    for(const d of [-1,1]){ part(shades,box(.22,.12,.03),'#0a0a0e',[d*.225,1.615,.482],[0,0,0],{roughness:.2}); part(shades,tube([V3(d*.33,1.65,.48),V3(d*.48,1.65,.32),V3(d*.535,1.65,.04)],.015),'#0a0a0e') }
    part(shades,tube([V3(-.12,1.65,.485),V3(0,1.665,.56),V3(.12,1.65,.485)],.014),'#0a0a0e'); fix('head',shades)
    // Suppressed pistol.
    part(gun,box(.09,.21,.11),'#1b1b21',[0,-.04,0],[.25,0,0]); part(gun,box(.09,.05,.34),'#2b2e37',[0,.045,.12]); part(gun,box(.115,.11,.46),'#585e6c',[0,.12,.14])
    part(gun,cyl(.062,.32),'#15161b',[0,.12,.53],[Math.PI/2,0,0]); part(gun,cyl(.03,.02),'#050506',[0,.12,.7],[Math.PI/2,0,0])
    part(gun,box(.02,.035,.03),'#15161b',[0,.19,.34]); part(gun,box(.08,.035,.03),'#15161b',[0,.19,-.06]); part(gun,new THREE.TorusGeometry(.05,.012,5,12),'#2b2e37',[0,-.005,.11],[0,Math.PI/2,0]) }
  else { paint(/Body|Arm/,'#e4e8e2'); paint(/Leg/,'#4a5260')
    // Goggles pushed up on the head: strap and lenses follow the hair surface.
    const top=(x:number,z:number)=>surface(style,V3(x,4,z),V3(0,-1,0)), z=.17, strap:THREE.Vector3[]=[]
    for(let x=-.46;x<=.461;x+=.092){ const h=top(x,z); if(h) strap.push(V3(x,h.y+.028,z)) }
    const goggles=new THREE.Group(); if(strap.length>2) part(goggles,tube(strap,.03),'#4a3426')
    for(const d of [-1,1]){ const h=top(d*.17,z); if(!h) continue
      const n=h.clone().sub(C).normalize(), lens=new THREE.Group(); lens.position.copy(h).addScaledVector(n,.075); lens.quaternion.setFromUnitVectors(V3(0,1,0),n)
      part(lens,cyl(.125,.09),'#b8862f'); part(lens,cyl(.09,.02),'#63e6d4',[0,.05,0],[0,0,0],{emissive:'#1c6f66'}); goggles.add(lens) }
    fix('head',goggles)
    // Grapple launcher with a three-claw hook and rope spool.
    part(gun,box(.1,.21,.12),'#5a3a26',[0,-.04,0],[.25,0,0]); part(gun,box(.17,.17,.36),'#c98a2e',[0,.14,.07]); part(gun,cyl(.07,.3),'#8a939e',[0,.14,.4],[Math.PI/2,0,0])
    part(gun,cyl(.095,.07),'#4a3426',[0,.14,.55],[Math.PI/2,0,0]); part(gun,cyl(.025,.2),'#c8d0d8',[0,.14,.66],[Math.PI/2,0,0])
    for(let i=0;i<3;i++){ const claw=new THREE.Group(); claw.position.set(0,.14,.75); claw.rotation.z=i*Math.PI*2/3
      part(claw,tube([V3(0,0,0),V3(0,.09,.025),V3(0,.15,-.03),V3(0,.14,-.09)],.022),'#c8d0d8'); part(claw,new THREE.ConeGeometry(.032,.07,6),'#c8d0d8',[0,.138,-.12],[-Math.PI/2,0,0]); gun.add(claw) }
    part(gun,cyl(.11,.09),'#3d4550',[-.13,.13,.03],[0,0,Math.PI/2]); part(gun,new THREE.TorusGeometry(.072,.024,6,14),'#d9cba0',[-.19,.13,.03],[0,Math.PI/2,0])
    part(gun,cyl(.045,.22),'#63e6d4',[0,.27,.06],[Math.PI/2,0,0],{emissive:'#1c6f66'}) }
}
