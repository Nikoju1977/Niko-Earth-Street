import {tileMesh} from './core.mjs';
// Integer coordinates in 1/16 of a base tile. Raw DEMs remain unchanged.
export function reconcileEdges(tiles,n=16){
 const ready=tiles.filter(t=>t.rawH?.length===(n+1)**2),points=new Map(),lines=new Map(),grids=new Map();
 const key=(x,y)=>x+','+y;
 function edge(t,axis,fixed,start,step,indices){
  const k=axis+':'+fixed,entry={axis,fixed,start,end:start+n*step,step};if(!lines.has(k))lines.set(k,[]);lines.get(k).push(entry);
  for(let i=0;i<=n;i++){const a=start+i*step,x=axis==='v'?fixed:a,y=axis==='v'?a:fixed,k=key(x,y);let p=points.get(k);if(!p){p={x,y,refs:[]};points.set(k,p);}const idx=indices(i);if(!p.refs.some(r=>r.t===t&&r.idx===idx))p.refs.push({t,idx,step});}
 }
 for(const t of ready){const s=t.span||1,x=t.x*n,y=t.y*n;grids.set(t,t.rawH.slice());edge(t,'v',x,y,s,i=>i*(n+1));edge(t,'v',x+s*n,y,s,i=>i*(n+1)+n);edge(t,'h',y,x,s,i=>i);edge(t,'h',y+s*n,x,s,i=>n*(n+1)+i);}
 const memo=new Map();
 function height(x,y){const k=key(x,y);if(memo.has(k))return memo.get(k);const p=points.get(k);if(!p)return 0;let coarser=null;
  for(const [axis,fixed,a]of [['v',x,y],['h',y,x]])for(const e of lines.get(axis+':'+fixed)||[]){if(a<=e.start||a>=e.end||(a-e.start)%e.step===0)continue;if(!coarser||e.step>coarser.step)coarser=e;}
  let h;if(coarser){const e=coarser,a=e.axis==='v'?y:x,lo=e.start+Math.floor((a-e.start)/e.step)*e.step,hi=lo+e.step,f=(a-lo)/e.step;h=e.axis==='v'?height(x,lo)*(1-f)+height(x,hi)*f:height(lo,y)*(1-f)+height(hi,y)*f;}else{const max=Math.max(...p.refs.map(r=>r.step)),refs=p.refs.filter(r=>r.step===max);h=refs.reduce((sum,r)=>sum+r.t.rawH[r.idx],0)/refs.length;}memo.set(k,h);return h;
 }
 for(const p of points.values()){const h=height(p.x,p.y);for(const r of p.refs)grids.get(r.t)[r.idx]=h;}return grids;
}
// Downward skirts cover unloaded neighbor gaps; they do not alter the top surface.
export function skirtMesh(x,z,span,n=16,h=null,depth=12){
 const base=tileMesh(x,z,span,n,h),v=Array.from(base.vertices),i=Array.from(base.indices),edge=[];for(let j=0;j<n;j++)edge.push(j);for(let j=0;j<n;j++)edge.push(j*(n+1)+n);for(let j=n;j>0;j--)edge.push(n*(n+1)+j);for(let j=n;j>0;j--)edge.push(j*(n+1));
 const off=v.length/5;for(const k of edge){const p=k*5;v.push(v[p],v[p+1]-depth,v[p+2],v[p+3],v[p+4]);}
 for(let j=0;j<edge.length;j++){const k=(j+1)%edge.length,a=edge[j],b=edge[k],c=off+j,d=off+k;i.push(a,b,c,c,b,d);}return {vertices:new Float32Array(v),indices:new Uint16Array(i)};
}
export function geometryChanged(a,b,epsilon=.001){if(!a||a.length!==b.length)return true;for(let i=0;i<b.length;i++)if(Math.abs(a[i]-b[i])>epsilon)return true;return false;}
