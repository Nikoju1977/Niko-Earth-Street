import type {RoomMessage} from "./connect";
export const RAVE_PREFIX="NIKO_RAVE1 ";
export type RaveEvent={v:1;type:"start";id:string;url:string;at:number;live:boolean}|{v:1;type:"stop";id:string};
export type RaveOffer=Extract<RaveEvent,{type:"start"}>&{sender:string;nick:string;messageId:number};
const validId=(x:unknown):x is string=>typeof x==="string"&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(x);
export function streamUrl(raw:unknown):string|null{
 if(typeof raw!=="string"||raw.length>175)return null;
 try{const u=new URL(raw);const h=u.hostname.toLowerCase().replace(/\.$/,"");if(u.protocol!=="https:"||u.username||u.password||u.port&&u.port!=="443"||!h.includes(".")||h.endsWith(".local")||h.endsWith(".internal")||h.endsWith(".localhost")||/^\d+(\.\d+){3}$/.test(h)||h.includes(":"))return null;return u.href.length<=175?u.href:null;}catch{return null;}
}
export function encodeRave(e:RaveEvent){const msg=RAVE_PREFIX+JSON.stringify(e);if(msg.length>300)throw Error("Lien trop long pour le salon");return msg;}
export function decodeRave(body:string):RaveEvent|null{
 if(!body.startsWith(RAVE_PREFIX)||body.length>300)return null;
 try{const p=JSON.parse(body.slice(RAVE_PREFIX.length));if(p.v!==1||!validId(p.id))return null;if(p.type==="stop")return {v:1,type:"stop",id:p.id};const url=streamUrl(p.url);if(p.type!=="start"||!url||!Number.isSafeInteger(p.at)||p.at<0||typeof p.live!=="boolean")return null;return {v:1,type:"start",id:p.id,url,at:p.at,live:p.live};}catch{return null;}
}
export function raveOffers(messages:RoomMessage[],members:ReadonlySet<string>,now=Date.now()){
 const map=new Map<string,RaveOffer>();for(const m of [...messages].sort((a,b)=>a.id-b.id)){if(!members.has(m.sender))continue;const e=decodeRave(m.body);if(!e)continue;if(e.type==="stop"){if(map.get(m.sender)?.id===e.id)map.delete(m.sender);}else if(e.at<=now+120000&&e.at>=now-7200000)map.set(m.sender,{...e,sender:m.sender,nick:m.nick,messageId:m.id});}return [...map.values()].sort((a,b)=>b.messageId-a.messageId);
}
export function playbackOffset(at:number,now:number,duration:number){if(![at,now,duration].every(Number.isFinite)||duration<=0)return 0;const max=Math.max(0,duration-.05),elapsed=(now-at)/1000;if(!Number.isFinite(elapsed))return elapsed>0?max:0;return Math.max(0,Math.min(max,elapsed));}
export function bassEnergy(data:Uint8Array,sampleRate:number,fftSize:number){if(!data.length||!Number.isFinite(sampleRate)||sampleRate<=0||!Number.isInteger(fftSize)||fftSize<=0)return 0;const lo=Math.max(1,Math.ceil(35*fftSize/sampleRate)),hi=Math.min(data.length-1,Math.floor(150*fftSize/sampleRate));if(hi<lo)return 0;let sum=0;for(let i=lo;i<=hi;i++)sum+=data[i];return sum/(hi-lo+1)/255;}
