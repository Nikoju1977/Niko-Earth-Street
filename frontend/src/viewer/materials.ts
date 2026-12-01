import {HOUSE_STYLES} from "./houseStyle";
// Procedural textures + shared materials (no external assets: everything is drawn on canvases).
import * as THREE from "three";
import type { RoadMat } from "./buildTypes";
import {seededNoise} from "./landscapeDetail";

function canvas(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  return c;
}

function noise(g: CanvasRenderingContext2D, w: number, h: number, amount: number, count: number) {
  const random=seededNoise(w*73856093^h*19349663^count);
  for (let i = 0; i < count; i++) {
    const v = random() < 0.5 ? 0 : 255;
    g.fillStyle = `rgba(${v},${v},${v},${random() * amount})`;
    g.fillRect(random() * w, random() * h, 1 + random() * 2, 1 + random() * 2);
  }
}

function tex(c: HTMLCanvasElement, aniso: number, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = Math.min(aniso,window.matchMedia("(pointer: coarse)").matches?4:8);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export interface Materials {
  walls: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  roofs: THREE.MeshStandardMaterial;
  ground: THREE.MeshStandardMaterial;
  roads: Record<RoadMat, THREE.MeshStandardMaterial>;
  trunk: THREE.MeshStandardMaterial;
  leaves: THREE.MeshStandardMaterial;
  dispose: () => void;
}

export function createMaterials(aniso: number): Materials {
  // Facade: one cell = 3.6m x 3.3m with a framed window; tinted per building by vertex colour.
  const facade = canvas(512, 512, (g) => {
    g.scale(2, 2);
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, 256, 256);
    noise(g, 256, 256, 0.05, 2500);
    g.fillStyle = "#e9e3d9";
    g.fillRect(0, 248, 256, 8); // floor band
    g.fillStyle = "#f7f3ec";
    g.fillRect(66, 52, 124, 150); // frame
    const glass = g.createLinearGradient(0, 60, 0, 196);
    glass.addColorStop(0, "#5b6c7d");
    glass.addColorStop(0.5, "#34404d");
    glass.addColorStop(1, "#283039");
    g.fillStyle = glass;
    g.fillRect(74, 60, 108, 134);
    g.fillStyle = "#f7f3ec";
    g.fillRect(125, 60, 6, 134); // mullion
    g.fillRect(74, 112, 108, 5);
    g.fillStyle = "rgba(0,0,0,0.18)";
    g.fillRect(62, 202, 132, 7); // sill shadow
    // Fine details in logical UV coordinates; unchanged building scale.
    g.fillStyle = "rgba(255,255,255,.25)";
    g.fillRect(76, 62, 104, 1.5);
    g.fillRect(76, 62, 1.5, 130);
    g.fillStyle = "rgba(15,24,32,.16)";
    g.fillRect(181, 60, 2, 135);
    g.fillRect(74, 194, 109, 2);
    g.fillStyle = "rgba(220,237,251,.10)";
    g.beginPath(); g.moveTo(76,64); g.lineTo(120,64); g.lineTo(76,111); g.closePath(); g.fill();
    // Interior curtain silhouettes and subdued sky reflections, painted into the existing atlas.
    g.fillStyle="rgba(226,218,202,.13)";g.fillRect(80,67,13,121);g.fillRect(163,67,12,121);
    g.strokeStyle="rgba(17,26,34,.10)";g.lineWidth=.8;
    for(const x of [83,87,91,166,170,174]){g.beginPath();g.moveTo(x,68);g.lineTo(x,187);g.stroke();}
    g.fillStyle = "#d8d1c5";
    g.fillRect(60, 199, 136, 4);
    // Plaster staining, masonry joints and reflected sky, all in the shared facade atlas.
    const shade=g.createLinearGradient(0,0,0,256);shade.addColorStop(0,"rgba(35,30,22,.13)");shade.addColorStop(.15,"rgba(35,30,22,0)");shade.addColorStop(.9,"rgba(35,30,22,0)");shade.addColorStop(1,"rgba(35,30,22,.11)");g.fillStyle=shade;g.fillRect(0,0,256,256);
    g.fillStyle="rgba(235,240,240,.08)";g.fillRect(76,70,48,3);g.fillRect(131,70,48,3);
    g.fillStyle="rgba(61,56,48,.09)";for(let y=8;y<248;y+=24){g.fillRect(0,y,60,1);g.fillRect(196,y,60,1);g.fillRect((y%48===8?20:43),y,1,24);g.fillRect((y%48===8?222:240),y,1,24);}
    g.fillStyle = "rgba(80,65,48,.09)";
    for (let y = 16; y < 246; y += 16) {
      g.fillRect(0,y,60,.5); g.fillRect(196,y,60,.5);
    }
  });
  const plaster = canvas(128, 128, (g) => {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, 128, 128);
    noise(g, 128, 128, 0.10, 2500);
    g.fillStyle="rgba(70,63,51,.035)";for(let i=0;i<90;i++)g.fillRect((i*37)%128,(i*71)%128,2,7);
  });
  const grass = canvas(256, 256, (g) => {
    g.fillStyle = "#ffffff";
    g.fillRect(0, 0, 256, 256);
    noise(g, 256, 256, 0.12, 9000);
    const r=seededNoise(17021);for(let i=0;i<110;i++){const x=r()*256,y=r()*256,rad=4+r()*13;const patch=g.createRadialGradient(x,y,0,x,y,rad);patch.addColorStop(0,"rgba(93,92,70,.12)");patch.addColorStop(1,"rgba(93,92,70,0)");g.fillStyle=patch;g.fillRect(x-rad,y-rad,rad*2,rad*2);}
  });
  const asphalt = (lines: boolean) =>
    canvas(128, 512, (g) => {
      g.fillStyle = "#5a5d62";
      g.fillRect(0, 0, 128, 512);
      noise(g, 128, 512, 0.18, 7000);
      // Subtle wheel wear; original lane markings remain tied to the road ribbon.
      for(const x of [29,99]){const gr=g.createLinearGradient(x-14,0,x+14,0);gr.addColorStop(0,"rgba(15,18,21,0)");gr.addColorStop(.5,"rgba(15,18,21,.11)");gr.addColorStop(1,"rgba(15,18,21,0)");g.fillStyle=gr;g.fillRect(x-14,0,28,512);}
      if (lines) {
        g.fillStyle = "#e9e9e4";
        g.fillRect(5, 0, 3, 512);
        g.fillRect(120, 0, 3, 512);
        g.fillRect(62, 0, 4, 240);
      }
    });
  const gravel = canvas(128, 256, (g) => {
    g.fillStyle = "#b9a988";
    g.fillRect(0, 0, 128, 256);
    noise(g, 128, 256, 0.25, 5000);
  });
  const paving = canvas(128, 128, (g) => {
    g.fillStyle = "#c4bcad";
    g.fillRect(0, 0, 128, 128);
    noise(g, 128, 128, 0.15, 2500);
    g.strokeStyle = "rgba(90,80,70,0.35)";
    g.lineWidth = 2;
    for (let i = 0; i <= 128; i += 32) {
      g.beginPath(); g.moveTo(0, i); g.lineTo(128, i); g.stroke();
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.stroke();
    }
  });
  const rail = canvas(128, 256, (g) => {
    g.fillStyle = "#7a7067";
    g.fillRect(0, 0, 128, 256);
    noise(g, 128, 256, 0.3, 5000);
    g.fillStyle = "#5b4636";
    for (let y = 0; y < 256; y += 32) g.fillRect(14, y, 100, 12);
    g.fillStyle = "#c8ccd0";
    g.fillRect(34, 0, 6, 256);
    g.fillRect(88, 0, 6, 256);
  });

  const textures: THREE.Texture[] = [facade, plaster, grass, asphalt(true), asphalt(false), gravel, paving, rail].map((c) => tex(c, aniso));
  const [tFacade, tPlaster, tGrass, tMajor, tMinor, tGravel, tPaving, tRail] = textures;
  tGrass.colorSpace = THREE.SRGBColorSpace;
  // Shared height texture: shallow frame relief and recessed glass, no added geometry.
  const facadeHeight = tex(canvas(256, 256, (g) => {
    g.fillStyle = "#888888"; g.fillRect(0, 0, 256, 256);
    g.fillStyle = "#aaaaaa"; g.fillRect(66, 52, 124, 150);
    g.fillStyle = "#555555"; g.fillRect(74, 60, 108, 134);
    g.fillStyle = "#aaaaaa"; g.fillRect(125, 60, 6, 134); g.fillRect(74, 112, 108, 5);
    g.fillStyle = "#b0b0b0"; g.fillRect(60, 199, 136, 4);
  }), aniso, false);
  const facadeRoughness=tex(canvas(256,256,g=>{g.fillStyle="#dddddd";g.fillRect(0,0,256,256);g.fillStyle="#454545";g.fillRect(74,60,108,134);g.fillStyle="#aaaaaa";g.fillRect(125,60,6,134);g.fillRect(74,112,108,5);}),aniso,false);
  const roadHeight=tex(canvas(128,512,g=>{g.fillStyle="#808080";g.fillRect(0,0,128,512);const random=seededNoise(12345);for(let i=0;i<12000;i++){const x=Math.floor(random()*128),y=Math.floor(random()*512),n=85+Math.floor(random()*85);g.fillStyle="rgb("+n+","+n+","+n+")";g.fillRect(x,y,1,1);}}),aniso,false);
  // Neutral mineral microrelief for unknown roofs; does not invent a roof type.
  const roofHeight=tex(canvas(128,128,g=>{g.fillStyle="#808080";g.fillRect(0,0,128,128);noise(g,128,128,.25,4800);}),aniso,false);
  // Shared foliage detail: small overlapping leaf clusters, tinted by the tree instance.
  // One 256px atlas, no extra vegetation geometry or per-tree texture allocations.
  const leafDetail=tex(canvas(256,256,g=>{
    g.fillStyle="#b9b9b9";g.fillRect(0,0,256,256);
    const r=seededNoise(41193);
    for(let i=0;i<1100;i++){
      const x=r()*256,y=r()*256,a=r()*Math.PI,rx=2+r()*5,ry=1+r()*2,v=Math.floor(110+r()*125);
      g.fillStyle=`rgb(${v},${v},${v})`;
      for(const dx of [-256,0,256])for(const dy of [-256,0,256]){
        if(x+dx+rx<0||x+dx-rx>256||y+dy+rx<0||y+dy-rx>256)continue;
        g.beginPath();g.ellipse(x+dx,y+dy,rx,ry,a,0,Math.PI*2);g.fill();
      }
    }
  }),aniso);
  leafDetail.repeat.set(3,2);
  const leafHeight=leafDetail.clone();leafHeight.colorSpace=THREE.NoColorSpace;leafHeight.needsUpdate=true;
  textures.push(facadeHeight,facadeRoughness,roadHeight,roofHeight,leafDetail,leafHeight);
  const groundTex = tGrass.clone();
  groundTex.repeat.set(9000, 9000);
  textures.push(groundTex);

  const road = (map: THREE.Texture) =>
    new THREE.MeshStandardMaterial({ map, bumpMap:map===tMajor||map===tMinor?roadHeight:null,bumpScale:.012,roughness: 0.91, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });

  let disposed=false;
  const m: Materials = {
    walls: new THREE.MeshStandardMaterial({ map: tFacade, bumpMap: facadeHeight, bumpScale: 0.035, roughnessMap:facadeRoughness,vertexColors: true, roughness: 0.84, metalness: 0,envMapIntensity:.35 }),
    stone: new THREE.MeshStandardMaterial({ map: tPlaster, vertexColors: true, roughness: 0.9 }),
    roofs: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88, bumpMap:roofHeight,bumpScale:.018 }),
    ground: new THREE.MeshStandardMaterial({ map: groundTex, color: "#97a771", roughness: 1 }),
    roads: { major: road(tMajor), minor: road(tMinor), gravel: road(tGravel), paving: road(tPaving), rail: road(tRail) },
    trunk: new THREE.MeshStandardMaterial({ color: "#5a4334", roughness: 1 }),
    leaves: new THREE.MeshStandardMaterial({ color: "#ffffff", map:leafDetail,bumpMap:leafHeight,bumpScale:.035,roughness: 0.92, flatShading: false,envMapIntensity:.25 }),
    dispose: () => {
      disposed=true;
      textures.forEach((t) => t.dispose());
      Object.values(m.roads).forEach((r) => r.dispose());
      [m.walls, m.stone, m.roofs, m.ground, m.trunk, m.leaves].forEach((x) => x.dispose());
    },
  };
  m.roads.paving.polygonOffsetFactor = -1;
  // Photographic PBR maps are bundled locally at build time (CC0 Poly Haven).
  // Keep the existing procedural maps if the pack is absent; never replace geometry.
  const base=import.meta.env.BASE_URL+"pbr/";
  const loader=new THREE.TextureLoader();
  const maps=(name:string)=>Promise.allSettled(["color","normal","roughness"].map(async kind=>{
    const t=await loader.loadAsync(base+name+"-"+kind+".jpg");
    t.colorSpace=kind==="color"?THREE.SRGBColorSpace:THREE.NoColorSpace;
    t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;
    t.anisotropy=Math.min(aniso,window.matchMedia("(pointer:coarse)").matches?4:8);
    return t;
  })).then(results=>{
    const loaded=results.flatMap(r=>r.status==="fulfilled"?[r.value]:[]);
    if(disposed||loaded.length!==3){loaded.forEach(t=>t.dispose());return null;}
    textures.push(...loaded);return loaded;
  });
  void maps("asphalt").then(pack=>{
    if(!pack||disposed)return;const [color,normal,rough]=pack;
    // Preserve the lane layout, but use the bundled photographic asphalt beneath it.
    // The existing procedural atlas remains a fallback when a map is absent.
    try {
      const marked=tex(canvas(256,1024,g=>{
        for(let y=0;y<1024;y+=256)g.drawImage(color.image as CanvasImageSource,0,y,256,256);
        for(const x of [58,198]){const wear=g.createLinearGradient(x-25,0,x+25,0);wear.addColorStop(0,"rgba(18,20,22,0)");wear.addColorStop(.5,"rgba(18,20,22,.13)");wear.addColorStop(1,"rgba(18,20,22,0)");g.fillStyle=wear;g.fillRect(x-25,0,50,1024);}
        g.fillStyle="rgba(232,232,224,.90)";
        g.fillRect(10,0,6,1024);g.fillRect(240,0,6,1024);g.fillRect(124,0,8,480);
        const r=seededNoise(9501);for(let i=0;i<230;i++){const x=[10,240,124][i%3],y=r()*(x===124?480:1024);g.fillStyle="rgba(70,70,67,.18)";g.fillRect(x+r()*5,y,1+r()*2,1+r()*3);}
      }),aniso);
      textures.push(marked);m.roads.major.map=marked;
    } catch { /* retain procedural atlas on unsupported image sources */ }
    m.roads.minor.map=color;
    for(const road of [m.roads.major,m.roads.minor]){
      road.bumpMap=null;road.normalMap=normal;road.normalScale.set(.65,.65);
      road.roughnessMap=rough;road.roughness=1;road.needsUpdate=true;
    }
  });
  void maps("plaster").then(pack=>{
    if(!pack||disposed)return;const [color,normal,rough]=pack;
    m.stone.map=color;m.stone.normalMap=normal;m.stone.normalScale.set(.45,.45);
    m.stone.roughnessMap=rough;m.stone.roughness=1;m.stone.needsUpdate=true;
  });
  // Real CC0 bark and worn path detail. Shared maps: no extra draw calls.
  void maps("bark").then(pack=>{
    if(!pack||disposed)return;const [color,normal,rough]=pack;
    color.repeat.set(2,1);normal.repeat.copy(color.repeat);rough.repeat.copy(color.repeat);
    m.trunk.color.set("#ffffff");m.trunk.map=color;m.trunk.normalMap=normal;m.trunk.normalScale.set(.65,.65);m.trunk.roughnessMap=rough;m.trunk.roughness=1;m.trunk.needsUpdate=true;
  });
  void maps("path").then(pack=>{
    if(!pack||disposed)return;const [color,normal,rough]=pack;
    const road=m.roads.gravel;road.map=color;road.normalMap=normal;road.normalScale.set(.6,.6);road.roughnessMap=rough;road.roughness=1;road.bumpMap=null;road.needsUpdate=true;
  });
  return m;
}

/** Ground-floor band (7.2 m x 3.6 m cell): shopfronts or doors/windows. */
export function createGroundFacade(
  s: { kind: string; wall: string; plinth: string; frame: string; sign: string },
  aniso: number,
): THREE.MeshStandardMaterial {
  const W = 512, H = 256;
  const c = canvas(W, H, (g) => {
    g.fillStyle = s.wall;
    g.fillRect(0, 0, W, H);
    noise(g, W, H, 0.08, 5000);
    const glass = (x: number, y: number, w: number, h: number) => {
      const gr = g.createLinearGradient(0, y, 0, y + h);
      gr.addColorStop(0, "#617284");
      gr.addColorStop(0.55, "#364250");
      gr.addColorStop(1, "#262d35");
      g.fillStyle = gr;
      g.fillRect(x, y, w, h);
    };
    if (s.kind === "vitrines") {
      g.fillStyle = s.sign;
      g.fillRect(0, 18, W, 46);
      g.fillStyle = "rgba(255,255,255,0.75)";
      for (let x = 40; x < 300; x += 22) g.fillRect(x, 34, 12, 14);
      g.fillStyle = s.frame;
      g.fillRect(14, 70, 334, 170);
      g.fillRect(366, 70, 132, 186);
      glass(24, 80, 314, 150);
      glass(378, 82, 108, 174);
      g.fillStyle = s.frame;
      g.fillRect(178, 80, 6, 150);
      g.fillStyle = s.plinth;
      g.fillRect(0, 240, 366, 16);
    } else {
      g.fillStyle = s.plinth;
      g.fillRect(0, 206, W, 50);
      noise(g, W, 50, 0.1, 600);
      g.fillStyle = s.frame;
      g.fillRect(62, 46, 112, 210);
      g.fillStyle = "#5b3a26";
      g.fillRect(72, 56, 92, 200);
      g.fillStyle = "rgba(0,0,0,0.25)";
      g.fillRect(84, 70, 30, 70); g.fillRect(122, 70, 30, 70); g.fillRect(84, 156, 30, 80); g.fillRect(122, 156, 30, 80);
      g.fillStyle = "#d9b35b"; g.fillRect(150, 150, 6, 10);
      g.fillStyle = s.frame;
      g.fillRect(318, 60, 128, 136);
      glass(326, 68, 112, 120);
      g.fillStyle = s.frame;
      g.fillRect(379, 68, 6, 120);
    }
  });
  return new THREE.MeshStandardMaterial({ map: tex(c, aniso), vertexColors: true, roughness: 0.85 });
}

// Stable irregular masonry, with matching color and relief passes. Shared atlases,
// no extra geometry or draw calls. This is inferred detail, not surveyed stonework.
function masonry(g:CanvasRenderingContext2D,w:number,h:number,seed:number,relief:boolean){
 const random=seededNoise(seed),row=23;
 for(let y=-row;y<h;y+=row){
  const shift=Math.floor(random()*32);
  for(let x=-70-shift;x<w;){
   const width=34+Math.floor(random()*39),tone=random(),height=row-2-random()*2;
   const v=Math.floor(119+tone*34);
   g.fillStyle=relief?`rgb(${v},${v},${v})`:`rgba(${tone>.5?255:37},${tone>.5?248:33},${tone>.5?235:28},${.035+Math.abs(tone-.5)*.23})`;
   g.fillRect(x+1.5,y+1,width-3,height);
   g.fillStyle=relief?"#666666":"rgba(46,39,33,.19)";
   g.fillRect(x,y+height,width,1.8);g.fillRect(x,y,1.5,height);
   if(!relief){g.fillStyle="rgba(255,250,235,.10)";g.fillRect(x+3,y+2,width-5,1);}
   x+=width;
  }
 }
}
function facadeWeathering(g:CanvasRenderingContext2D,w:number,h:number,seed:number){
 const r=seededNoise(seed);
 for(let i=0;i<34;i++){
  const x=r()*w,y=r()*h,ww=1+r()*4,hh=5+r()*40;
  const stain=g.createLinearGradient(x,y,x,y+hh);
  stain.addColorStop(0,"rgba(58,48,37,.075)");stain.addColorStop(1,"rgba(58,48,37,0)");
  g.fillStyle=stain;g.fillRect(x,y,ww,hh);
 }
 const base=g.createLinearGradient(0,h-40,0,h);
 base.addColorStop(0,"rgba(59,54,39,0)");base.addColorStop(1,"rgba(59,54,39,.13)");
 g.fillStyle=base;g.fillRect(0,h-40,w,40);
}

export function createResidentialFacade(index:number,ground:boolean,aniso:number){
 const s=HOUSE_STYLES[index]??HOUSE_STYLES[0],W=512,H=256;
 const c=canvas(W,H,g=>{
  g.fillStyle=s.wall;g.fillRect(0,0,W,H);noise(g,W,H,.12,4500);
  if(s.stone)masonry(g,W,H,41+index*7919,false);
  facadeWeathering(g,W,H,127+index*13);
  const shade=g.createLinearGradient(0,0,0,H);shade.addColorStop(0,"rgba(25,20,16,.12)");shade.addColorStop(.4,"rgba(25,20,16,0)");shade.addColorStop(1,"rgba(25,20,16,.13)");g.fillStyle=shade;g.fillRect(0,0,W,H);
  if(ground){g.fillStyle=s.plinth;g.fillRect(0,H-30,W,30);}
  for(let i=0;i<s.bays;i++){
   const cx=(i+.5)*W/s.bays,ww=Math.min(s.windowWidth,W/s.bays-45),hh=s.windowHeight,x=cx-ww/2,y=52;
   if(ground&&i===0){g.fillStyle=s.frame;g.fillRect(cx-43,44,86,212);g.fillStyle=s.shutter;g.fillRect(cx-36,53,72,203);g.fillStyle="#c1ab77";g.fillRect(cx+23,151,5,8);continue;}
   g.fillStyle="rgba(18,16,14,.25)";g.fillRect(x-9,y-7,ww+21,hh+22);
   g.fillStyle=s.frame;g.fillRect(x-8,y-8,ww+16,hh+16);
   const glass=g.createLinearGradient(x,y,x,y+hh);glass.addColorStop(0,"#8093a3");glass.addColorStop(.5,"#41505b");glass.addColorStop(1,"#293039");g.fillStyle=glass;g.fillRect(x,y,ww,hh);
   // Recessed glass edges and soft reflections rather than a flat painted rectangle.
   g.fillStyle="rgba(11,17,21,.28)";g.fillRect(x,y,ww,3);g.fillRect(x,y,3,hh);
   g.fillStyle="rgba(215,232,241,.13)";g.beginPath();g.moveTo(x+4,y+4);g.lineTo(x+ww*.66,y+4);g.lineTo(x+4,y+hh*.55);g.closePath();g.fill();
   g.fillStyle=s.frame;g.fillRect(cx-2,y,4,hh);g.fillRect(x,y+hh*.49,ww,4);
   if(s.name!=="modern"){const sw=Math.min(24,(W/s.bays-ww-20)/2);g.fillStyle=s.shutter;g.fillRect(x-9-sw,y,sw,hh);g.fillRect(x+ww+9,y,sw,hh);g.fillStyle="rgba(0,0,0,.2)";for(let yy=y+5;yy<y+hh;yy+=7){g.fillRect(x-9-sw,yy,sw,1);g.fillRect(x+ww+9,yy,sw,1);}}
   g.fillStyle=s.plinth;g.fillRect(x-10,y+hh+7,ww+20,5);
  }
 });
 const relief=tex(canvas(W,H,g=>{
  g.fillStyle="#888888";g.fillRect(0,0,W,H);
  if(s.stone)masonry(g,W,H,41+index*7919,true);
  if(ground){g.fillStyle="#9b9b9b";g.fillRect(0,H-30,W,30);}
  for(let i=0;i<s.bays;i++){
   const cx=(i+.5)*W/s.bays,ww=Math.min(s.windowWidth,W/s.bays-45),hh=s.windowHeight,x=cx-ww/2,y=52;
   if(ground&&i===0){g.fillStyle="#b0b0b0";g.fillRect(cx-43,44,86,212);g.fillStyle="#666666";g.fillRect(cx-36,53,72,203);continue;}
   g.fillStyle="#b0b0b0";g.fillRect(x-8,y-8,ww+16,hh+16);
   g.fillStyle="#555555";g.fillRect(x,y,ww,hh);
   g.fillStyle="#aaaaaa";g.fillRect(cx-2,y,4,hh);g.fillRect(x,y+hh*.49,ww,4);
   g.fillStyle="#c0c0c0";g.fillRect(x-10,y+hh+7,ww+20,5);
  }
 }),aniso,false);
 return new THREE.MeshStandardMaterial({map:tex(c,aniso),bumpMap:relief,bumpScale:s.stone?.055:.025,vertexColors:true,roughness:s.stone?.93:.85,envMapIntensity:.35});
}
