import * as THREE from "three";
// Original parametric bodywork, metre-scale. No changes to collision or wheelbase.
export const BODY_RING=16;
export const ARCH_RADIUS=.385;
export const AXLE_Z=[-1.37,1.37] as const;
export type BodyRow=readonly number[];
// Monotonic cubic interpolation avoids overshoot at narrow bonnet and roof sections.
function slope(a:number,b:number){return a*b<=0?0:2*a*b/(a+b);}
export function sampleBody(rows:readonly BodyRow[],arches:boolean){
 const result:number[][]=[];
 for(let i=0;i<rows.length-1;i++){
  const a=rows[i],b=rows[i+1],h=b[0]-a[0],n=Math.max(1,Math.ceil(h/.065));
  for(let j=0;j<n;j++){
   const t=j/n,t2=t*t,t3=t2*t;
   const row=a.map((v,k)=>{
    if(k===0)return v+h*t;
    const d=(b[k]-v)/h;
    const m0=i?slope((v-rows[i-1][k])/(a[0]-rows[i-1][0]),d):d;
    const m1=i+2<rows.length?slope(d,(rows[i+2][k]-b[k])/(rows[i+2][0]-b[0])):d;
    return THREE.MathUtils.clamp((2*t3-3*t2+1)*v+(t3-2*t2+t)*h*m0+(-2*t3+3*t2)*b[k]+(t3-t2)*h*m1,Math.min(v,b[k]),Math.max(v,b[k]));
   });
   result.push(row);
  }
 }
 result.push([...rows[rows.length-1]]);
 if(arches)for(const row of result){
  const dz=Math.min(...AXLE_Z.map(z=>Math.abs(row[0]-z)));
  if(dz<ARCH_RADIUS){
   row[2]=Math.max(row[2],.34+Math.sqrt(ARCH_RADIUS**2-dz**2));
   row[3]=Math.max(row[3],row[2]+.025);
   row[4]=Math.max(row[4],row[3]+.025);
  }
 }
 return result;
}
export function bodySection(row:BodyRow){
 const [z,w,b,s,t]=row,shoulder=Math.max(b+.008,s),top=Math.max(shoulder+.008,t),h=shoulder-b, crown=top-shoulder;
 // Rounded rocker, fender, shoulder, bonnet crown; mirrored exactly.
 const left=[[-.88*w,b],[-.965*w,b+h*.12],[-w,b+h*.40],[-.997*w,b+h*.69],[-.975*w,shoulder],[-.90*w,shoulder+crown*.45],[-.72*w,top-crown*.10],[-.35*w,top]];
 return [...left,...left.slice().reverse().map(([x,y])=>[-x,y])].map(([x,y])=>[x,y,z]);
}
export function makeBodySurface(rows:readonly BodyRow[],arches=false){
 if(rows.length<2)throw Error("Body needs at least two sections");
 const sampled=sampleBody(rows,arches),positions:number[]=[],indices:number[]=[];
 for(const row of sampled)for(const p of bodySection(row))positions.push(...p);
 for(let j=0;j<sampled.length-1;j++)for(let k=0;k<BODY_RING;k++){
  const a=j*BODY_RING+k,b=j*BODY_RING+(k+1)%BODY_RING,c=a+BODY_RING,d=b+BODY_RING;
  indices.push(a,c,b,b,c,d);
 }
 // Independent end-cap vertices avoid blending bonnet normals into the vertical end faces.
 for(const end of [0,sampled.length-1]){
  const offset=positions.length/3,ring=bodySection(sampled[end]);
  for(const p of ring)positions.push(...p);
  const center=positions.length/3;positions.push(0,(sampled[end][2]+Math.max(sampled[end][3]+.008,sampled[end][4]))/2,sampled[end][0]);
  for(let k=0;k<BODY_RING;k++){const a=offset+k,b=offset+(k+1)%BODY_RING;indices.push(center,...(end===0?[a,b]:[b,a]));}
 }
 const geometry=new THREE.BufferGeometry();geometry.setAttribute("position",new THREE.Float32BufferAttribute(positions,3));geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();return geometry;
}
