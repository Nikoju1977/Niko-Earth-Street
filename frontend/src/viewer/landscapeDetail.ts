// Original shared procedural profiles. Tree silhouettes are illustrative, not botanical surveys.
export const CONIFER_PROFILE:readonly (readonly [number,number])[]=[
 [0,0],[.82,0],[1,.16],[.65,.23],[.80,.43],[.46,.51],[.58,.72],[.28,.78],[.37,1.02],[0,2.6]
];
export function canopyRadius(x:number,y:number,z:number){
 return 1+.08*Math.sin(x*9+y*4+z*6)+.06*Math.cos(z*11-x*5+y*7);
}
export function seededNoise(seed:number){
 let state=seed>>>0;
 return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
}
