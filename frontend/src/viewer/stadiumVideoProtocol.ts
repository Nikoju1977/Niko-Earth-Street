import {decodeRave,encodeRave,raveOffers,type RaveEvent} from "./raveProtocol.ts";
import type {RoomMessage} from "./connect";
const PREFIX="NIKO_VIDEO1 ",RAVE="NIKO_RAVE1 ";
export function encodeVideo(event:RaveEvent){const out=PREFIX+encodeRave(event).slice(RAVE.length);if(out.length>300)throw Error("Lien trop long");return out;}
export function decodeVideo(body:string){return body.startsWith(PREFIX)&&body.length<=300?decodeRave(RAVE+body.slice(PREFIX.length)):null;}
export function videoOffers(messages:RoomMessage[],members:ReadonlySet<string>,now=Date.now()){return raveOffers(messages.filter(m=>decodeVideo(m.body)).map(m=>({...m,body:RAVE+m.body.slice(PREFIX.length)})),members,now);}
