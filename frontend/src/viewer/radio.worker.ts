import {createMusicWav} from "./radioMusic";
const ctx=self as unknown as {onmessage:((ev:MessageEvent<string>)=>void)|null;postMessage:(v:unknown,transfer?:Transferable[])=>void};
ctx.onmessage=ev=>{try{const buffer=createMusicWav(ev.data);ctx.postMessage({buffer},[buffer]);}catch(err){ctx.postMessage({error:err instanceof Error?err.message:"Erreur audio"});}};
