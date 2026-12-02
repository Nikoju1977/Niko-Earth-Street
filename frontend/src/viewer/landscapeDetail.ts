// Original shared procedural profiles. Tree silhouettes are illustrative, not botanical surveys.
export const CONIFER_PROFILE:readonly (readonly [number,number])[]=[
 [0,0],[.82,0],[1,.16],[.65,.23],[.80,.43],[.46,.51],[.58,.72],[.28,.78],[.37,1.02],[.24,1.12],[.30,1.42],[.19,1.52],[.23,1.84],[.13,1.94],[.16,2.26],[0,2.6]
];
export function canopyRadius(x:number,y:number,z:number){
 return 1+.08*Math.sin(x*9+y*4+z*6)+.06*Math.cos(z*11-x*5+y*7);
}
export function seededNoise(seed:number){
 let state=seed>>>0;
 return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
}

// Metric UV coordinates keep photographic plaster from collapsing to a single texel.
export function wallUV(distance:number,height:number,plain:boolean,width=3.6,storey=3.3):[number,number]{return [distance/(plain?2:width),height/(plain?2:storey)];}

// Distant tiles retain the original low-poly crown budget. Detailed tiles use the agent profile.
export const CONIFER_PROFILE_COARSE:readonly (readonly [number,number])[]=[
 [0,0],[.82,0],[1,.16],[.65,.23],[.80,.43],[.46,.51],[.58,.72],[.28,.78],[.37,1.02],[0,2.6]
];


type RoofPoint=readonly [number,number];
// A ridge projection is safe for convex footprints only; gables need nearly orthogonal eaves.
export function inferResidentialRoof(ring:readonly RoofPoint[],seed:number):"gable"|"hip"|"flat"{
 if(ring.length<3)return "flat";
 let turn=0,orthogonal=ring.length===4;
 for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length],c=ring[(i+2)%ring.length];
  const ux=b[0]-a[0],uz=b[1]-a[1],vx=c[0]-b[0],vz=c[1]-b[1];
  const length=Math.hypot(ux,uz)*Math.hypot(vx,vz);
  if(length<.00001){orthogonal=false;continue;}
  const cross=(ux*vz-uz*vx)/length;
  if(Math.abs(cross)>.0001){const sign=Math.sign(cross);if(turn&&sign!==turn)return "flat";turn=sign;}
  if(Math.abs((ux*vx+uz*vz)/length)>.055)orthogonal=false;
 }
 if(!turn)return "flat";
 return orthogonal&&seed<.69?"gable":"hip";
}

export function inferredRoofFinish(lat:number,lon:number,seed:number):"slate"|"tile"{
 // Regional appearance only; actual covering remains unknown unless observed in imagery.
 const west=lat>=46.3&&lat<=49.9&&lon>=-5.7&&lon<=.6;
 return seed<(west?.74:.18)?"slate":"tile";
}
