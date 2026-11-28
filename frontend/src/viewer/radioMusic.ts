// Original procedural music for RAUS. No sampled or third-party music.
export const TRACKS=[
 {id:"night-drive",title:"Night Drive",style:"Synthwave",bpm:108,root:45,seed:19769},
 {id:"blacktop",title:"Blacktop",style:"Dark techno",bpm:132,root:38,seed:69017},
 {id:"skyline",title:"Skyline",style:"Melodic house",bpm:122,root:41,seed:49121},
] as const;
export type TrackId=typeof TRACKS[number]["id"];
const TAU=2*Math.PI;
const hz=(n:number)=>440*2**((n-69)/12);
const sat=(v:number)=>Math.tanh(v*1.25)/Math.tanh(1.25);
export function createMusicWav(id:string,rate=44100,bars=16):ArrayBuffer{
 const tr=TRACKS.find(t=>t.id===id);if(!tr)throw Error("Piste inconnue");
 if(!Number.isInteger(rate)||rate<8000||rate>48000||!Number.isInteger(bars)||bars<1||bars>32)throw Error("Format invalide");
 const beat=60/tr.bpm,n=Math.floor(bars*4*beat*rate),buf=new ArrayBuffer(44+n*4),v=new DataView(buf);
 const tag=(i:number,s:string)=>{for(let j=0;j<s.length;j++)v.setUint8(i+j,s.charCodeAt(j));};
 tag(0,"RIFF");v.setUint32(4,36+n*4,true);tag(8,"WAVE");tag(12,"fmt ");v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,2,true);v.setUint32(24,rate,true);v.setUint32(28,rate*4,true);v.setUint16(32,4,true);v.setUint16(34,16,true);tag(36,"data");v.setUint32(40,n*4,true);
 let seed:number=tr.seed,old=0;
 const chords=[[0,3,7],[-4,-1,3],[-2,1,5],[-5,-2,2]],arp=[0,7,12,7,3,7,10,7];
 const dark=id==="blacktop",house=id==="skyline";
 for(let i=0;i<n;i++){
  const t=i/rate,b=t/beat,bar=Math.floor(b/4),phase=b%1,kT=phase*beat,six=(b*4)%1,hT=six*beat/4;
  const half=Math.floor(b*2),sub=(b*2)%1*beat/2,ch=chords[Math.floor(bar/2)%4],note=tr.root+ch[0]+(dark?0:half%8===7?12:0);
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;const white=seed/2147483648-1,high=white-old;old=white;
  const kick=Math.sin(TAU*(46*kT+9*(1-Math.exp(-42*kT))))*Math.exp(-kT*(dark?10:13))*.68;
  const hat=high*Math.exp(-hT*(Math.floor(b*4)%4===2?32:75))*(dark?.10:.075);
  const clap=(Math.floor(b)%4===1||Math.floor(b)%4===3)?white*Math.exp(-kT*24)*.17+Math.sin(TAU*170*kT)*Math.exp(-kT*35)*.04:0;
  const f=hz(note-12),env=(1-Math.exp(-sub*140))*Math.exp(-sub*(house?10:7));
  const bass=(Math.sin(TAU*f*sub)+.26*Math.sin(TAU*2*f*sub)+.13*Math.sin(TAU*3*f*sub))*env*.32;
  const duck=.25+.75*(1-Math.exp(-kT*10));
  let pl=0,pr=0;for(let j=0;j<3;j++){const q=hz(tr.root+12+ch[j]);pl+=(Math.sin(TAU*q*t)+.18*Math.sin(TAU*2*q*t))*.035;pr+=(Math.sin(TAU*q*1.002*t)+.18*Math.sin(TAU*2*q*1.002*t))*.035;}
  const leadF=hz(tr.root+24+ch[0]+arp[half%8]),lead=(Math.sin(TAU*leadF*sub)+.22*Math.sin(TAU*leadF*2*sub))*(1-Math.exp(-sub*100))*Math.exp(-sub*14)*(dark?.035:.09);
  const fade=Math.min(1,t/.025,(n-i)/rate/.035),core=kick+hat+clap+bass*duck;
  const l=sat((core+pl*duck+lead*.82)*.88)*fade,r=sat((core+pr*duck+lead)*.88)*fade;
  v.setInt16(44+i*4,Math.round(l*32760),true);v.setInt16(46+i*4,Math.round(r*32760),true);
 }
 return buf;
}
