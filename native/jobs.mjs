import {elevationGrid} from './core.mjs';
import {buildingMesh} from './urban.mjs';
export class GeoJobs {
 constructor(){this.seq=0;this.pending=new Map();this.worker=null;try{if(typeof Worker==='function'){this.worker=new Worker(new URL('./geo.worker.mjs',import.meta.url),{type:'module'});this.worker.onmessage=({data:m})=>{const p=this.pending.get(m.id);if(!p)return;this.pending.delete(m.id);clearTimeout(p.timer);m.error?p.reject(Error(m.error)):p.resolve(m.result);};this.worker.onerror=()=>this.stop();}}catch{this.worker=null;}}
 stop(){this.worker?.terminate();this.worker=null;for(const p of this.pending.values()){clearTimeout(p.timer);p.reject(Error('Worker unavailable'));}this.pending.clear();}
 call(kind,data,transfer=[]){if(!this.worker||this.pending.size>=8)return Promise.reject(Error('Worker busy or unavailable'));return new Promise((resolve,reject)=>{const id=++this.seq;const timer=setTimeout(()=>{this.pending.delete(id);reject(Error('Worker timeout'));this.stop();},5000);this.pending.set(id,{resolve,reject,timer});try{this.worker.postMessage({id,kind,...data},transfer);}catch(e){clearTimeout(timer);this.pending.delete(id);reject(e);}});}
 async dem(pixels,width,height,p,segments=16){if(this.worker){try{const copy=pixels.slice();return await this.call('dem',{pixels:copy.buffer,width,height,u:p.u,v:p.v,s:p.s,segments},[copy.buffer]);}catch{}}return elevationGrid(pixels,width,height,p.u,p.v,p.s,segments);}
 async buildings(items){if(this.worker){try{return await this.call('buildings',{items});}catch{}}return items.map(v=>buildingMesh(v.p,v.h,v.y,v.roof));}
}
