import {IMAGERY} from '../geo.mjs';
import {Z,N,wrap} from '../geo.mjs';
export function mipSizes(w,h){if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>4096||h>4096)throw Error('Invalid texture size');const a=[];while(true){a.push([w,h]);if(w===1&&h===1)return a;w=Math.max(1,w>>1);h=Math.max(1,h>>1);}}
export function textureBytes(w,h){return mipSizes(w,h).reduce((sum,[x,y])=>sum+x*y*4,0);}
export function outerLeaves(fine,gx,gy,range=2){const occupied=new Set(fine.map(t=>t.x+'/'+t.y)),out=[];const root=4,cx=Math.floor(gx/root),cy=Math.floor(gy/root);function visit(x,y,span){if(y<0||y+span>N)return;let overlap=false;for(let j=y;j<y+span&&!overlap;j++)for(let i=x;i<x+span;i++)if(occupied.has(i+'/'+j)){overlap=true;break;}if(!overlap){out.push({x,y,span,key:'lod:'+span+':'+x+'/'+y,p:Math.hypot(x+span/2-gx,y+span/2-gy)});return;}if(span===1)return;const s=span/2;for(let j=0;j<2;j++)for(let i=0;i<2;i++)visit(x+i*s,y+j*s,s);}
 for(let j=-range;j<=range;j++)for(let i=-range;i<=range;i++)visit((cx+i)*root,(cy+j)*root,root);return out.sort((a,b)=>a.p-b.p).slice(0,64);}
export function detailKeys(tiles,gx,gy,limit=4){return new Set([...tiles].filter(t=>IMAGERY[t.source]?.maxZoom>=19&&!t.prefetch).map(t=>({t,d:Math.hypot(t.x+.5-gx,t.y+.5-gy)})).filter(a=>a.d<1.6).sort((a,b)=>a.d-b.d).slice(0,limit).map(a=>a.t.key));}
