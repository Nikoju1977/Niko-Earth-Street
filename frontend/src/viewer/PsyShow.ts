import * as THREE from "three";
import {normalizePreset,normalizeSpectrum,quietSpectrum,unit,type PsyPreset,type Spectrum} from "./psyAudio";
const COLORS:Record<PsyPreset,[string,string,string,number]>={"goa-sunrise":["#ff9b35","#ef569b","#5845ca",8],"psy-forest":["#16b985","#9eca38","#1f546e",7],"fullon-neon":["#2ed2ed","#da46ce","#6bda8d",10],"dark-psy":["#803ce2","#ce315a","#28489c",12],"cosmic-mandala":["#b36de8","#e9ab64","#31b9d1",14]};
export class PsyShow{
 readonly root=new THREE.Group();
 readonly material:THREE.ShaderMaterial;
 private panels:THREE.Mesh[]=[];
 private beams:THREE.Mesh<THREE.ConeGeometry,THREE.MeshBasicMaterial>[]=[];
 private target=new THREE.Vector3();private direction=new THREE.Vector3();private up=new THREE.Vector3(0,1,0);
 private colors=[new THREE.Color(),new THREE.Color(),new THREE.Color()];
 private state=quietSpectrum();private t=0;private preset:PsyPreset="cosmic-mandala";private intensity=.65;
 private motionPreference=typeof matchMedia!=="undefined"?matchMedia("(prefers-reduced-motion: reduce)"):null;
 constructor(){
 this.material=new THREE.ShaderMaterial({toneMapped:false,side:THREE.DoubleSide,uniforms:{time:{value:0},bass:{value:0},mids:{value:0},highs:{value:0},power:{value:.65},symmetry:{value:14},c1:{value:new THREE.Color()},c2:{value:new THREE.Color()},c3:{value:new THREE.Color()}},vertexShader:"varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",fragmentShader:`precision mediump float; varying vec2 vUv; uniform float time,bass,mids,highs,power,symmetry;uniform vec3 c1,c2,c3;
 void main(){vec2 p=(vUv-.5)*2.;float a=atan(p.y,p.x),r=length(p);float sector=6.2831853/symmetry;float f=abs(mod(a+time*.10+sector*.5,sector)-sector*.5);vec2 z=vec2(cos(f),sin(f))*r;float trap=1.;float acc=0.;for(int i=0;i<5;i++){z=abs(z)/(max(dot(z,z),.17))-.86;z=clamp(z,-4.,4.);float d=abs(length(z)-(.85+.07*sin(time*.45+float(i))));trap=min(trap,d);acc+=exp(-4.*d);}float rings=.5+.5*cos(r*22.-time*1.1+3.*sin(f*symmetry));float petals=pow(max(0.,cos(a*symmetry+time*.24)),3.);float glow=exp(-9.*trap)*.6+acc*.085;vec3 color=mix(c1,c2,clamp(rings*.55+petals*.35,0.,1.));color=mix(color,c3,smoothstep(.35,1.2,r));float edge=1.-smoothstep(.85,1.42,r);gl_FragColor=vec4(clamp(color*(.12+power*(.35*glow+.25*rings+.15*petals+.10*bass+.06*mids+.04*highs))*edge,0.,.85),1.);}`});
 for(const x of [-25,25]){const mesh=new THREE.Mesh(new THREE.PlaneGeometry(13,13),this.material);mesh.position.set(x,12,-33);this.root.add(mesh);this.panels.push(mesh);}
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(26,26),this.material);floor.rotation.x=-Math.PI/2;floor.position.set(0,.025,-9);this.root.add(floor);this.panels.push(floor);
 for(let i=0;i<6;i++){const m=new THREE.Mesh(new THREE.ConeGeometry(1,1,16,1,true),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.035,side:THREE.DoubleSide,depthWrite:false,blending:THREE.AdditiveBlending}));this.root.add(m);this.beams.push(m);}
 this.setPreset(this.preset);
 }
 setPreset(p:unknown){this.preset=normalizePreset(p);const [a,b,c,n]=COLORS[this.preset];this.colors[0].set(a);this.colors[1].set(b);this.colors[2].set(c);const u=this.material.uniforms;u.c1.value.copy(this.colors[0]);u.c2.value.copy(this.colors[1]);u.c3.value.copy(this.colors[2]);u.symmetry.value=n;}
 setIntensity(x:number){this.intensity=unit(x);}
 update(dt:number,s:Spectrum,lights:THREE.SpotLight[]){
  const d=Math.min(.05,Math.max(0,Number.isFinite(dt)?dt:0)),next=normalizeSpectrum(s),k=1-Math.exp(-d*2.5);
  for(const key of ["bass","mids","highs","energy"] as const)this.state[key]+=(next[key]-this.state[key])*k;
  const reduced=!!this.motionPreference?.matches;if(!reduced)this.t+=d*(.45+.45*this.state.mids);const u=this.material.uniforms;u.time.value=this.t;u.bass.value=reduced?0:this.state.bass;u.mids.value=reduced?0:this.state.mids;u.highs.value=reduced?0:this.state.highs;u.power.value=this.intensity;
  for(let i=0;i<lights.length;i++){const l=lights[i],b=this.beams[i];if(!b)continue;const phase=this.t*(.45+i*.07)+i*.9;l.color.copy(this.colors[i%3]);l.intensity=12+this.intensity*(18+(reduced?0:22*this.state.bass));l.target.position.set(Math.sin(phase)*26,1,7+Math.cos(phase*.8)*16);this.target.copy(l.target.position);this.direction.subVectors(l.position,this.target);const len=this.direction.length();b.position.copy(l.position).add(this.target).multiplyScalar(.5);b.quaternion.setFromUnitVectors(this.up,this.direction.normalize());b.scale.set(2.4,len,2.4);b.material.color.copy(l.color);b.material.opacity=this.intensity*(.025+.025*this.state.energy);b.visible=this.intensity>0&&!reduced;}
 }
 dispose(){for(const p of this.panels)p.geometry.dispose();for(const b of this.beams){b.geometry.dispose();b.material.dispose();}this.material.dispose();this.root.clear();}
}
