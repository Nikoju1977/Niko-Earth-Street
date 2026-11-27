// Bounded predictive streaming, stable geometry identity, and incremental scene diff.
export function forecastCenter(x,z,vx,vz){
  const speed=Math.hypot(vx,vz),lead=speed>0?Math.min(3,90/speed):0;
  return {x:x+vx*lead,z:z+vz*lead};
}
export function shouldStream(now,last,center,target,failed=false){
  if(now-last<(failed?30000:8000))return false;
  return !center||Math.hypot(center.x-target.x,center.z-target.z)>=100;
}
export function footprintKey(p,h){
  const a=p.map(([x,z])=>Math.round(x*10)+','+Math.round(z*10));
  if(a.length>1&&a[0]===a.at(-1))a.pop();
  if(!a.length)return '';
  // Normalize starting vertex and winding without changing the polygon topology.
  const variants=[];
  for(const ring of [a,[...a].reverse()]){
    const min=ring.reduce((v,k)=>k<v?k:v,ring[0]);
    for(let i=0;i<ring.length;i++)if(ring[i]===min)variants.push(ring.slice(i).concat(ring.slice(0,i)).join(';'));
  }
  return Math.round(h*10)+'|'+variants.sort()[0];
}
export function scenePlan(existing,incoming,center,partial=false,limit=450){
  const old=new Map(existing.map(b=>[b.key,b])),seen=new Set(),reuse=[],create=[];
  for(const b of incoming){
    if(!b.key||seen.has(b.key)||seen.size>=limit)continue;
    seen.add(b.key);
    if(old.has(b.key))reuse.push(old.get(b.key));else create.push(b);
  }
  // Keep the edge of the previous area until it is safely out of view.
  const retained=existing.filter(b=>!seen.has(b.key)&&Math.hypot(b.p[0][0]-center.x,b.p[0][1]-center.z)<(partial?500:400))
    .sort((a,b)=>Math.hypot(a.p[0][0]-center.x,a.p[0][1]-center.z)-Math.hypot(b.p[0][0]-center.x,b.p[0][1]-center.z))
    .slice(0,Math.max(0,limit-reuse.length-create.length));
  const keep=new Set([...reuse,...retained]);
  return {reuse,create,retained,remove:existing.filter(b=>!keep.has(b))};
}
