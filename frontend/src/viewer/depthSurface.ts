import type {Point} from "./depthCloud";
import {SurfaceCoverage} from "./surfaceCoverage.ts";
import {meshTopology} from "./meshTopology.ts";
import type {HomeModel} from "./homeModel";
import type {LocalMesh} from "./localMesh";
type Cell={p:Point;n:number;last:number};
export type ScanResult={model:HomeModel;mesh:LocalMesh;spawn:Point;confirmed?:boolean;origin?:[number,number];topology?:{components:number;boundaryEdges:number;nonManifoldEdges:number}};
const dist=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
function valid(p:Point|null):p is Point{return !!p&&p.length===3&&p.every(Number.isFinite)&&Math.abs(p[0])<=20&&Math.abs(p[2])<=20&&p[1]>=-.2&&p[1]<=6;}
export class DepthSurface{
 private voxels=new Map<string,number>();
 private cells:Cell[]=[];
 private faces:Point[]=[];
 private faceKeys=new Set<string>();
 private spacing:number;
 private maxVertices:number;
 private maxFaces:number;
 private frameId=0;
 private measuredDepth=false;
 private coverage=new SurfaceCoverage();
 private edgeUse=new Map<string,number>();
 private edgeKeys(f:Point){return [0,1,2].map(k=>{const a=f[k],b=f[(k+1)%3];return Math.min(a,b)+":"+Math.max(a,b);});}
 get overlapRejected(){return this.coverage.rejected;}
 constructor(spacing=.04,maxVertices=30000,maxFaces=60000){if(!Number.isFinite(spacing)||spacing<=0||!Number.isInteger(maxVertices)||maxVertices<3||maxVertices>60000||!Number.isInteger(maxFaces)||maxFaces<1||maxFaces>120000)throw Error("Invalid surface bounds");this.spacing=spacing;this.maxVertices=maxVertices;this.maxFaces=maxFaces;}
 get size(){return this.faces.length;}
 get vertexCount(){return this.cells.length;}
 get saturated(){return this.cells.length>=this.maxVertices||this.faces.length>=this.maxFaces;}
 private confirmed(){return this.faces.filter(f=>f.every(i=>this.cells[i].n>=2)&&Math.max(dist(this.cells[f[0]].p,this.cells[f[1]].p),dist(this.cells[f[1]].p,this.cells[f[2]].p),dist(this.cells[f[2]].p,this.cells[f[0]].p))<=.55);}
 private supportedFaces(){const confirmed=this.confirmed();return !this.measuredDepth||confirmed.length>=this.faces.length*.8?confirmed:this.faces.filter(f=>Math.max(dist(this.cells[f[0]].p,this.cells[f[1]].p),dist(this.cells[f[1]].p,this.cells[f[2]].p),dist(this.cells[f[2]].p,this.cells[f[0]].p))<=.55);}
 // Raw local-floor coordinates; never recenter during an immersive scan.
 liveGeometry(){return {positions:new Float32Array(this.cells.flatMap(c=>c.p)),indices:new Uint16Array(this.confirmed().flat())};}
 addGrid(grid:(Point|null)[],width:number,height:number,depths?:number[]){
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<2||height<2||width>160||height>128||grid.length!==width*height||(depths&&depths.length!==grid.length))return;
  const frame=++this.frameId;if(depths)this.measuredDepth=true;
  // Only link immediate neighbours from the same tracked depth image.
  const ids=new Int32Array(grid.length).fill(-1);
  const cellId=(i:number)=>{if(ids[i]>=0)return ids[i];const p=grid[i];if(!valid(p))return -1;const q=p.map(v=>Math.round(v/this.spacing)),k=q.join(":");let id=this.voxels.get(k);if(id!==undefined&&dist(p,this.cells[id].p)>this.spacing)id=undefined;if(id===undefined){let best=this.spacing*.92;for(let x=-1;x<=1;x++)for(let y=-1;y<=1;y++)for(let z=-1;z<=1;z++){const i=this.voxels.get([q[0]+x,q[1]+y,q[2]+z].join(":"));if(i===undefined)continue;const dd=dist(p,this.cells[i].p);if(dd<best){best=dd;id=i;}}}
   if(id===undefined){if(this.cells.length>=this.maxVertices||this.faces.length>=this.maxFaces)return -1;id=this.cells.length;this.cells.push({p:[...p],n:1,last:frame});this.voxels.set(k,id);}else{const c=this.cells[id];if(c.last!==frame){c.last=frame;c.n=Math.min(32,c.n+1);for(let j=0;j<3;j++)c.p[j]+=(p[j]-c.p[j])/Math.max(2,c.n);}}ids[i]=id;return id;};
  const tri=(i:number,j:number,k:number)=>{const a=grid[i],b=grid[j],c=grid[k];if(!valid(a)||!valid(b)||!valid(c))return;
   const edge=Math.max(dist(a,b),dist(b,c),dist(c,a));if(edge>(depths ? .55 : .32))return;
   if(depths){const ds=[depths[i],depths[j],depths[k]];if(!ds.every(v=>Number.isFinite(v)&&v>0)||Math.max(...ds)-Math.min(...ds)>Math.max(.09,Math.min(...ds)*.12))return;}
   const ab=b.map((v,t)=>v-a[t]),ac=c.map((v,t)=>v-a[t]);const area=Math.hypot(ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]);if(area<(depths?Math.max(.000025,this.spacing*this.spacing*.12):.0005))return;
   const f:Point=[cellId(i),cellId(j),cellId(k)];if(f.some(v=>v<0)||new Set(f).size!==3)return;
   const key=[...f].sort((a,b)=>a-b).join(":");if(this.faceKeys.has(key)||this.faces.length>=this.maxFaces)return;const edges=this.edgeKeys(f);if(edges.some(e=>(this.edgeUse.get(e)??0)>=2))return;if(!this.coverage.accept(f.map(id=>this.cells[id].p) as [Point,Point,Point]))return;this.faceKeys.add(key);for(const e of edges)this.edgeUse.set(e,(this.edgeUse.get(e)??0)+1);this.faces.push(f);
  };
  for(let y=0;y<height-1;y++)for(let x=0;x<width-1;x++){const a=y*width+x,b=a+1,c=a+width,d=c+1;tri(a,c,b);tri(b,c,d);}
 }
 result(camera:Point|null):ScanResult|null{
  const finalCoverage=new SurfaceCoverage();
  // Favor repeated, stable observations over one-off fragments when resolving residual overlaps.
  const support=(f:Point)=>Math.min(...f.map(i=>this.cells[i].n));
  const kept=this.supportedFaces().sort((a,b)=>support(b)-support(a)).filter(f=>finalCoverage.accept(f.map(id=>this.cells[id].p) as [Point,Point,Point]));
  if(kept.length<20)return null;const used=[...new Set(kept.flat())];const coords=used.map(i=>this.cells[i].p);
  const pos=camera&&valid(camera)?camera:null;const extent=pos?[...coords,pos]:coords;
  let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity,maxY=2.2;for(const p of extent){minX=Math.min(minX,p[0]);maxX=Math.max(maxX,p[0]);minZ=Math.min(minZ,p[2]);maxZ=Math.max(maxZ,p[2]);maxY=Math.max(maxY,p[1]);}
  const cx=(minX+maxX)/2,cz=(minZ+maxZ)/2;
  const width=Math.max(2,Math.ceil((maxX-minX+.6)*100)/100),depth=Math.max(2,Math.ceil((maxZ-minZ+.6)*100)/100),height=Math.max(2.2,Math.ceil(maxY*100)/100);
  if(width>30||depth>30||height>6)return null;
  const local=(p:Point):Point=>[Math.round((p[0]-cx)*1000)/1000,Math.round(p[1]*1000)/1000,Math.round((p[2]-cz)*1000)/1000];
  const vertices=coords.map(local),indices=new Map(used.map((id,i)=>[id,i]));
  const faces=kept.map(f=>f.map(id=>indices.get(id)!));
  const stride=Math.max(1,Math.ceil(vertices.length/1500)),points=vertices.filter((_,i)=>i%stride===0);
  const {components,boundaryEdges,nonManifoldEdges}=meshTopology(vertices,faces);
  return {model:{width,depth,height,points},mesh:{vertices,faces},topology:{components,boundaryEdges,nonManifoldEdges},spawn:pos?local(pos):[0,1.65,0],confirmed:this.confirmed().length>=kept.length*.8,origin:[cx,cz]};
 }
}
