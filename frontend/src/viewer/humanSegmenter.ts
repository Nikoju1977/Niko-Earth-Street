// Niko Human Twin: same pinned Pose Landmarker as Niko 3D Vibes, with foreground masks.
export type HumanMask={width:number;height:number;valid:Uint8Array};
export function conservativeMask(values:Float32Array,width:number,height:number):HumanMask|null{
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<3||height<3||width*height>4194304||values.length!==width*height)return null;
 const valid=new Uint8Array(values.length);let count=0;
 for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){let ok=true;for(let dy=-1;dy<=1&&ok;dy++)for(let dx=-1;dx<=1;dx++){const v=values[(y+dy)*width+x+dx];if(!Number.isFinite(v)||v<.85||v>1){ok=false;break;}}if(ok){valid[y*width+x]=1;count++;}}
 if(count<width*height*.01||count>width*height*.90)return null;return {width,height,valid};
}
export function maskContains(m:HumanMask,u:number,v:number){if(!Number.isFinite(u)||!Number.isFinite(v)||u<0||u>=1||v<0||v>=1)return false;return m.valid[Math.floor(v*m.height)*m.width+Math.floor(u*m.width)]===1;}
export function restrictHumanDepth(values:number[],columns:number,rows:number,mask:HumanMask){
 if(values.length!==columns*rows)throw Error("Grille invalide");
 const out=values.map((z,i)=>maskContains(mask,(i%columns+.5)/columns,(Math.floor(i/columns)+.5)/rows)?z:NaN);
 return {values:out,valid:out.filter(Number.isFinite).length};
}
type PoseResult={landmarks?:unknown[][];segmentationMasks?:{width:number;height:number;getAsFloat32Array():Float32Array}[]};
type PoseModel={detect(image:HTMLCanvasElement,callback:(r:PoseResult)=>void):void;close():void};
export class HumanSegmenter{
 private model:PoseModel;
 private constructor(model:PoseModel){this.model=model;}
 static async load(){
  const cdn="https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";
  const {FilesetResolver,PoseLandmarker}=await import(/* @vite-ignore */ cdn+"/+esm");
  const files=await FilesetResolver.forVisionTasks(cdn+"/wasm");
  const model=await PoseLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:"https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",delegate:"CPU"},runningMode:"IMAGE",numPoses:2,minPoseDetectionConfidence:.6,minPosePresenceConfidence:.6,outputSegmentationMasks:true});
  return new HumanSegmenter(model);
 }
 detect(image:HTMLCanvasElement):HumanMask|null{
  const c=document.createElement("canvas"),scale=Math.min(1,384/Math.max(image.width,image.height));c.width=Math.max(3,Math.round(image.width*scale));c.height=Math.max(3,Math.round(image.height*scale));const ctx=c.getContext("2d");if(!ctx)return null;ctx.drawImage(image,0,0,c.width,c.height);
  let mask:HumanMask|null=null;try{this.model.detect(c,r=>{if(r.landmarks?.length!==1||r.segmentationMasks?.length!==1)return;const m=r.segmentationMasks[0];mask=conservativeMask(m.getAsFloat32Array(),m.width,m.height);});return mask;}finally{c.width=0;}
 }
 close(){this.model.close();}
}
export function redactBackground(image:HTMLCanvasElement,mask:HumanMask){
 const ctx=image.getContext("2d");if(!ctx)throw Error("Canvas RGB indisponible");const data=ctx.getImageData(0,0,image.width,image.height);
 for(let y=0;y<image.height;y++)for(let x=0;x<image.width;x++){if(!maskContains(mask,(x+.5)/image.width,(y+.5)/image.height)){const i=(y*image.width+x)*4;data.data[i]=data.data[i+1]=data.data[i+2]=data.data[i+3]=0;}}
 ctx.putImageData(data,0,0);
}
