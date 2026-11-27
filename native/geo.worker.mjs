import {elevationGrid} from './core.mjs';
import {buildingMesh} from './urban.mjs';
self.onmessage=({data:m})=>{try{let result,transfer;if(m.kind==='dem'){result=elevationGrid(new Uint8ClampedArray(m.pixels),m.width,m.height,m.u,m.v,m.s,m.segments);transfer=[result.buffer];}else if(m.kind==='buildings'){result=m.items.map(item=>buildingMesh(item.p,item.h,item.y,item.roof));transfer=result.flatMap(g=>g?[g.vertices.buffer,g.indices.buffer]:[]);}else throw Error('Unknown job');self.postMessage({id:m.id,result},transfer);}catch(e){self.postMessage({id:m.id,error:String(e.message||e)});}};
