import {streamUrl} from "./raveProtocol.ts";
export function classifyLiveLink(raw:string):"direct"|"hls"|"platform"|"invalid"{const link=streamUrl(raw.trim());if(!link)return "invalid";const u=new URL(link),h=u.hostname.toLowerCase();if(["youtube.com","youtu.be","twitch.tv","tiktok.com","facebook.com","fb.watch","instagram.com"].some(domain=>h===domain||h.endsWith("."+domain)))return "platform";return /\.m3u8$/i.test(u.pathname)?"hls":"direct";}
type HlsInstance={loadSource:(url:string)=>void;attachMedia:(v:HTMLVideoElement)=>void;on:(event:string,fn:(event:string,data:{fatal?:boolean})=>void)=>void;destroy:()=>void};
type HlsClass={new(config:Record<string,unknown>):HlsInstance;isSupported:()=>boolean;Events:{MANIFEST_PARSED:string;ERROR:string}};
const HLS_MODULE="https://cdn.jsdelivr.net/npm/hls.js@1.6.13/dist/hls.min.mjs";
export async function connectHls(video:HTMLVideoElement,url:string,active:()=>boolean,onFatal:()=>void):Promise<()=>void>{
 const mod=await import(/* @vite-ignore */ HLS_MODULE) as {default:HlsClass};if(!active())return ()=>{};const Hls=mod.default;if(!Hls?.isSupported())throw Error("HLS non compatible avec ce navigateur");
 const hls=new Hls({enableWorker:false,lowLatencyMode:true,capLevelToPlayerSize:false,maxMaxBufferLength:30,maxBufferSize:20*1024*1024});let destroyed=false;
 const dispose=()=>{if(!destroyed){destroyed=true;hls.destroy();}};
 try{await new Promise<void>((resolve,reject)=>{let settled=false;const finish=(error?:Error)=>{if(settled)return;settled=true;clearTimeout(timer);clearInterval(check);if(error)reject(error);else resolve();};const timer=setTimeout(()=>finish(Error("Flux HLS trop lent ou inaccessible")),15000),check=setInterval(()=>{if(!active())finish(Error("Projection annulée"));},200);hls.on(Hls.Events.MANIFEST_PARSED,()=>finish());hls.on(Hls.Events.ERROR,(_event,data)=>{if(data.fatal){if(!settled)finish(Error("Flux HLS indisponible ou CORS refusé"));else if(active())onFatal();}});hls.loadSource(url);hls.attachMedia(video);});if(!active())dispose();return dispose;}catch(e){dispose();throw e;}
}
