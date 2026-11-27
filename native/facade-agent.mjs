// Autonomous local material selection. Deterministic estimates, not photo or ML inference.
const palettes={brick:[.65,.43,.33],stone:[.72,.69,.62],plaster:[.79,.77,.71],concrete:[.63,.65,.65],wood:[.53,.40,.29],metal:[.59,.64,.67],glass:[.44,.55,.61]};
export function facadePlan(tags={},height=7,lat=0,lon=0,key=''){
 const material=String(tags['building:material']||tags.material||'').toLowerCase();
 const type=String(tags.building||'').toLowerCase();
 let seed=2166136261;for(const c of String(key))seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0;
 const known=Object.hasOwn(palettes,material);
 const choice=known?material:['industrial','warehouse','hangar'].includes(type)?'metal':height>=30?'concrete':type==='church'?'stone':(lat>43&&lat<53&&lon>-6&&lon<9?['stone','plaster','brick'][seed%3]:['plaster','concrete','brick'][seed%3]);
 const delta=((seed%21)-10)/200,base=palettes[choice].map(v=>Math.max(.15,Math.min(.95,v+delta)));
 const color=String(tags['building:colour']||'');if(/^#[0-9a-f]{6}$/i.test(color))for(let i=0;i<3;i++)base[i]=parseInt(color.slice(1+i*2,3+i*2),16)/255;
 return {material:choice,tint:base,style:choice==='brick'?1:choice==='stone'?2:choice==='metal'?3:choice==='wood'?4:0,windows:!['garage','shed','roof','warehouse','hangar'].includes(type),provenance:known?'OSM material':'procedural estimate'};
}
export function facadeBudget(distance,eco=false){return Number.isFinite(distance)&&distance>=0&&distance<(eco?45:110);}
