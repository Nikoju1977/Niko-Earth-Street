// Acquisition supervisor: only a complete audit can end a photographic scan.
// Stable geometry is a heuristic, not evidence that unseen surfaces have been measured.
export type AutoInput={elapsed:number;faces:number;frames:number;views:number;coverage:number;stableFor:number;fixed:boolean;saturated:boolean;sinceAudit:number;lastValidAge:number;human:boolean;orbitDegrees:number};
export function acquisitionAction(a:AutoInput):"capture"|"lock"|"verify"{
 if(!Object.values(a).every(v=>typeof v==="boolean"||Number.isFinite(v))||a.lastValidAge>2500||a.faces<100||a.frames<6||a.views<2)return "capture";
 if(a.fixed)return a.coverage===1&&a.sinceAudit>=2500?"verify":"capture";
 if(a.human&&a.orbitDegrees<280)return "capture";
 return a.elapsed>=20000&&(a.saturated||a.stableFor>=8000)&&a.coverage>=.95?"lock":"capture";
}
export function geometryStable(previous:number,next:number){return previous>0&&next>=previous&&next-previous<=Math.max(8,previous*.015);}
export function orbitCoverage(angles:number[]){const bins=new Set(angles.filter(Number.isFinite).map(a=>Math.floor(((a%360)+360)%360/20)));return bins.size*20;}
