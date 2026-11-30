// Measured depth only. Never fill a missing pixel or join separate depth layers.
export const usableDepth=(v:number)=>Number.isFinite(v)&&v>=.25&&v<=8;
export function depthGridSize(light:boolean,w?:number,h?:number,budget=1,ultra=false){
 const scale=Math.max(.5,Math.min(1,Number.isFinite(budget)?budget:1));const cap=(light?[80,60]:ultra?[160,120]:[128,96]).map(v=>Math.max(2,Math.floor(v*scale)));
 const bound=(n:number|undefined,max:number)=>Number.isFinite(n)&&n!>=2?Math.max(2,Math.min(max,Math.floor(n!))):max;
 return {columns:bound(w,cap[0]),rows:bound(h,cap[1])};
}
export function cleanDepthGrid(raw:number[],columns:number,rows:number){
 if(!Number.isInteger(columns)||!Number.isInteger(rows)||columns<2||rows<2||columns>160||rows>120||raw.length!==columns*rows)throw Error("Invalid depth grid");
 const out=raw.map(v=>usableDepth(v)?v:NaN);
 let valid=0,rejected=0;
 for(let y=0;y<rows;y++)for(let x=0;x<columns;x++){const at=y*columns+x,v=raw[at];if(!usableDepth(v))continue;
 const neighbours:number[]=[];for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){if((!dx&&!dy)||x+dx<0||x+dx>=columns||y+dy<0||y+dy>=rows)continue;const n=raw[(y+dy)*columns+x+dx];if(usableDepth(n))neighbours.push(n);}
 const tolerance=Math.max(.035,v*.025),same=neighbours.filter(n=>Math.abs(n-v)<=tolerance);
 // Only reject an isolated spike surrounded by one consistent different surface.
 if(!same.length&&neighbours.length>=5){const sorted=neighbours.sort((a,b)=>a-b);const median=sorted[Math.floor(sorted.length/2)];const cluster=sorted.filter(n=>Math.abs(n-median)<=Math.max(.035,median*.025));if(cluster.length>=5&&Math.abs(v-median)>Math.max(.12,median*.08)){out[at]=NaN;rejected++;continue;}}
 // Conservative median within the same depth layer; preserve true discontinuities.
 if(same.length>=4){const values=[v,...same].sort((a,b)=>a-b);out[at]=.5*v+.5*values[Math.floor(values.length/2)];}
 valid++;
 }
 return {values:out,valid,rejected,coverage:valid/raw.length};
}
export function motionRate(a:ArrayLike<number>,b:ArrayLike<number>,seconds:number){
 if(a.length!==16||b.length!==16||!Number.isFinite(seconds)||seconds<=0)return null;
 const speed=Math.hypot(b[12]-a[12],b[13]-a[13],b[14]-a[14])/seconds;
 const angle=(k:number)=>Math.acos(Math.max(-1,Math.min(1,a[k]*b[k]+a[k+1]*b[k+1]+a[k+2]*b[k+2])));
 const degrees=Math.max(angle(0),angle(8))*180/Math.PI/seconds;
 return Number.isFinite(speed)&&Number.isFinite(degrees)?{speed,degrees}:null;
}
export function photoScore(light:number,sharpness:number){if(!Number.isFinite(light)||!Number.isFinite(sharpness)||light<25||light>235)return -1;return Math.log1p(Math.max(0,sharpness))*(1-Math.abs(light-128)/200);}

// A bad depth pixel must not terminate a complete scan. Only normalized view pixels are queried.
export function readDepthGrid(columns:number,rows:number,read:(u:number,v:number)=>number){
 if(!Number.isInteger(columns)||!Number.isInteger(rows)||columns<2||rows<2||columns>160||rows>120)throw Error("Invalid depth grid");
 const raw=new Array<number>(columns*rows);let errors=0;
 for(let y=0;y<rows;y++)for(let x=0;x<columns;x++){
  try{const depth=read((x+.5)/columns,(y+.5)/rows);raw[y*columns+x]=usableDepth(depth)?depth:NaN;}
  catch{raw[y*columns+x]=NaN;errors++;}
 }
 return {raw,errors};
}
export function trackedPose(projection:ArrayLike<number>,transform:ArrayLike<number>){
 if(projection.length!==16||transform.length!==16)return false;
 const p=Array.from(projection),m=Array.from(transform);
 if(!p.every(Number.isFinite)||!m.every(Number.isFinite))return false;
 if(Math.abs(p[0]*p[5]-p[4]*p[1])<=1e-8)return false;
 // Rigid camera poses are affine: the bottom row is [0,0,0,1]. Translation lives in the last column, not here.
 if(Math.abs(m[3])>=.01||Math.abs(m[7])>=.01||Math.abs(m[11])>=.01||Math.abs(m[15]-1)>=.01)return false;
 const basis=[[0,1,2],[4,5,6],[8,9,10]].map(([i,j,k])=>[m[i],m[j],m[k]]);
 const len=(v:number[])=>Math.hypot(v[0],v[1],v[2]);
 if(!basis.every(v=>Math.abs(len(v)-1)<.05))return false;
 const dot=(a:number[],b:number[])=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const orthogonal=(a:number[],b:number[])=>Math.abs(dot(a,b)/(len(a)*len(b)))<.05;
 if(!orthogonal(basis[0],basis[1])||!orthogonal(basis[0],basis[2])||!orthogonal(basis[1],basis[2]))return false;
 // A right-handed basis has positive determinant; reject reflected (det<0) bases.
 const cross=[basis[1][1]*basis[2][2]-basis[1][2]*basis[2][1],basis[1][2]*basis[2][0]-basis[1][0]*basis[2][2],basis[1][0]*basis[2][1]-basis[1][1]*basis[2][0]];
 return dot(basis[0],cross)>0;
}
