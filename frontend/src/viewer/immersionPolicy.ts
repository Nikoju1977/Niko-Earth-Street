// Pure policy shared by the runtime and regression suite. No browser/GPU required.
export function streamingPriority(ring:number,dist:number,along:number,metresPerTile:number,bias=0){
 if(ring===0)return -1e12;
 return dist-along*metresPerTile*2+bias;
}
/** Sample the complete camera path, including the desired end point.
 * Retract with a margin on obstruction, but never move past the requested distance.
 */
export function cameraClearance(desired:number,start:number,step:number,margin:number,min:number,blocked:(d:number)=>boolean){
 if(![desired,start,step,margin,min].every(Number.isFinite)||desired<=0||step<=0)return 0;
 const from=Math.min(desired,Math.max(0,start)),n=Math.max(1,Math.min(128,Math.ceil((desired-from)/step)));
 for(let i=0;i<=n;i++){
  const d=from+(desired-from)*i/n;
  if(blocked(d))return Math.min(desired,Math.max(0,min,d-margin));
 }
 return desired;
}
