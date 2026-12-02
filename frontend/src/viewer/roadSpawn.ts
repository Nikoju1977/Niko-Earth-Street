export type CarStart = {x:number; z:number; yaw:number};
type Blocked = (x:number,z:number,yaw:number)=>boolean;

export function hasCarExit({x,z,yaw}:CarStart,blocked:Blocked):boolean {
  if(![x,z,yaw].every(Number.isFinite))return false;
  const dx=-Math.sin(yaw),dz=-Math.cos(yaw);
  // Check room to pull away, not just a stationary footprint.
  return [0,1.5,3,5].every(d=>!blocked(x+dx*d,z+dz*d,yaw));
}

/** Find a nearby, loaded ground-level road and start parallel to it. */
export function findCarRoadStart(segments:readonly Float32Array[],x:number,z:number,yaw:number,maxDistance:number,blocked:Blocked):CarStart|null{
  if(![x,z,yaw,maxDistance].every(Number.isFinite)||maxDistance<0)return null;
  const options:Array<CarStart&{score:number}>=[];
  for(const s of segments)for(let i=0;i+6<s.length;i+=7){
    const ax=s[i],az=s[i+1],dx=s[i+2]-ax,dz=s[i+3]-az;
    const lengthSq=dx*dx+dz*dz;
    if(!(s[i+5]&1)||!(s[i+4]>=2.5)||!Number.isFinite(lengthSq)||lengthSq<1)continue;
    const length=Math.sqrt(lengthSq), t=((x-ax)*dx+(z-az)*dz)/lengthSq;
    const angle=Math.atan2(-dx,-dz);
    for(const delta of [0,5,-5,12,-12]){
      const f=Math.max(0,Math.min(1,t+delta/length));
      const px=ax+dx*f,pz=az+dz*f,d=Math.hypot(px-x,pz-z);
      if(!Number.isFinite(d)||d>maxDistance)continue;
      for(const heading of [angle,angle+Math.PI]){
        // Prefer the closest segment and, at comparable distance, the direction initially faced.
        const score=d+2*(1-Math.cos(heading-yaw));
        options.push({x:px,z:pz,yaw:heading,score});
      }
    }
  }
  options.sort((a,b)=>a.score-b.score);
  const tested=new Set<string>();
  for(const p of options){
    const key=[p.x.toFixed(2),p.z.toFixed(2),Math.sin(p.yaw).toFixed(2),Math.cos(p.yaw).toFixed(2)].join(",");
    if(tested.has(key))continue;
    if(tested.size>=48)break;
    tested.add(key);
    if(hasCarExit(p,blocked))return {x:p.x,z:p.z,yaw:p.yaw};
  }
  return null;
}
