/** Metric façade geometry for a bounded pilot. Dimensions are designed, not surveyed. */
export const FACADE_PILOT = {dx:-51,dz:-29,radius:66,maxHouses:16,maxTriangles:27000} as const;
export type Vec = [number,number,number];
export type FacePoint = [number,number];
export type Surface = "wall"|"base"|"stone"|"reveal"|"frame"|"door"|"shutter"|"pane"|"paneTop"|"zinc"|"joint"|"hardware";
export type FacadeQuad = { vertices:[Vec,Vec,Vec,Vec]; normal:Vec; surface:Surface };
type Opening={lo:number;hi:number;bottom:number;top:number;door:boolean;shutters:boolean};
export type FacadeConfig={base:number;grade:number;top:number;windowWidth:number;windowHeight:number;shutters:boolean;seed:number;floors?:number|null};
const EPS=1e-5;

/** Keep winding and normals outward on front, back and the four reveals. */
function face(vertices:FacadeQuad["vertices"],dir:Vec,surface:Surface):FacadeQuad|null {
 const [a,b,c,d]=vertices;
 const u=b.map((n,i)=>n-a[i]),v=c.map((n,i)=>n-a[i]);
 const n:Vec=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
 const l=Math.hypot(...n);
 if(l<EPS)return null;
 const flip=n[0]*dir[0]+n[1]*dir[1]+n[2]*dir[2]<0;
 const s=flip?-1/l:1/l;
 return {vertices:flip?[a,d,c,b]:vertices,normal:[n[0]*s,n[1]*s,n[2]*s],surface};
}

export function facadeEdge(a:FacePoint,b:FacePoint,cfg:FacadeConfig,entry:boolean):FacadeQuad[]{
 const {base,grade,top,seed}=cfg;
 if(![...a,...b,...Object.values(cfg).filter(v=>typeof v==="number")].every(Number.isFinite)||top-base<=EPS)return [];
 const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
 if(len<.05)return [];
 const x=dx/len,z=dz/len,n:Vec=[z,0,-x],axis:Vec=[x,0,z],opp:Vec=[-x,0,-z];
 const p=(s:number,y:number,d:number):Vec=>[a[0]+s*x+n[0]*d,y,a[1]+s*z+n[2]*d];
 const result:FacadeQuad[]=[];
 const push=(v:FacadeQuad["vertices"],normal:Vec,m:Surface)=>{
  const q=face(v,normal,m);if(q)result.push(q);
 };
 const plane=(l:number,r:number,bot:number,t:number,d:number,m:Surface)=>{
  if(r-l<=EPS||t-bot<=EPS)return;
  push([p(l,bot,d),p(l,t,d),p(r,t,d),p(r,bot,d)],n,m);
 };
 const band=grade+.43;
 const wall=(l:number,r:number,bot:number,t:number)=>{
  if(t<=bot)return;
  plane(l,r,bot,Math.min(t,band),0,"base");
  plane(l,r,Math.max(bot,band),t,0,"wall");
  if(bot<=band-.07&&t>=band&&r-l>.15){
   plane(l,r,band-.07,band,.042,"stone");
   push([p(l,band,0),p(r,band,0),p(r,band,.042),p(l,band,.042)],[0,1,0],"stone");
  }
 };
 const recess=(o:Opening)=>{
  const {lo:l,hi:r,bottom:bot,top:t,door}=o,depth=door?-.15:-.23;
  push([p(l,bot,0),p(l,t,0),p(l,t,depth),p(l,bot,depth)],axis,"reveal");
  push([p(r,bot,0),p(r,t,0),p(r,t,depth),p(r,bot,depth)],opp,"reveal");
  push([p(l,t,0),p(r,t,0),p(r,t,depth),p(l,t,depth)],[0,-1,0],"reveal");
  push([p(l,bot,0),p(r,bot,0),p(r,bot,depth),p(l,bot,depth)],[0,1,0],"reveal");
  const f=.073,fz=depth+.055;
  plane(l,l+f,bot,t,fz,"frame");plane(r-f,r,bot,t,fz,"frame");
  plane(l+f,r-f,bot,bot+f,fz,"frame");plane(l+f,r-f,t-f,t,fz,"frame");
  if(door){
   plane(l+f,r-f,bot+f,t-f,depth,"door");
   plane(r-.22,r-.16,bot+.91,bot+1.02,fz+.025,"hardware");
   plane(r-.23,r-.10,bot+.965,bot+.995,fz+.055,"hardware");
  }else{
   const cm=(l+r)/2,cy=bot+(t-bot)*.53;
   plane(l+f,r-f,bot+f,cy,depth,"pane");
   plane(l+f,r-f,cy,t-f,depth,"paneTop");
   plane(cm-.024,cm+.024,bot+f,t-f,fz,"frame");
   plane(l+f,r-f,cy-.025,cy+.025,fz+.001,"frame");
   const u=l-.1,v=r+.1,sy=bot-.075;
   plane(u,v,sy,bot,.105,"stone");
   push([p(u,bot,0),p(v,bot,0),p(v,bot,.105),p(u,bot,.105)],[0,1,0],"stone");
   if(o.shutters){
    const sw=Math.min(.38,(r-l)*.31);
    plane(l-sw-.055,l-.045,bot+.02,t-.01,.045,"shutter");
    plane(r+.045,r+sw+.055,bot+.02,t-.01,.045,"shutter");
    for(const sy of [bot+.16,t-.17]){
     plane(l-sw-.042,l-.062,sy,sy+.028,.052,"hardware");
     plane(r+.062,r+sw+.042,sy,sy+.028,.052,"hardware");
    }
   }
  }
 };
 if(len<2.6||top-grade<2.4||grade<base-.01){wall(0,len,base,top);return result;}
 const floors=Math.max(1,Math.min(4,Math.min(cfg.floors??4,Math.round((top-grade)/2.52))));
 const floor=(top-grade)/floors;
 const bays=Math.max(1,Math.min(8,Math.round((len-.6)/(2.9+(seed-.5)*.8))));
 const pitch=(len-.6)/bays;
 for(let j=0;j<floors;j++){
  const y0=grade+j*floor, y1=y0+floor,wallBase=j===0?base:y0;
  let start=0;
  for(let i=0;i<bays;i++){
   const door=entry&&j===0&&i===Math.floor((bays-1)*(seed<.52?.3:.72));
   const width=door?Math.min(1.09,pitch*.45):Math.min(pitch*.54,Math.max(.7,cfg.windowWidth));
   const mid=.3+pitch*(i+.5);
   const lo=mid-width/2,hi=mid+width/2;
   const bottom=door?y0:y0+Math.min(.95,floor*.31);
   const top=Math.min(y1-.21,bottom+(door?2.16:cfg.windowHeight));
   if(top-bottom<.65)continue;
   wall(start,lo,wallBase,y1);wall(lo,hi,wallBase,bottom);wall(lo,hi,top,y1);
   recess({lo,hi,bottom,top,door,shutters:cfg.shutters&&pitch>=2.55&&(seed+i*.29+j*.16)%1>.24});
   start=hi;
  }
  wall(start,len,wallBase,y1);
 }
 // Shallow formed-metal gutter. Continuous along the exterior face, not a painted line.
 const gz=[.012,.045,.112,.174,.198],gy=[-.045,-.125,-.15,-.123,-.048];
 const gRight=len-.025,gLeft=.025;
 for(let i=0;i<gz.length-1;i++){
  const y=top+gy[i],y2=top+gy[i+1];
  push([p(gLeft,y,gz[i]),p(gRight,y,gz[i]),p(gRight,y2,gz[i+1]),p(gLeft,y2,gz[i+1])],
    [n[0]*(gy[i+1]-gy[i]),-(gz[i+1]-gz[i]),n[2]*(gy[i+1]-gy[i])],"zinc");
 }
 // Only faces with a street entry get a downspout. Small dog-leg under the eaves,
 // then a vertical 76-mm pipe kept clear of the bays at the end of the face.
 if(entry){
  const px=seed>.6?len-.23:.23,r=.038;
  const levels=[[grade+.18,.115],[grade+.29,.083],[top-.47,.083],[top-.29,.162],[top-.13,.162]];
  for(let j=0;j<levels.length-1;j++){
   const [y,d]=levels[j],[yy,dd]=levels[j+1];
   if(yy<=y)continue;
   for(let i=0;i<6;i++){
    const a=2*Math.PI*i/6,b=2*Math.PI*(i+1)/6,m=(a+b)/2;
    const ring=(y:number,d:number,t:number)=>p(px+r*Math.cos(t),y,d+r*Math.sin(t));
    push([ring(y,d,a),ring(yy,dd,a),ring(yy,dd,b),ring(y,d,b)],
     [x*Math.cos(m)+n[0]*Math.sin(m),0,z*Math.cos(m)+n[2]*Math.sin(m)],"zinc");
   }
  }
  for(const yy of [grade+.68,grade+(top-grade)*.51]){
   plane(px-.075,px+.075,yy,yy+.038,.123,"joint");
  }
 }
 return result;
}
