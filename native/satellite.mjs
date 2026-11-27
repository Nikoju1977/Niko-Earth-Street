import {coords,regionalCandidates} from '../geo.mjs';
export function satellitePriority(job,bias,satellite){
  if(!satellite)return bias[job.step];
  const t=job.t,s=t.span||1;
  const [lat,lon]=coords(t.x+s/2,t.y+s/2);
  const regional=regionalCandidates(lat,lon).length>0;
  if(job.step==='hd'&&regional)return -.8;
  if(job.step==='detail')return -.4;
  if(job.step==='dem')return .1;
  return bias[job.step];
}
export function sourceReadout(tile,legacy){
  if(!tile?.photoWidth)return legacy;
  const label=tile.source==='EOX'?' · aperçu mondial': '';
  return legacy+' · '+tile.photoWidth+' px/tuile'+label;
}

// Hysteresis prevents flashing buildings when the altitude fluctuates near the threshold.
export function hybridVisibility(mode,alt,previous=false){
  if(mode!=='fly'||!Number.isFinite(alt))return false;
  return previous?alt>160:alt>=220;
}
