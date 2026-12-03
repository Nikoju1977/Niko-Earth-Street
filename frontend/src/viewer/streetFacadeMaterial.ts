import * as THREE from "three";

/** Pilot-only opaque material. No texture download or material split per house. */
export function createStreetFacadeMaterial(){
 const m = new THREE.MeshStandardMaterial({vertexColors:true,roughness:.88,envMapIntensity:.22});
 m.customProgramCacheKey=()=>"niko-street-facades-2026-12-03-v1";
 m.onBeforeCompile=(shader)=>{
  shader.vertexShader=shader.vertexShader
   .replace("#include <common>","#include <common>\nvarying vec2 vNikoFacadeUV;")
   .replace("#include <begin_vertex>","#include <begin_vertex>\nvNikoFacadeUV=uv;");
  shader.fragmentShader=shader.fragmentShader
   .replace("#include <common>",`#include <common>
varying vec2 vNikoFacadeUV;
float nikoStoneRand(vec2 p) {
 return fract(sin(dot(mod(p, 127.0), vec2(37.19, 53.67))) * 641.11);
}`)
   .replace("#include <color_fragment>",`#include <color_fragment>
// The worker encodes stone or lime render in otherwise unused façade UVs.
vec2 facadeP=vNikoFacadeUV;
float isStone=step(3072.0,facadeP.x);
float isPlaster=step(1024.0,facadeP.x)*(1.0-isStone);
vec2 pStone=vec2((facadeP.x-4096.0)/.46,facadeP.y/.205);
float course=floor(pStone.y);
pStone.x+=.5*mod(course,2.0)+.17*nikoStoneRand(vec2(course,4.0));
vec2 cell=floor(pStone);
vec2 joint=abs(fract(pStone)-.5);
vec2 px=max(fwidth(pStone),vec2(.004));
vec2 mask=smoothstep(vec2(.465)-px,vec2(.465)+px,joint);
float fade=1.0-smoothstep(.15,.55,max(px.x,px.y));
float mortar=max(mask.x,mask.y)*fade;
float variation=(nikoStoneRand(cell)-.5)*.24*fade;
float grain=nikoStoneRand(floor(vec2(facadeP.x-2048.0,facadeP.y)*9.0))-.5;
float limeFade=1.0-smoothstep(.045,.15,max(fwidth(facadeP.x),fwidth(facadeP.y)));
diffuseColor.rgb*=1.0+isStone*(variation-.24*mortar)+isPlaster*grain*.10*limeFade;
`);
 };
 return m;
}
