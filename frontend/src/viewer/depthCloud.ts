// Real depth samples in camera-plane metres, fused into a bounded local voxel cloud.
export type Point=[number,number,number];
export function depthPoint(u:number,v:number,depth:number,projection:ArrayLike<number>,transform:ArrayLike<number>):Point|null{
 if(!Number.isFinite(u)||!Number.isFinite(v)||u<0||u>1||v<0||v>1||!Number.isFinite(depth)||depth<.25||depth>8||projection.length!==16||transform.length!==16||!projection[0]||!projection[5])return null;
 // Invert the two lateral equations of the tracked perspective projection.
 const q=projection,rx=(2*u-1+q[8])*depth-q[12],ry=(1-2*v+q[9])*depth-q[13],det=q[0]*q[5]-q[4]*q[1];
 if(!Number.isFinite(det)||Math.abs(det)<1e-8)return null;
 const x=(q[5]*rx-q[4]*ry)/det,y=(q[0]*ry-q[1]*rx)/det,z=-depth;
 const p:Point=[transform[0]*x+transform[4]*y+transform[8]*z+transform[12],transform[1]*x+transform[5]*y+transform[9]*z+transform[13],transform[2]*x+transform[6]*y+transform[10]*z+transform[14]];
 return p.every(Number.isFinite)&&p.every(q=>Math.abs(q)<=20)?p:null;
}
export class DepthCloud{
 private cells=new Map<string,{sum:Point;n:number}>();
 private spacing:number;
 private limit:number;
 constructor(spacing=.04,limit=30000){if(!Number.isFinite(spacing)||spacing<=0||!Number.isInteger(limit)||limit<1||limit>60000)throw Error('Invalid voxel configuration');this.spacing=spacing;this.limit=limit;}
 add(p:Point){if(!p.every(Number.isFinite)||p.some(x=>Math.abs(x)>20))return;const key=p.map(v=>Math.floor(v/this.spacing)).join(":");const a=this.cells.get(key);if(a){if(a.n<32){for(let i=0;i<3;i++)a.sum[i]+=p[i];a.n++;}else{const k=a.n;for(let i=0;i<3;i++)a.sum[i]=a.sum[i]*(k-1)/k+p[i];}}else if(this.cells.size<this.limit)this.cells.set(key,{sum:[...p],n:1});}
 get size(){return this.cells.size;}
 points(minObservations=2):Point[]{return [...this.cells.values()].filter(v=>v.n>=minObservations).map(v=>v.sum.map(x=>Math.round(x/v.n*1000)/1000) as Point);}
}
export function normalizeCloud(points:Point[],limit=1500){
 const p=points.filter(v=>v.every(Number.isFinite)&&v[1]>=-.2&&v[1]<=6);if(p.length<50)return null;
 const xs=p.map(v=>v[0]),zs=p.map(v=>v[2]);const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs),cx=(minX+maxX)/2,cz=(minZ+maxZ)/2;
 const width=Math.max(2,Math.ceil((maxX-minX+.3)*100)/100),depth=Math.max(2,Math.ceil((maxZ-minZ+.3)*100)/100),height=Math.max(2.2,Math.ceil(Math.max(...p.map(v=>v[1]))*100)/100);
 if(width>30||depth>30||height>6)return null;
 const step=Math.max(1,Math.ceil(p.length/limit));return {width,depth,height,points:p.filter((_,i)=>i%step===0).map(([x,y,z])=>[Math.round((x-cx)*1000)/1000,y,Math.round((z-cz)*1000)/1000])};
}

export function cloudPreview(points:Point[],camera:Point|null){
 const p=points.filter(v=>v.every(Number.isFinite)&&v[1]>=-.2&&v[1]<=6);if(p.length<50)return null;
 const pos=camera&&camera.every(Number.isFinite)&&Math.abs(camera[0])<=20&&Math.abs(camera[2])<=20&&camera[1]>=0&&camera[1]<=6?camera:null;
 const extent=pos?[...p,pos]:p;let loX=Infinity,hiX=-Infinity,loZ=Infinity,hiZ=-Infinity,hiY=2.2;
 for(const [x,y,z] of extent){loX=Math.min(loX,x);hiX=Math.max(hiX,x);loZ=Math.min(loZ,z);hiZ=Math.max(hiZ,z);hiY=Math.max(hiY,y);}
 const width=Math.max(2,Math.ceil((hiX-loX+.6)*100)/100),depth=Math.max(2,Math.ceil((hiZ-loZ+.6)*100)/100),height=Math.ceil(hiY*100)/100;
 if(width>30||depth>30||height>6)return null;
 const cx=(loX+hiX)/2,cz=(loZ+hiZ)/2;
 const local=([x,y,z]:Point):Point=>[Math.round((x-cx)*1000)/1000,y,Math.round((z-cz)*1000)/1000];
 const stride=Math.max(1,Math.ceil(p.length/1500)),model={width,depth,height,points:p.filter((_,i)=>i%stride===0).map(local)};
 return {model,densePoints:p.slice(0,60000).map(local),spawn:pos?local(pos):[0,1.65,0] as Point};
}
