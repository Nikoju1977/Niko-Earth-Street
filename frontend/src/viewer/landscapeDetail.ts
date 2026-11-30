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
