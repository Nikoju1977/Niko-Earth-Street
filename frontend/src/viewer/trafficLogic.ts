// Local synthetic traffic on streamed OSM-derived road geometry, no live traffic data.
export type Edge={id:string;from:string;to:string;ax:number;az:number;bx:number;bz:number;length:number;width:number;flags:number;limit:number};
export type Graph={edges:Map<string,Edge>;out:Map<string,Edge[]>};
export type Agent={edge:string;t:number;speed:number;kind:"car"|"ped";x:number;z:number;yaw:number;seed:number};
const node=(x:number,z:number)=>Math.round(x*2)+":"+Math.round(z*2);
const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
export function makeGraph(segments:Float32Array[]):Graph{
 const edges=new Map<string,Edge>(),out=new Map<string,Edge[]>();
 for(const arr of segments)for(let i=0;i+6<arr.length;i+=7){
  const [ax,az,bx,bz,width,flags,limit]=arr.subarray(i,i+7),length=Math.hypot(bx-ax,bz-az);
  if(!Number.isFinite(ax+az+bx+bz+width+flags+limit)||length<1||width<=0||limit<=0)continue;
  for(const reversed of [false,true]){
   const x=reversed?bx:ax,z=reversed?bz:az,u=reversed?ax:bx,v=reversed?az:bz,from=node(x,z),to=node(u,v),id=from+">"+to;
   if(from===to||edges.has(id))continue;
   const e={id,from,to,ax:x,az:z,bx:u,bz:v,length,width,flags,limit};
   edges.set(id,e);const list=out.get(from)??[];list.push(e);out.set(from,list);
  }
 }
 return {edges,out};
}
export function fits(e:Edge,kind:Agent["kind"]){return (e.flags&(kind==="car"?1:2))!==0;}
export function pose(e:Edge,t:number,kind:Agent["kind"]){
 const dx=(e.bx-e.ax)/e.length,dz=(e.bz-e.az)/e.length,u=clamp(t,0,e.length);
 // Right-hand lane approximation; pedestrian paths use the center, roadside offsets otherwise.
 const offset=kind==="car"?Math.min(1.65,e.width*.25):e.flags&1?e.width*.5+.65:0;
 return {x:e.ax+dx*u-dz*offset,z:e.az+dz*u+dx*offset,yaw:Math.atan2(-dx,-dz)};
}
export function nextEdge(g:Graph,e:Edge,kind:Agent["kind"],seed:number){
 const ax=(e.bx-e.ax)/e.length,az=(e.bz-e.az)/e.length;
 const choices=(g.out.get(e.to)??[]).filter(n=>n.to!==e.from&&fits(n,kind)).map(n=>({n,score:ax*(n.bx-n.ax)/n.length+az*(n.bz-n.az)/n.length}));
 choices.sort((a,b)=>b.score-a.score||a.n.id.localeCompare(b.n.id));
 const pick=Number.isFinite(seed)?Math.trunc(Math.abs(seed)):0;
 return choices.length?choices[pick%Math.min(choices.length,2)].n:null;
}
export function stepAgent(g:Graph,a:Agent,dt:number,limit:number,canMove:(x:number,z:number,yaw:number)=>boolean):Agent{
 const e=g.edges.get(a.edge);if(!e)return {...a,speed:0};
 if(![a.x,a.z,a.t,a.speed,a.yaw].every(Number.isFinite))return {...a,speed:0};
 // A zero timestep leaves a valid actor exactly as it was.
 if(dt===0)return {...a};
 if(!Number.isFinite(dt)||dt<0||!Number.isFinite(limit))return {...a,speed:0};
 // A zero dynamic movement cap freezes the actor without sliding it toward the lane center.
 if(limit<=0)return {...a,speed:0};
 const h=clamp(dt,0,.1),next=nextEdge(g,e,a.kind,a.seed);
 const top=Math.max(0,a.kind==="car"?Math.min(e.limit,limit):Math.min(1.45,limit));
 const remain=e.length-a.t;
 // Decelerate for turns, dead ends, and obstacles. Never jump across a disconnected edge.
 const target=Math.min(top,next?Math.max(a.kind==="car"?3:1.0,Math.sqrt(Math.max(0,remain)*4)):Math.sqrt(Math.max(0,remain)*3));
 // Dynamic obstacle limits remain hard safety caps.
 const speed=clamp(a.speed+clamp(target-a.speed,-h*5,h*(a.kind==="car"?2.5:2)),0,top);
 let t=a.t+speed*h,edge=e;
 if(t>e.length){if(!next){t=e.length;}else{t=Math.min(next.length,t-e.length);edge=next;}}
 const p=pose(edge,t,a.kind);
 // Adjacent segments can have a lane offset discontinuity at a corner; smooth it locally.
 const maxStep=Math.max(.15,speed*h+ .2),dx=p.x-a.x,dz=p.z-a.z,dist=Math.hypot(dx,dz);
 const x=dist>maxStep?a.x+dx*maxStep/dist:p.x,z=dist>maxStep?a.z+dz*maxStep/dist:p.z;
 if(!canMove(x,z,p.yaw))return {...a,speed:0};
 // If a sharp corner needs more time, finish approaching the lane before advancing the path.
 if(dist>maxStep+.08)return {...a,x,z,yaw:p.yaw,speed};
 return {...a,edge:edge.id,t,x,z,yaw:p.yaw,speed:!next&&t>=e.length-.02?0:speed};
}
export function trafficBudget(mobile:boolean,quality:number){return mobile?{cars:quality>=3?3:6,peds:quality>=3?3:6}:{cars:quality>=3?6:14,peds:quality>=3?5:12};}
