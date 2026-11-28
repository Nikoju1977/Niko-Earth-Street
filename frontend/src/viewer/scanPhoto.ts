import type {Point} from "./depthCloud";
import type {ScanResult} from "./depthSurface";
import type {LocalAppearance} from "./photoMesh";
export type PhotoFrame={image:HTMLCanvasElement;view:Float32Array;projection:Float32Array;position:Point;forward:Point;depth:number[];columns:number;rows:number;score:number};
export function projectMeasured(p:Point,f:Pick<PhotoFrame,"view"|"projection"|"depth"|"columns"|"rows">):[number,number,number]|null{
 const m=f.view,q=f.projection;
 const x=m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],y=m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],z=m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14];
 const d=-z;if(!Number.isFinite(d)||d<.25||d>8)return null;
 const u=(q[0]*x/d-q[8]+1)/2,v=(1-q[5]*y/d+q[9])/2;
 if(!Number.isFinite(u)||!Number.isFinite(v)||u<.015||v<.015||u>.985||v>.985)return null;
 const i=Math.min(f.columns-1,Math.floor(u*f.columns)),j=Math.min(f.rows-1,Math.floor(v*f.rows));
 const observed=f.depth[j*f.columns+i];
 if(!Number.isFinite(observed)||Math.abs(observed-d)>Math.max(.05,d*.035))return null;
 return [u,1-v,d];
}
/** Estimate RGB coverage from sampled real 3D points, without guessing missing colours. */
export function photoCoverage(points:Point[],frames:PhotoFrame[]){
 if(!points.length||!frames.length)return 0;
 let n=0;for(const p of points)if(frames.some(f=>projectMeasured(p,f)!==null))n++;
 return n/points.length;
}
export function keepCoveragePhoto(frames:PhotoFrame[],f:PhotoFrame,points:Point[],max=7){
 if(!points.length){keepPhoto(frames,f,max);return;}
 const stride=Math.max(1,Math.ceil(points.length/1800)),sample=points.filter((_,i)=>i%stride===0);
 const all=[...frames,f],count=new Uint8Array(sample.length),masks=all.map(frame=>Uint8Array.from(sample,p=>projectMeasured(p,frame)?1:0));
 for(const mask of masks)for(let i=0;i<mask.length;i++)count[i]+=mask[i];
 let hits=0,newHits=0;for(let i=0;i<count.length;i++){if(count[i])hits++;if(count[i]===1&&masks[all.length-1][i])newHits++;}
 const close=frames.findIndex(a=>Math.hypot(a.position[0]-f.position[0],a.position[1]-f.position[1],a.position[2]-f.position[2])<.20&&a.forward.reduce((s,v,i)=>s+v*f.forward[i],0)>.985);
 if(frames.length<max&&!(close>=0&&newHits<Math.max(2,sample.length*.005))){frames.push(f);return;}
 const loss=(k:number)=>masks[k].reduce((n,v,i)=>n+(v&&count[i]===1?1:0),0);
 // Prefer coverage first, then image quality only when both cover the same amount.
 let drop=all.length-1,best=loss(drop);
 for(let k=0;k<frames.length;k++){const l=loss(k);if(l<best||(l===best&&all[k].score<all[drop].score)){drop=k;best=l;}}
 if(drop===all.length-1){f.image.width=0;return;}
 if(hits-best<0){f.image.width=0;return;}
 frames[drop].image.width=0;frames[drop]=f;
}
export function keepPhoto(frames:PhotoFrame[],f:PhotoFrame,max=7){
 const close=frames.findIndex(a=>Math.hypot(a.position[0]-f.position[0],a.position[1]-f.position[1],a.position[2]-f.position[2])<.45&&a.forward.reduce((s,v,i)=>s+v*f.forward[i],0)>.92);
 if(close>=0){if(f.score>frames[close].score){frames[close].image.width=0;frames[close]=f;}else f.image.width=0;return;}
 if(frames.length<max){frames.push(f);return;}
 // Preserve viewpoints once full; new coverage can be obtained in a subsequent scan.
 f.image.width=0;
}
// Vertex-colour fallback uses only actual pose-aligned, depth-verified RGB pixels.
function measuredColors(r:ScanResult,frames:PhotoFrame[],projections:([number,number,number]|null)[][]){
 const samples=frames.map(f=>{try{const c=document.createElement("canvas");const scale=Math.min(1,768/Math.max(f.image.width,f.image.height));c.width=Math.max(1,Math.round(f.image.width*scale));c.height=Math.max(1,Math.round(f.image.height*scale));const ctx=c.getContext("2d");if(!ctx)return null;ctx.drawImage(f.image,0,0,c.width,c.height);return {w:c.width,h:c.height,data:ctx.getImageData(0,0,c.width,c.height).data};}catch{return null;}});
 let measured=0;const covered:boolean[]=[];
 const colors=r.mesh.vertices.map((_,i)=>{let selected=-1,score=-Infinity;for(let k=0;k<frames.length;k++){const p=projections[k][i];if(!p||!samples[k])continue;const s=frames[k].score/(p[2]*p[2]);if(s>score){selected=k;score=s;}}if(selected<0){covered.push(false);return [165,174,170];}const q=projections[selected][i]!,im=samples[selected]!,x=Math.max(0,Math.min(im.w-1,Math.round(q[0]*(im.w-1)))),y=Math.max(0,Math.min(im.h-1,Math.round((1-q[1])*(im.h-1)))),o=(y*im.w+x)*4;if(im.data[o+3]<128){covered.push(false);return [165,174,170];}measured++;covered.push(true);return [im.data[o],im.data[o+1],im.data[o+2]];});
 const coverage=r.mesh.faces.filter(f=>f.every(i=>covered[i])).length/r.mesh.faces.length;
 return {result:measured?{...r,mesh:{...r.mesh,colors}}:r,appearance:null,coverage,mode:measured?"vertex" as const:"none" as const};
}
export function cameraFrameScore(light:number,sharpness:number,opaqueRatio:number){
 if(![light,sharpness,opaqueRatio].every(Number.isFinite)||light<25||light>235||opaqueRatio<.8)return -1;
 // A smooth well-exposed wall may be genuinely featureless; movement is checked separately.
 return (.2+Math.log1p(Math.max(0,sharpness)))*(1-Math.abs(light-128)/200);
}
export function textureMeasured(r:ScanResult,frames:PhotoFrame[]):{result:ScanResult;appearance:LocalAppearance|null;coverage:number;mode:"uv"|"vertex"|"none"}{
 if(!frames.length||!r.origin)return {result:r,appearance:null,coverage:0,mode:"none"};
 const [cx,cz]=r.origin,mesh=r.mesh;
 const raw=mesh.vertices.map(([x,y,z]):Point=>[x+cx,y,z+cz]);
 const projections=frames.map(f=>raw.map(p=>projectMeasured(p,f)));
 const vertices:Point[]=[],uv:[number,number][]=[],faces:number[][]=[],faceMaterial:number[]=[],ids=new Map<string,number>();
 const images=frames.map(f=>f.image),names=frames.map((_,i)=>"camera-"+(i+1)+".png");
 const grey=document.createElement("canvas");grey.width=grey.height=2;const ctx=grey.getContext("2d");if(!ctx)return {result:r,appearance:null,coverage:0,mode:"none"};
 ctx.fillStyle="#a5aeaa";ctx.fillRect(0,0,2,2);const fallback=images.length;images.push(grey);names.push("untextured.png");
 let textured=0;
 for(const face of mesh.faces){
  let chosen=fallback,best=-Infinity;
  for(let k=0;k<frames.length;k++){
   const ps=face.map(i=>projections[k][i]);if(ps.some(v=>!v))continue;
   const a=ps[0]!,b=ps[1]!,c=ps[2]!,area=Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]));
   if(area<1e-8)continue;
   const center:Point=[0,0,0];for(const id of face)for(let j=0;j<3;j++)center[j]+=raw[id][j]/3;
   if(!projectMeasured(center,frames[k]))continue;
   const score=area*frames[k].image.width*frames[k].image.height*frames[k].score;
   if(score>best){best=score;chosen=k;}
  }
  if(chosen!==fallback)textured++;
  const f=face.map(id=>{const key=id+":"+chosen;let next=ids.get(key);if(next===undefined){next=vertices.length;ids.set(key,next);vertices.push(mesh.vertices[id] as Point);const p=projections[chosen]?.[id];uv.push(p?[p[0],p[1]]:[.5,.5]);}return next;});
  if(vertices.length>60000)return measuredColors(r,frames,projections);
  faces.push(f);faceMaterial.push(chosen);
 }
 if(!textured)return measuredColors(r,frames,projections);
 return {result:{...r,mesh:{vertices,faces}},appearance:{uv,faceMaterial,names,images},coverage:textured/faces.length,mode:"uv"};
}
