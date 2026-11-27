// Runtime helpers: bounded, deduplicated work and honest source readiness.
export function uniqueJobs(jobs,valid,inFlight){const seen=new Map(),out=[];for(const j of jobs){if(!valid(j.t)||inFlight.get(j.t)?.has(j.step))continue;let steps=seen.get(j.t);if(!steps){steps=new Set();seen.set(j.t,steps);}if(steps.has(j.step))continue;steps.add(j.step);out.push(j);}return out;}
export function groundStatus(tile){if(!tile||tile.source==='none')return 'image non chargée';return tile.hd19?tile.source+' zoom 19':tile.source;}
export function resumeTiming(now){return {last:now,hud:now,frames:0,ema:16.7};}
export function qualityLabel(mode,reduced){return mode==='eco'?'éco':mode==='hd'?'HD forcée':reduced?'auto réduite':'auto';}
export function validPositionParams(params,fallback=[48.8566,2.3522]){const a=params.get('lat'),b=params.get('lon');if(a===null||b===null||!a.trim()||!b.trim())return fallback.slice();const x=Number(a),y=Number(b);return Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x)<=85.05112878&&Math.abs(y)<=180?[x,y]:fallback.slice();}
