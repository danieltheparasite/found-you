import Peer, { type DataConnection } from 'peerjs'
const opts={config:{iceServers:[{urls:'stun:stun.l.google.com:19302'}]}}, ID=(c:string)=>'foundyou-tag-'+c
export const net={ id:0, host:true, peer:null as Peer|null, conns:new Map<number,DataConnection>(),
  on:(_d:any,_from:number)=>{},
  // Renumber guests 1, 2, 3 so a round never has a gap left by someone who quit.
  compact(){ const all=[...net.conns].sort((a,b)=>a[0]-b[0]); net.conns.clear(); all.forEach(([,c],i)=>net.conns.set(i+1,c)) },
  send(d:unknown,to?:number){ for(const [id,c] of net.conns) if((to===undefined||id===to)&&c.open) c.send(d) },
  close(){ const p=net.peer; net.peer=null; net.conns.clear(); net.id=0; net.host=true; p?.destroy() } }
// A closed tab is not always reported, so both ends ping and give up after 8 s of silence.
function watch(c:DataConnection,gone:()=>void){
  let last=Date.now(), done=false
  const end=()=>{ if(done) return; done=true; clearInterval(timer); c.close(); gone() }
  const timer=setInterval(()=>{ if(c.open) c.send({t:'ping'}); if(Date.now()-last>8000) end() },1000)
  c.on('data',()=>{ last=Date.now() }); c.on('close',end)
}
export function hostRoom(code:string,fail:(m:string)=>void){
  net.close(); const p=net.peer=new Peer(ID(code),opts); p.on('error',e=>fail('Room error: '+e.type))
  p.on('connection',c=>{ const slot=[1,2,3].find(i=>!net.conns.has(i)); if(!slot){ c.on('open',()=>c.close()); return }
    net.conns.set(slot,c); const now=()=>[...net.conns].find(([,v])=>v===c)?.[0]
    c.on('open',()=>{ watch(c,()=>{ const i=now(); if(net.peer===p&&i!==undefined){ net.conns.delete(i); net.on({t:'left'},i) } }); net.on({t:'join'},now()!) }); c.on('data',d=>{ const i=now(); if(i!==undefined) net.on(d,i) }) })
}
export function joinRoom(code:string,fail:(m:string)=>void){
  net.close(); net.host=false; const p=net.peer=new Peer(opts); p.on('error',e=>fail('Could not join: '+e.type))
  p.on('open',()=>{ const c=p.connect(ID(code),{reliable:true}); net.conns.set(0,c); c.on('data',d=>net.on(d,0))
    c.on('open',()=>watch(c,()=>{ if(net.peer===p) fail('The host left the room.') })) })
  setTimeout(()=>{ if(net.peer===p&&!net.conns.get(0)?.open) fail('No direct connection. Check the code or try another network.') },12000)
}
