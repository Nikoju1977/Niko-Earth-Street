// Derive a room-scoped routing identifier. This is not an authentication protocol.
export async function voicePeerId(room:string,member:string):Promise<string>{
 if(!/^[a-f0-9]{32}$/i.test(room)||!member||member.length>128)throw Error("Identifiant de salon invalide");
 const bytes=new TextEncoder().encode(JSON.stringify(["niko-voice-v1",room.toLowerCase(),member]));
 const hash=new Uint8Array(await crypto.subtle.digest("SHA-256",bytes));
 return "niko-"+Array.from(hash.slice(0,20),x=>x.toString(16).padStart(2,"0")).join("");
}
export function stopVoiceTracks(stream:Pick<MediaStream,"getTracks">|null){stream?.getTracks().forEach(t=>t.stop());}
export function voiceEligible(mode:string,blocked:boolean){return mode==="walk"&&!blocked;}
