import type {Point} from "./depthCloud";
import type {ScanResult} from "./depthSurface";
import type {LocalAppearance} from "./photoMesh";
export type PhotoFrame={image:HTMLCanvasElement;view:Float32Array;projection:Float32Array;position:Point;forward:Point;depth:number[];columns:number;rows:number;score:number;immutable?:boolean;alphaMask?:{width:number;height:number;valid:Uint8Array}};
export function projectMeasured(p:Point,f:Pick<PhotoFrame,"view"|"projection"|"depth"|"columns"|"rows">):[number,number,number]|null{
 const m=f.view,q=f.projection;
 const x=m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12],y=m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13],z=m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14];
 const d=-z;if(!Number.isFinite(d)||d<.25||d>8)return null;
 const uu=(1+(q[0]*x+q[4]*y+q[8]*z+q[12])/d)/2,vv=(1-(q[1]*x+q[5]*y+q[9]*z+q[13])/d)/2;
 if(!Number.isFinite(uu)||!Number.isFinite(vv)||uu<0||vv<0||uu>1||vv>1)return null;
 const u=uu,v=vv;
 const mask=(f as PhotoFrame).alphaMask;if(mask){const mx=Math.min(mask.width-1,Math.floor(u*mask.width)),my=Math.min(mask.height-1,Math.floor(v*mask.height));if(!mask.valid[my*mask.width+mx])return null;}
 const i=Math.min(f.columns-1,Math.floor(u*f.columns)),j=Math.min(f.rows-1,Math.floor(v*f.rows));
 const observed=f.depth[j*f.columns+i],tolerance=Math.max(.035,d*.025);
 if(!Number.isFinite(observed)||Math.abs(observed-d)>tolerance)return null;
 // Sub-pixel interpolation only within one consistent depth layer. Never blend across an occlusion.
 const px=u*f.columns-.5,py=v*f.rows-.5,x0=Math.max(0,Math.min(f.columns-1,Math.floor(px))),y0=Math.max(0,Math.min(f.rows-1,Math.floor(py))),x1=Math.min(f.columns-1,x0+1),y1=Math.min(f.rows-1,y0+1),tx=Math.max(0,Math.min(1,px-x0)),ty=Math.max(0,Math.min(1,py-y0));
 const taps=[f.depth[y0*f.columns+x0],f.depth[y0*f.columns+x1],f.depth[y1*f.columns+x0],f.depth[y1*f.columns+x1]],weights=[(1-tx)*(1-ty),tx*(1-ty),(1-tx)*ty,tx*ty];
 // A closer measured layer can occlude the triangle even if the nearest pixel matches.
 if(taps.some((z,i)=>weights[i]>.15&&Number.isFinite(z)&&z<d-Math.max(.06,d*.035)))return null;
 const usable=taps.every(z=>Number.isFinite(z)&&Math.abs(z-observed)<=Math.max(.06,d*.035));
 if(usable&&Math.abs(taps.reduce((sum,z,i)=>sum+z*weights[i],0)-d)>tolerance)return null;
 return [u,1-v,d];
}
/** Estimate RGB coverage from sampled real 3D points, without guessing missing colours. */
export function photoCoverage(points:Point[],frames:PhotoFrame[]){
 if(!points.length||!frames.length)return 0;
 let n=0;for(const p of points)if(frames.some(f=>projectMeasured(p,f)!==null))n++;
 return n/points.length;
}
export function keepCoveragePhoto(frames:PhotoFrame[],f:PhotoFrame,points:Point[],max=7,geometry?:{positions:Float32Array;indices:Uint16Array}){
 if(!points.length){keepPhoto(frames,f,max);return;}
 const nearby=frames.some(a=>Math.hypot(a.position[0]-f.position[0],a.position[1]-f.position[1],a.position[2]-f.position[2])<.20&&a.forward.reduce((s,v,i)=>s+v*f.forward[i],0)>.985);
 if(frames.length<max&&!nearby){frames.push(f);return;}
 const stride=Math.max(1,Math.ceil(points.length/1800)),sample=points.filter((_,i)=>i%stride===0);
 const all=[...frames,f];
 const faceCount=geometry?geometry.indices.length/3:0,faceStep=Math.max(1,Math.ceil(faceCount/600));
 const triangles:[Point,Point,Point][]=[];
 if(geometry){const point=(i:number):Point=>[geometry.positions[i*3],geometry.positions[i*3+1],geometry.positions[i*3+2]];for(let i=0;i<faceCount;i+=faceStep){const j=i*3;triangles.push([point(geometry.indices[j]),point(geometry.indices[j+1]),point(geometry.indices[j+2])]);}}
 const count=new Uint8Array(sample.length+triangles.length),masks=all.map(frame=>{const mask=new Uint8Array(count.length);for(let i=0;i<sample.length;i++)mask[i]=projectMeasured(sample[i],frame)?1:0;for(let i=0;i<triangles.length;i++)mask[sample.length+i]=facePhotoProjection(...triangles[i],frame)?1:0;return mask;});
 for(const mask of masks)for(let i=0;i<mask.length;i++)count[i]+=mask[i];
 let newHits=0;for(let i=0;i<count.length;i++){if(count[i]===1&&masks[all.length-1][i])newHits++;}
 const close=frames.findIndex(a=>Math.hypot(a.position[0]-f.position[0],a.position[1]-f.position[1],a.position[2]-f.position[2])<.20&&a.forward.reduce((s,v,i)=>s+v*f.forward[i],0)>.985);
 if(frames.length<max&&!(close>=0&&newHits<Math.max(2,sample.length*.005))){frames.push(f);return;}
 const loss=(k:number)=>masks[k].reduce((n,v,i)=>n+(v&&count[i]===1?(i>=sample.length?4:1):0),0);
 // Prefer coverage first, then image quality only when both cover the same amount.
 let drop=all.length-1,best=loss(drop);
 for(let k=0;k<frames.length;k++){const l=loss(k);if(l<best||(l===best&&all[k].score<all[drop].score)){drop=k;best=l;}}
 if(drop===all.length-1){f.image.width=0;return;}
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
 const colors=r.mesh.vertices.map((_,i)=>{let selected=-1,score=-Infinity;for(let k=0;k<frames.length;k++){const p=projections[k][i];if(!p||!samples[k])continue;const s=frames[k].score/(p[2]*p[2]);if(s>score){selected=k;score=s;}}if(selected<0){covered.push(false);return [255,98,35];}const q=projections[selected][i]!,im=samples[selected]!,x=Math.max(0,Math.min(im.w-1,Math.round(q[0]*(im.w-1)))),y=Math.max(0,Math.min(im.h-1,Math.round((1-q[1])*(im.h-1)))),o=(y*im.w+x)*4;if(im.data[o+3]<128){covered.push(false);return [255,98,35];}measured++;covered.push(true);return [im.data[o],im.data[o+1],im.data[o+2]];});
 const coverage=r.mesh.faces.filter(f=>f.every(i=>covered[i])).length/r.mesh.faces.length;
 return {result:measured?{...r,mesh:{...r.mesh,colors}}:r,appearance:null,coverage,mode:measured?"vertex" as const:"none" as const};
}
export function cameraFrameScore(light:number,sharpness:number,opaqueRatio:number){
 if(![light,sharpness,opaqueRatio].every(Number.isFinite)||light<25||light>235||opaqueRatio<.8)return -1;
 // A smooth well-exposed wall may be genuinely featureless; movement is checked separately.
 return (.2+Math.log1p(Math.max(0,sharpness)))*(1-Math.abs(light-128)/200);
}
/** A photographic face must be visible in a single camera, including its centre and edge midpoints. */
export function facePhotoProjection(a:Point,b:Point,c:Point,frame:PhotoFrame,projected?:([number,number,number]|null)[]){
 const ps=projected??[a,b,c].map(p=>projectMeasured(p,frame));if(ps.some(v=>!v))return null;
 const u=ps[0]!,v=ps[1]!,w=ps[2]!,area=Math.abs((v[0]-u[0])*(w[1]-u[1])-(v[1]-u[1])*(w[0]-u[0]));
 // Reject grazing angles, degenerate geometry and sub-pixel projections.
 const ab=b.map((x,i)=>x-a[i]),ac=c.map((x,i)=>x-a[i]),normal=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]];
 const center3=a.map((x,i)=>(x+b[i]+c[i])/3),ray=frame.position.map((x,i)=>x-center3[i]),length=Math.hypot(...normal)*Math.hypot(...ray);
 if(!Number.isFinite(length)||length<1e-9)return null;
 const facing=Math.abs(normal.reduce((n,x,i)=>n+x*ray[i],0))/length;
 if(facing<.35||area*frame.image.width*frame.image.height<.15||ps.some(q=>!q||q[0]<.001||q[0]>.999||q[1]<.001||q[1]>.999))return null;
 const midpoint=(x:Point,y:Point):Point=>[(x[0]+y[0])/2,(x[1]+y[1])/2,(x[2]+y[2])/2];
 const center:Point=[(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3,(a[2]+b[2]+c[2])/3];
 const probes=[center,midpoint(a,b),midpoint(b,c),midpoint(c,a)],expected=[[ (u[0]+v[0]+w[0])/3,(u[1]+v[1]+w[1])/3],[(u[0]+v[0])/2,(u[1]+v[1])/2],[(v[0]+w[0])/2,(v[1]+w[1])/2],[(w[0]+u[0])/2,(w[1]+u[1])/2]];
 let distortion=0;for(let i=0;i<probes.length;i++){const projected=projectMeasured(probes[i],frame);if(!projected)return null;distortion=Math.max(distortion,Math.hypot((projected[0]-expected[i][0])*frame.image.width,(projected[1]-expected[i][1])*frame.image.height));}
 // UV interpolation assumes locally near-affine projection; reject triangles that stretch many source pixels.
 if(distortion>2.5)return null;
 return {area,facing,score:area*frame.image.width*frame.image.height*frame.score*facing*facing/(1+distortion*.5)};
}
/** Bounded live triangle audit. Never infer completeness from a point-only percentage. */
const coverageCache=new WeakMap<Float32Array,{indices:Uint16Array;limit:number;masks:WeakMap<PhotoFrame,Uint8Array>}>();
export function liveFaceCoverage(positions:Float32Array,indices:Uint16Array,frames:PhotoFrame[],limit=1500,stable=false){
 const total=indices.length/3,step=Math.max(1,Math.ceil(total/Math.max(1,limit))),missing:number[]=[];let checked=0,covered=0;
 const point=(i:number):Point=>[positions[i*3],positions[i*3+1],positions[i*3+2]];
 if(!stable){for(let i=0;i<total;i+=step){const j=i*3,a=point(indices[j]),b=point(indices[j+1]),c=point(indices[j+2]);checked++;if(frames.some(f=>facePhotoProjection(a,b,c,f)))covered++;else missing.push(indices[j],indices[j+1],indices[j+2]);}return {checked,covered,coverage:checked?covered/checked:0,missing:new Uint16Array(missing)};}
 let cache=coverageCache.get(positions);
 if(!cache||cache.indices!==indices||cache.limit!==limit){cache={indices,limit,masks:new WeakMap()};coverageCache.set(positions,cache);}
 const masks=frames.map(f=>{let mask=f.immutable?cache!.masks.get(f):undefined;if(mask)return mask;mask=new Uint8Array(Math.ceil(total/step));let k=0;
 for(let i=0;i<total;i+=step){const j=i*3;mask[k++]=facePhotoProjection(point(indices[j]),point(indices[j+1]),point(indices[j+2]),f)?1:0;}
 if(f.immutable)cache!.masks.set(f,mask);return mask;});
 for(let i=0;i<total;i+=step){const j=i*3;if(masks.some(m=>m[checked]))covered++;else missing.push(indices[j],indices[j+1],indices[j+2]);checked++;}
 return {checked,covered,coverage:checked?covered/checked:0,missing:new Uint16Array(missing)};
}
export function textureMeasured(r:ScanResult,frames:PhotoFrame[]):{result:ScanResult;appearance:LocalAppearance|null;coverage:number;mode:"uv"|"vertex"|"none"}{
 if(!frames.length||!r.origin)return {result:r,appearance:null,coverage:0,mode:"none"};
 const [cx,cz]=r.origin,mesh=r.mesh;
 const raw=mesh.vertices.map(([x,y,z]):Point=>[x+cx,y,z+cz]);
 const projections=frames.map(f=>raw.map(p=>projectMeasured(p,f)));
 const vertices:Point[]=[],uv:[number,number][]=[],faces:number[][]=[],faceMaterial:number[]=[],ids=new Map<string,number>();
 const images=frames.map(f=>f.image),names=frames.map((_,i)=>"camera-"+(i+1)+".png");
 const fallback=-1;
 let textured=0;
 for(const face of mesh.faces){
  let chosen=fallback,best=-Infinity;
  for(let k=0;k<frames.length;k++){
   const match=facePhotoProjection(raw[face[0]],raw[face[1]],raw[face[2]],frames[k],face.map(i=>projections[k][i]));
   if(match&&match.score>best){best=match.score;chosen=k;}
  }
  if(chosen===fallback)continue;
  textured++;
  const f=face.map(id=>{const key=id+":"+chosen;let next=ids.get(key);if(next===undefined){next=vertices.length;ids.set(key,next);vertices.push(mesh.vertices[id] as Point);const p=projections[chosen]?.[id];uv.push(p?[p[0],p[1]]:[.5,.5]);}return next;});
  if(vertices.length>60000)return measuredColors(r,frames,projections);
  faces.push(f);faceMaterial.push(chosen);
 }
 if(!textured)return measuredColors(r,frames,projections);
 const used=[...new Set(faceMaterial)],materialMap=new Map(used.map((id,i)=>[id,i]));
 return {result:{...r,mesh:{vertices,faces}},appearance:{uv,faceMaterial:faceMaterial.map(i=>materialMap.get(i)!),names:used.map(i=>names[i]),images:used.map(i=>images[i])},coverage:textured/mesh.faces.length,mode:"uv"};
}
