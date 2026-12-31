// All sound is synthesised: layered noise and tones through a stone-room reverb.
export const audio={on:true}
let ctx:AudioContext, out:GainNode, wet:GainNode, hiss:AudioBuffer, amb:{stop:()=>void}|null=null
function init(){
  if(ctx){ if(ctx.state==='suspended') ctx.resume(); return }
  ctx=new AudioContext(); const comp=ctx.createDynamicsCompressor(); comp.connect(ctx.destination); out=ctx.createGain(); out.gain.value=.8; out.connect(comp)
  const buf=(sec:number,decay:number)=>{ const b=ctx.createBuffer(2,ctx.sampleRate*sec,ctx.sampleRate); for(let c=0;c<2;c++){ const d=b.getChannelData(c); for(let i=0;i<d.length;i++) d[i]=(Math.random()*2-1)*(1-i/d.length)**decay } return b }
  const verb=ctx.createConvolver(); verb.buffer=buf(1.8,3.2); wet=ctx.createGain(); wet.gain.value=.22; wet.connect(verb).connect(out); hiss=buf(2,0)
}
type N=[from:number,to:number,dur:number,vol:number,delay?:number]
function shape(src:AudioScheduledSourceNode&AudioNode,[,,dur,vol,delay=0]:N,pan:number,echo:number,via?:AudioNode){
  const t=ctx.currentTime+delay, g=ctx.createGain(), p=ctx.createStereoPanner(); p.pan.value=pan
  g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(vol,t+Math.min(.012,dur/4)); g.gain.exponentialRampToValueAtTime(.001,t+dur)
  ;(via?src.connect(via):src).connect(g).connect(p); p.connect(out); if(echo){ const s=ctx.createGain(); s.gain.value=echo; p.connect(s).connect(wet) }
  src.start(t); src.stop(t+dur+.05)
}
function noise(type:BiquadFilterType,n:N,v:number,pan:number,echo=.5,q=1){ const s=ctx.createBufferSource(), f=ctx.createBiquadFilter(), t=ctx.currentTime+(n[4]??0); s.buffer=hiss; s.loop=true; f.type=type; f.Q.value=q
  f.frequency.setValueAtTime(n[0],t); f.frequency.exponentialRampToValueAtTime(n[1],t+n[2]); shape(s,[n[0],n[1],n[2],n[3]*v,n[4]],pan,echo,f) }
function tone(type:OscillatorType,n:N,v:number,pan:number,echo=.4){ const o=ctx.createOscillator(), t=ctx.currentTime+(n[4]??0); o.type=type
  o.frequency.setValueAtTime(n[0],t); o.frequency.exponentialRampToValueAtTime(n[1],t+n[2]); shape(o,[n[0],n[1],n[2],n[3]*v,n[4]],pan,echo) }
export function sfx(name:string,v=1,pan=0){
  if(!audio.on||v<.02) return
  init(); const j=.85+Math.random()*.3
  const N_=(t:BiquadFilterType,n:N,echo?:number,q?:number)=>noise(t,n,v,pan,echo,q), T=(t:OscillatorType,n:N,echo?:number)=>tone(t,n,v,pan,echo)
  switch(name){
    case 'step': N_('lowpass',[1100*j,300,.07,.3]); N_('highpass',[2600*j,2000,.025,.09]); T('sine',[105*j,55,.07,.22]); break
    case 'land': N_('lowpass',[700,120,.18,.5]); T('sine',[95,34,.2,.5]); break
    case 'jump': N_('bandpass',[420*j,1300,.14,.22],.3); break
    case 'slide': N_('bandpass',[2600*j,450,.55,.4],.4,2); N_('lowpass',[300,90,.5,.45]); break
    case 'dash': N_('bandpass',[250,2800,.34,.8],.5,1.5); for(const f of [1760,2637,3300]) T('square',[f*j,f*.98,.12,.05,.02],.8); T('sine',[120,45,.3,.4]); break
    case 'blink': T('sine',[180,1500,.2,.35],.9); [1047,1568,2093,2794].forEach((f,i)=>T('triangle',[f,f*1.01,.45,.11,.12+i*.045],1)); N_('highpass',[900,6000,.25,.2],.8); break
    case 'slam': T('sine',[130,26,.7,.9]); N_('lowpass',[1600,80,.75,.8],.9); for(let i=0;i<7;i++) N_('bandpass',[900+Math.random()*1800,400,.05,.25,.15+Math.random()*.4],.8,4); break
    case 'vanish': N_('highpass',[5000,500,.7,.3],.9); T('sine',[720,170,.6,.18],1); T('sine',[731,176,.6,.18],1); break
    case 'shot': N_('highpass',[1400,900,.045,.8],.6); N_('lowpass',[2200,250,.14,.7],.7); T('sine',[190,55,.1,.5]); N_('bandpass',[3400,3000,.02,.3,.09],.2,6); break
    case 'grapple': N_('bandpass',[3000,2600,.03,.5],.3,8); N_('bandpass',[500,3200,.28,.35],.4,6); for(const f of [830,1245,2210]) T('triangle',[f,f*.97,.18,.14,.27],.8); break
    case 'tag': T('sine',[160,50,.18,.8]); N_('lowpass',[1500,300,.09,.6]); T('triangle',[660,660,.18,.25,.04]); T('triangle',[990,990,.35,.25,.13],.9); break
    case 'pad': T('sine',[130,620,.22,.45]); T('triangle',[260,1240,.22,.15]); N_('bandpass',[400,2400,.3,.25]); break
    case 'orb': [784,988,1319,1568].forEach((f,i)=>T('square',[f,f,.12,.09,i*.055],.7)); break
    case 'ui': T('square',[660*j,990,.05,.07],0); break
    case 'tick': T('square',[880,880,.07,.12],.2); break
    case 'win': [523,659,784,1047].forEach((f,i)=>T('square',[f,f,i===3?.6:.16,.14,i*.13],.6)); break
    case 'lose': [392,330,262,196].forEach((f,i)=>T('triangle',[f,f*.99,.35,.3,i*.18],.6)); break
    case 'heart': T('sine',[68,40,.14,.7],0); T('sine',[60,36,.16,.55,.17],0); break
    case 'drip': T('sine',[1500*j,480,.09,.16],1); break
    case 'crackle': for(let i=0;i<3;i++) N_('highpass',[2000+Math.random()*3000,2000,.015,.12,Math.random()*.25],.3); break
  }
}
export function ambience(on:boolean){
  if(!on){ amb?.stop(); amb=null; return }
  if(amb||!audio.on) return
  init(); const g=ctx.createGain(); g.gain.value=.11; g.connect(out)
  const wind=ctx.createBufferSource(), f=ctx.createBiquadFilter(); wind.buffer=hiss; wind.loop=true; f.type='lowpass'; f.frequency.value=260; wind.connect(f).connect(g)
  const lfo=ctx.createOscillator(), depth=ctx.createGain(); lfo.frequency.value=.09; depth.gain.value=130; lfo.connect(depth).connect(f.frequency)
  const drone=[55,55.4,82.6].map(hz=>{ const o=ctx.createOscillator(), a=ctx.createGain(); o.frequency.value=hz; a.gain.value=.25; o.connect(a).connect(g); return o })
  const all=[wind,lfo,...drone]; all.forEach(n=>n.start())
  const timer=setInterval(()=>{ const r=Math.random(); if(r<.18) sfx('drip',.8,Math.random()*2-1); else if(r<.6) sfx('crackle',.6,Math.random()*2-1) },900)
  amb={stop:()=>{ clearInterval(timer); all.forEach(n=>n.stop()); g.disconnect() }}
}
