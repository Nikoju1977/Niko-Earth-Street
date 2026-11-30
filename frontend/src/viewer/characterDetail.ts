// Original lightweight procedural geometry. UV seam duplicated for texture continuity.
export function jacketSurface(){
 const rings=[[0,.152,.108],[.025,.172,.12],[.12,.177,.118],[.23,.196,.126],[.32,.219,.126],[.38,.19,.107],[.43,.087,.067]];
 const positions:number[]=[],uvs:number[]=[],indices:number[]=[],n=32,stride=n+1;
 for(const [y,w,z] of rings)for(let i=0;i<=n;i++){const a=i===n?0:i*2*Math.PI/n;positions.push(w*Math.cos(a),y,z*Math.sin(a));uvs.push(i/n,y/.43);}
 // CCW from exterior: tangent along Y crossed with angular tangent points outward.
 for(let j=0;j<rings.length-1;j++)for(let i=0;i<n;i++){const a=j*stride+i,b=a+1;indices.push(a,a+stride,b,b,a+stride,b+stride);}
 // Separate cap vertices preserve side normals and planar UVs.
 for(const j of [0,rings.length-1]){const [y,w,z]=rings[j],center=positions.length/3;positions.push(0,y,0);uvs.push(.5,.5);
  for(let i=0;i<=n;i++){const a=i===n?0:i*2*Math.PI/n;positions.push(w*Math.cos(a),y,z*Math.sin(a));uvs.push(.5+.5*Math.cos(a),.5+.5*Math.sin(a));}
  for(let i=0;i<n;i++){const a=center+1+i;indices.push(center,...(j===0?[a,a+1]:[a+1,a]));}}
 return {positions,uvs,indices};
}
export function blinkAmount(seconds:number){if(!Number.isFinite(seconds))return 0;const t=((seconds%3.695991)%3.695991+3.695991)%3.695991;if(t<2.76||t>=2.98)return 0;if(t<2.82){const x=(t-2.76)/.06;return x*x*(3-2*x);}if(t<2.85)return 1;const x=(2.98-t)/.13;return x*x*(3-2*x);}
