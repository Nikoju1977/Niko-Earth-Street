import type { HudState } from "./Engine";
import {driveAcoustics,type MotorId} from "./driveAcoustics";
const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
export class DriveSound {
 readonly context:AudioContext;
 private master:GainNode;
 private engine:GainNode;
 private exhaust:GainNode;
 private wind:GainNode;
 private hover:GainNode;
 private tone:OscillatorNode;
 private sub:OscillatorNode;
 private turbine:OscillatorNode;
 private filter:BiquadFilterNode;
 private tyre:GainNode;
 private squeal:GainNode;
 private electric:GainNode;
 private electricTone:OscillatorNode;
 private stopped=false;
 private recorded:AudioBufferSourceNode|null=null;
 private recordedGain:GainNode;
 private referenceRpm=2000;
 private recordingRevision=0;
 constructor(){
  const AudioCtor=window.AudioContext??(window as Window & {webkitAudioContext?:typeof AudioContext}).webkitAudioContext;
  if(!AudioCtor)throw Error("Web Audio indisponible");
  const c=new AudioCtor();this.context=c;
  this.master=c.createGain();this.master.gain.value=.78;
  const limiter=c.createDynamicsCompressor();limiter.threshold.value=-12;limiter.ratio.value=8;this.master.connect(limiter);limiter.connect(c.destination);
  this.recordedGain=c.createGain();this.recordedGain.gain.value=0;this.recordedGain.connect(this.master);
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
  const tyreFilter=c.createBiquadFilter();tyreFilter.type="bandpass";tyreFilter.frequency.value=420;n.connect(tyreFilter);this.tyre=c.createGain();this.tyre.gain.value=0;tyreFilter.connect(this.tyre);this.tyre.connect(this.master);
  const squealFilter=c.createBiquadFilter();squealFilter.type="bandpass";squealFilter.frequency.value=2200;squealFilter.Q.value=3;n.connect(squealFilter);this.squeal=c.createGain();this.squeal.gain.value=0;squealFilter.connect(this.squeal);this.squeal.connect(this.master);
  this.electricTone=c.createOscillator();this.electricTone.type="triangle";this.electric=c.createGain();this.electric.gain.value=0;this.electricTone.connect(this.electric);this.electric.connect(this.master);this.electricTone.start();
  this.turbine=c.createOscillator();this.turbine.type="sine";this.turbine.frequency.value=110;this.hover=c.createGain();this.hover.gain.value=0;this.turbine.connect(this.hover);this.hover.connect(this.master);this.turbine.start();
 }
 resume(){return this.context.resume();}
 async loadRecording(file:File,rpm:number){
  if(this.stopped||file.size<1||file.size>20*1024*1024)throw Error("Enregistrement moteur : 20 Mio maximum");
  const rev=++this.recordingRevision,buffer=await this.context.decodeAudioData(await file.arrayBuffer());
  if(this.stopped||rev!==this.recordingRevision)return false;
  if(!Number.isFinite(buffer.duration)||buffer.duration<.25||buffer.duration>30||buffer.numberOfChannels>2)throw Error("Choisissez une boucle moteur de 0,25 à 30 secondes, mono ou stéréo");
  const next=this.context.createBufferSource();next.buffer=buffer;next.loop=true;next.connect(this.recordedGain);next.start();
  this.recorded?.stop();this.recorded?.disconnect();this.recorded=next;this.referenceRpm=Number.isFinite(rpm)?clamp(rpm,850,6500):2000;return true;
 }
 clearRecording(){++this.recordingRevision;this.recorded?.stop();this.recorded?.disconnect();this.recorded=null;this.recordedGain.gain.setTargetAtTime(0,this.context.currentTime,.03);}
 update(h:HudState|null,on:boolean,volume:number,preview=false,id:MotorId="classic"){
  if(this.stopped)return;const now=this.context.currentTime;
  const active=on&&(preview||h?.mode==="car")&&!document.hidden,airborne=!preview&&!!h?.carFlight&&h.carFlight!=="jump";
  const a=driveAcoustics(id,{rpm:preview?2200:h?.engineRpm,load:preview?.45:h?.carThrottle,speed:preview?0:h?.speedKmh,slip:preview?0:h?.tractionSlip,vertical:h?.carVerticalSpeed,airborne,disabled:!preview&&h?.carDisabled});
  const gain=active&&Number.isFinite(volume)?clamp(volume,0,1):0;
  this.tone.frequency.setTargetAtTime(a.frequency,now,.08);this.sub.frequency.setTargetAtTime(a.frequency*.5,now,.08);
  const sampled=!!this.recorded&&id!=="electric";
  const rpm=preview?2200:(Number.isFinite(h?.engineRpm)?h!.engineRpm!:850),load=preview?.45:clamp(Number.isFinite(h?.carThrottle)?h!.carThrottle!:0,0,1);
  if(this.recorded)this.recorded.playbackRate.setTargetAtTime(clamp(rpm/this.referenceRpm,.4,3.2),now,.07);
  this.recordedGain.gain.setTargetAtTime(sampled&&!h?.carDisabled?gain*(.22+.35*load):0,now,.07);
  this.filter.frequency.setTargetAtTime(a.filter,now,.12);this.engine.gain.setTargetAtTime(gain*a.motor*(sampled?.15:1),now,.07);
  this.exhaust.gain.setTargetAtTime(a.exhaust,now,.1);this.wind.gain.setTargetAtTime(gain*a.wind,now,.18);
  this.tyre.gain.setTargetAtTime(gain*a.tyres,now,.09);this.squeal.gain.setTargetAtTime(gain*a.squeal,now,.06);
  this.electricTone.frequency.setTargetAtTime(a.electricHz,now,.08);this.electric.gain.setTargetAtTime(gain*a.electricGain,now,.08);
  this.turbine.frequency.setTargetAtTime(a.turbine,now,.12);this.hover.gain.setTargetAtTime(airborne?gain*.12:0,now,.1);
 }
 dispose(){if(this.stopped)return;this.clearRecording();this.stopped=true;void this.context.close().catch(()=>{});}
}
