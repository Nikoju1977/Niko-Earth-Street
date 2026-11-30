// Four image corners in clockwise order: top-left, top-right, bottom-right, bottom-left.
export type UV=[number,number];
export function facadeProject(q:readonly UV[]){
 if(q.length!==4||q.some(p=>p.length!==2||p.some(v=>!Number.isFinite(v)||v<0||v>1)))throw Error("Quatre coins valides requis");
 for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4],c=q[(i+2)%4];if((b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0])<=.0001)throw Error("Coins croisés ou façade trop petite");}
 const [a,b,c,d]=q,dx1=b[0]-c[0],dx2=d[0]-c[0],dx3=a[0]-b[0]+c[0]-d[0],dy1=b[1]-c[1],dy2=d[1]-c[1],dy3=a[1]-b[1]+c[1]-d[1],den=dx1*dy2-dx2*dy1;
 if(Math.abs(den)<1e-8)throw Error("Perspective dégénérée");
 const g=(dx3*dy2-dx2*dy3)/den,h=(dx1*dy3-dx3*dy1)/den;
 if(Math.min(1,1+g,1+h,1+g+h)<=.01)throw Error("Perspective instable");
 return (u:number,v:number):UV=>{const w=1+g*u+h*v;return [(a[0]+(b[0]-a[0]+g*b[0])*u+(d[0]-a[0]+h*d[0])*v)/w,(a[1]+(b[1]-a[1]+g*b[1])*u+(d[1]-a[1]+h*d[1])*v)/w];};
}
export function rectifyFacade(image:HTMLImageElement,q:readonly UV[]){
 const project=facadeProject(q),src=document.createElement("canvas"),scale=Math.min(1,2048/Math.max(image.naturalWidth,image.naturalHeight));
 src.width=Math.max(1,Math.round(image.naturalWidth*scale));src.height=Math.max(1,Math.round(image.naturalHeight*scale));
 const ctx=src.getContext("2d",{willReadFrequently:true});if(!ctx||!image.naturalWidth)throw Error("Photo indisponible");
 ctx.drawImage(image,0,0,src.width,src.height);const data=ctx.getImageData(0,0,src.width,src.height).data;
 const out=document.createElement("canvas");out.width=out.height=512;const dest=out.getContext("2d")!,pixels=dest.createImageData(512,512);
 for(let y=0;y<512;y++)for(let x=0;x<512;x++){const [u,v]=project((x+.5)/512,(y+.5)/512),sx=Math.min(src.width-1,Math.max(0,Math.floor(u*src.width))),sy=Math.min(src.height-1,Math.max(0,Math.floor(v*src.height))),i=(sy*src.width+sx)*4,j=(y*512+x)*4;pixels.data[j]=data[i];pixels.data[j+1]=data[i+1];pixels.data[j+2]=data[i+2];pixels.data[j+3]=255;}
 dest.putImageData(pixels,0,0);src.width=src.height=0;return out;
}
