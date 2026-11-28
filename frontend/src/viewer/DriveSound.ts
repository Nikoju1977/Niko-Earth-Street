import type { HudState } from "./Engine";
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
export class DriveSound {
 readonly context:AudioContext;
 readonly music:GainNode;
 private master:GainNode;
 private engine:GainNode;
 private exhaust:GainNode;
 private wind:GainNode;
 private hover:GainNode;
 private tone:OscillatorNode;
 private sub:OscillatorNode;
 private turbine:OscillatorNode;
 private filter:BiquadFilterNode;
 private stopped=false;
 constructor(element:HTMLAudioElement){
  const c=new AudioContext();this.context=c;
  this.master=c.createGain();this.master.gain.value=.78;
  const limiter=c.createDynamicsCompressor();limiter.threshold.value=-12;limiter.ratio.value=8;this.master.connect(limiter);limiter.connect(c.destination);
  this.music=c.createGain();this.music.gain.value=.55;
  c.createMediaElementSource(element).connect(this.music);this.music.connect(this.master);
  this.engine=c.createGain();this.engine.gain.value=0;this.engine.connect(this.master);
  this.filter=c.createBiquadFilter();this.filter.type="lowpass";this.filter.frequency.value=750;this.filter.Q.value=.7;this.filter.connect(this.engine);
  const real=new Float32Array(17),imag=new Float32Array(17);
  for(let i=1;i<17;i++){real[i]=Math.cos(i*.28)/i**.9;imag[i]=Math.sin(i*.62)/i**.85;}
  this.tone=c.createOscillator();this.tone.setPeriodicWave(c.createPeriodicWave(real,imag));this.tone.frequency.value=56.7;this.tone.connect(this.filter);this.tone.start();
  this.sub=c.createOscillator();this.sub.type="triangle";this.sub.frequency.value=28.3;const subgain=c.createGain();subgain.gain.value=.42;this.sub.connect(subgain);subgain.connect(this.filter);this.sub.start();
  const noise=c.createBuffer(1,c.sampleRate*2,c.sampleRate),samples=noise.getChannelData(0);let seed=1970,prev=0;
  for(let i=0;i<samples.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;prev=.83*prev+.17*(seed/2147483648-1);samples[i]=prev*2;}
  const n=c.createBufferSource();n.buffer=noise;n.loop=true;n.start();
  const bp=c.createBiquadFilter();bp.type="bandpass";bp.frequency.value=160;bp.Q.value=.6;n.connect(bp);
  this.exhaust=c.createGain();this.exhaust.gain.value=0;bp.connect(this.exhaust);this.exhaust.connect(this.engine);
  const hp=c.createBiquadFilter();hp.type="highpass";hp.frequency.value=700;n.connect(hp);this.wind=c.createGain();this.wind.gain.value=0;hp.connect(this.wind);this.wind.connect(this.master);
  this.turbine=c.createOscillator();this.turbine.type="sine";this.turbine.frequency.value=110;this.hover=c.createGain();this.hover.gain.value=0;this.turbine.connect(this.hover);this.hover.connect(this.master);this.turbine.start();
 }
 resume(){return this.context.resume();}
 setMusicVolume(v:number){this.music.gain.setTargetAtTime(clamp(v,0,1),this.context.currentTime,.08);}
 update(h:HudState|null,on:boolean,volume:number){
  if(this.stopped)return;const now=this.context.currentTime;
  const active=on&&h?.mode==="car"&&!document.hidden,airborne=!!h?.carFlight&&h.carFlight!=="jump";
  const rpm=clamp(h?.engineRpm??850,850,6500),load=clamp(h?.carThrottle??0,0,1),speed=clamp(h?.speedKmh??0,0,300),gain=clamp(volume,0,1);
  // Four combustion events per crank revolution in a four-stroke V8.
  this.tone.frequency.setTargetAtTime(rpm/60*4,now,.08);this.sub.frequency.setTargetAtTime(rpm/60*2,now,.08);
  this.filter.frequency.setTargetAtTime(380+rpm*.34+load*1100,now,.12);
  this.engine.gain.setTargetAtTime(active?gain*(airborne?.07:.14+load*.20):0,now,.07);
  this.exhaust.gain.setTargetAtTime(.18+load*.42,now,.1);
  this.wind.gain.setTargetAtTime(active?gain*Math.min(.23,speed/900):0,now,.18);
  this.turbine.frequency.setTargetAtTime(115+speed*.8+Math.abs(h?.carVerticalSpeed??0)*8,now,.12);
  this.hover.gain.setTargetAtTime(active&&airborne?gain*.12:0,now,.1);
 }
 dispose(){if(this.stopped)return;this.stopped=true;void this.context.close().catch(()=>{});}
}
