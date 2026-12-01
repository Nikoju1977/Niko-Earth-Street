// Compact 32-byte .splat records: position, scale, RGBA, quaternion.
export function inspectSplat(buffer:ArrayBuffer,mobile:boolean){
 const n=buffer.byteLength/32,limit=mobile?80000:250000;
 if(!Number.isInteger(n)||n<1||n>limit)throw Error("Fichier .splat invalide ou trop dense (limite "+limit+" gaussiennes)");
 const d=new DataView(buffer),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 for(let i=0;i<n;i++){
  const p=i*32;
  for(let k=0;k<3;k++){
   const v=d.getFloat32(p+4*k,true),s=d.getFloat32(p+12+4*k,true);
   if(!Number.isFinite(v)||Math.abs(v)>100000||!Number.isFinite(s)||s<=0||s>1000)throw Error("Position ou échelle .splat invalide");
   min[k]=Math.min(min[k],v);max[k]=Math.max(max[k],v);
  }
  let q=0;for(let k=0;k<4;k++)q+=(d.getUint8(p+28+k)-128)**2;
  if(q<1)throw Error("Rotation .splat invalide");
 }
 const span=Math.max(...max.map((v,k)=>v-min[k]));
 if(!Number.isFinite(span)||span<=0||span>10000)throw Error("Dimensions .splat invalides");
 return {count:n,min,max,span};
}
