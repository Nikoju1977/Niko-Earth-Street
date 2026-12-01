import * as THREE from "three";
import {skySample,type SkySettings} from "./skyModel";

// One small sky map, reused by the visible dome and PMREM environment.
// Clouds are simulated, not volumetric or photographic.
export class Atmosphere {
 readonly mesh:THREE.Mesh<THREE.SphereGeometry,THREE.ShaderMaterial>;
 private texture:THREE.CanvasTexture;
 private canvas:HTMLCanvasElement;
 private context:CanvasRenderingContext2D;
 private pmrem:THREE.PMREMGenerator;
 private reflection:THREE.WebGLRenderTarget|null=null;
 private signature="";
 private scene:THREE.Scene;
 private width:number;
 private height:number;
 constructor(renderer:THREE.WebGLRenderer,scene:THREE.Scene,mobile:boolean){
  this.scene=scene;this.width=mobile?512:1024;this.height=this.width/2;
  this.canvas=document.createElement("canvas");this.canvas.width=this.width;this.canvas.height=this.height;
  const context=this.canvas.getContext("2d");if(!context)throw Error("Sky canvas unavailable");this.context=context;
  this.texture=new THREE.CanvasTexture(this.canvas);this.texture.colorSpace=THREE.SRGBColorSpace;
  this.texture.mapping=THREE.EquirectangularReflectionMapping;
  this.texture.minFilter=THREE.LinearFilter;this.texture.magFilter=THREE.LinearFilter;
  this.texture.generateMipmaps=false;this.texture.wrapS=THREE.RepeatWrapping;
  this.pmrem=new THREE.PMREMGenerator(renderer);
  this.mesh=new THREE.Mesh(new THREE.SphereGeometry(7000,48,32),new THREE.ShaderMaterial({
   uniforms:{skyMap:{value:this.texture}},
   vertexShader:`
    varying vec3 direction;
    #include <common>
    #include <logdepthbuf_pars_vertex>
    void main(){direction=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);
    #include <logdepthbuf_vertex>
    }`,
   fragmentShader:`
    varying vec3 direction;uniform sampler2D skyMap;
    #include <common>
    #include <logdepthbuf_pars_fragment>
    void main(){
      #include <logdepthbuf_fragment>
      vec3 d=normalize(direction);
      vec2 uv=vec2(atan(d.z,d.x)*0.15915494309+0.5,asin(clamp(d.y,-1.0,1.0))*0.31830988618+0.5);
      gl_FragColor=vec4(texture2D(skyMap,uv).rgb,1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
   side:THREE.BackSide,depthWrite:false,depthTest:true,toneMapped:true
  }));
  this.mesh.renderOrder=-2;this.mesh.frustumCulled=false;scene.add(this.mesh);
 }
 update(top:string,horizon:string,ground:string,sun:string,dir:THREE.Vector3,clouds:number,day:boolean,look:string){
  const key=[top,horizon,ground,sun,dir.x.toFixed(2),dir.y.toFixed(2),dir.z.toFixed(2),clouds.toFixed(1),day,look].join("|");
  if(key===this.signature)return;
  const rgb=(hex:string)=>{const c=new THREE.Color(hex);return [c.r,c.g,c.b] as [number,number,number];};
  const settings:SkySettings={top:rgb(top),horizon:rgb(horizon),ground:rgb(ground),sun:rgb(sun),sunDirection:[dir.x,dir.y,dir.z],clouds,day};
  const img=this.context.createImageData(this.width,this.height),data=img.data;
  const srgb=(x:number)=>Math.round(255*Math.max(0,Math.min(1,x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055)));
  for(let y=0;y<this.height;y++){
   const latitude=(.5-(y+.5)/this.height)*Math.PI,cy=Math.cos(latitude),sy=Math.sin(latitude);
   for(let x=0;x<this.width;x++){
    const longitude=((x+.5)/this.width-.5)*Math.PI*2;
    const c=skySample(Math.cos(longitude)*cy,sy,Math.sin(longitude)*cy,settings),i=(y*this.width+x)*4;
    data[i]=srgb(c[0]);data[i+1]=srgb(c[1]);data[i+2]=srgb(c[2]);data[i+3]=255;
   }
  }
  this.context.putImageData(img,0,0);this.texture.needsUpdate=true;
  // PMREM is rebuilt on preset/weather changes, never on each animation frame.
  try{
   const next=this.pmrem.fromEquirectangular(this.texture);
   const old=this.reflection;this.reflection=next;this.scene.environment=next.texture;
   this.scene.environmentIntensity=look==="natural"?.35:.62;old?.dispose();
  }catch{ /* sky remains usable if reflection allocation is unavailable */ }
  this.signature=key;
 }
 dispose(){this.scene.environment=null;this.reflection?.dispose();this.pmrem.dispose();this.texture.dispose();this.mesh.geometry.dispose();this.mesh.material.dispose();this.scene.remove(this.mesh);}
}
