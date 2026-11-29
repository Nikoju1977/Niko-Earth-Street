// Optional PeerJS signaling; loaded only after explicit voice opt-in.
export type VoiceCall={peer:string;answer:(stream:MediaStream)=>void;close:()=>void;on:(event:string,callback:(value:any)=>void)=>void};
export type VoicePeer={destroy:()=>void;call:(id:string,stream:MediaStream)=>VoiceCall;on:(event:string,callback:(value:any)=>void)=>void};
type PeerConstructor=new(id:string,options?:object)=>VoicePeer;
let pending:Promise<PeerConstructor>|null=null;
const getPeer=()=>(window as unknown as {Peer?:PeerConstructor}).Peer;
export function loadVoicePeer():Promise<PeerConstructor>{
 const existing=getPeer();if(existing)return Promise.resolve(existing);
 if(pending)return pending;
 pending=new Promise<PeerConstructor>((resolve,reject)=>{
  const script=document.createElement("script");script.src="https://unpkg.com/peerjs@1.5.2/dist/peerjs.min.js";script.async=true;script.referrerPolicy="no-referrer";
  const timer=window.setTimeout(()=>fail(),12000);
  function fail(){window.clearTimeout(timer);script.remove();reject(Error("Signalisation vocale indisponible"));}
  script.onload=()=>{window.clearTimeout(timer);const peer=getPeer();if(peer)resolve(peer);else fail();};
  script.onerror=fail;document.head.appendChild(script);
 }).catch(e=>{pending=null;throw e;});
 return pending;
}
