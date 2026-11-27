// Bounded cylindrical panorama registration. Pixels are never uploaded.
export function gray(rgba,w,h){const a=new Float32Array(w*h);for(let i=0;i<a.length;i++)a[i]=rgba[4*i+3]<128?NaN:.299*rgba[4*i]+.587*rgba[4*i+1]+.114*rgba[4*i+2];return a;}
export function cylindrical(data,w,h,fov=65){
 const f=w/(2*Math.tan(fov*Math.PI/360)),ow=Math.round(f*fov*Math.PI/180),oh=h,out=new Uint8ClampedArray(ow*oh*4);
 for(let y=0;y<oh;y++)for(let x=0;x<ow;x++){
  const theta=(x-(ow-1)/2)/f,cs=Math.cos(theta),sx=f*Math.tan(theta)+(w-1)/2,sy=(y-(oh-1)/2)/cs+(h-1)/2;
  if(sx<0||sx>=w-1||sy<0||sy>=h-1)continue;
  const ix=Math.floor(sx),iy=Math.floor(sy),u=sx-ix,v=sy-iy,k=(y*ow+x)*4;
  for(let c=0;c<4;c++){const a=(iy*w+ix)*4+c,b=a+w*4;out[k+c]=(data[a]*(1-u)+data[a+4]*u)*(1-v)+(data[b]*(1-u)+data[b+4]*u)*v;}
 }return {data:out,w:ow,h:oh,f};
}
function ncc(a,b,dx,dy,step){
 const x0=Math.max(1,dx+1),x1=Math.min(a.w-1,dx+b.w-1),y0=Math.max(1,dy+1),y1=Math.min(a.h-1,dy+b.h-1);
 if(x1-x0<Math.min(a.w,b.w)*.18||y1-y0<Math.min(a.h,b.h)*.65)return -1;
 let n=0,s=0,t=0,ss=0,tt=0,st=0;
 for(let y=y0;y<y1;y+=step)for(let x=x0;x<x1;x+=step){const i=y*a.w+x,j=(y-dy)*b.w+x-dx;
 const u=a.g[i+1]-a.g[i-1],v=b.g[j+1]-b.g[j-1];if(!Number.isFinite(u)||!Number.isFinite(v))continue;n++;s+=u;t+=v;ss+=u*u;tt+=v*v;st+=u*v;}
 const aa=ss-s*s/n,bb=tt-t*t/n;if(n<(step>=5?45:120)||aa/n<5||bb/n<5)return -1;return (st-s*t/n)/Math.sqrt(aa*bb);
}
export function match(a,b){
 if(!a.g||!b.g)return null;const limit=Math.floor(Math.min(a.w,b.w)*.82),vertical=Math.floor(Math.min(a.h,b.h)*.12);let best={score:-1,dx:0,dy:0};
 for(let dy=-vertical;dy<=vertical;dy++)for(let dx=-limit;dx<=limit;dx++){if(Math.abs(dx)<a.w*.07)continue;const score=ncc(a,b,dx,dy,5);if(score>best.score)best={score,dx,dy};}
 const coarse=best;best={...coarse,score:-1};for(let dy=coarse.dy-4;dy<=coarse.dy+4;dy++)for(let dx=coarse.dx-4;dx<=coarse.dx+4;dx++){const score=ncc(a,b,dx,dy,2);if(score>best.score)best={score,dx,dy};}
 if(best.score<.58)return null;
 // Reject ambiguous repeating patterns rather than silently fabricating a join.
 let rival=-1;for(let dx=-limit;dx<=limit;dx+=4)if(Math.abs(dx-best.dx)>12&&Math.abs(dx)>=a.w*.07)rival=Math.max(rival,ncc(a,b,dx,best.dy,5));
 return rival>best.score-.055?null:best;
}
export function chain(images,min=.58){
 if(!images.length)return {placed:[],unused:[]};
 const links=images.map(()=>[]);for(let i=0;i<images.length;i++)for(let j=i+1;j<images.length;j++){
 const m=match(images[i],images[j]);if(m&&m.score>=min){links[i].push({j,...m});links[j].push({j:i,dx:-m.dx,dy:-m.dy,score:m.score});}}
 const seeds=images.map((_,i)=>i).sort((a,b)=>links[b].length-links[a].length),placed=[{i:seeds[0],x:0,y:0,score:1}],used=new Set([seeds[0]]);
 while(used.size<images.length){let best=null;for(const p of placed)for(const e of links[p.i])if(!used.has(e.j)&&(!best||e.score>best.score))best={i:e.j,x:p.x+e.dx,y:p.y+e.dy,score:e.score};if(!best)break;placed.push(best);used.add(best.i);}
 return {placed:placed.sort((a,b)=>a.x-b.x),unused:images.map((_,i)=>i).filter(i=>!used.has(i))};
}
export function blend(images,placed,maxPixels=8000000){
 const minX=Math.floor(Math.min(...placed.map(p=>p.x))),minY=Math.floor(Math.min(...placed.map(p=>p.y))),maxX=Math.ceil(Math.max(...placed.map(p=>p.x+images[p.i].w))),maxY=Math.ceil(Math.max(...placed.map(p=>p.y+images[p.i].h))),w=maxX-minX,h=maxY-minY;
 if(w*h>maxPixels||w>8192||h>4096)throw Error('Panorama trop grand : réduire le nombre de vues');
 const sums=new Float32Array(w*h*4);
 for(const p of placed){const im=images[p.i],ox=p.x-minX,oy=p.y-minY;for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++){const k=(y*im.w+x)*4;if(im.data[k+3]<128)continue;const d=((y+oy)*w+x+ox)*4,weight=Math.max(.02,Math.min(1,(x+1)/32,(im.w-x)/32,(y+1)/12,(im.h-y)/12));for(let c=0;c<3;c++)sums[d+c]+=im.data[k+c]*weight;sums[d+3]+=weight;}}
 const data=new Uint8ClampedArray(w*h*4);for(let k=0;k<data.length;k+=4)if(sums[k+3]>0){for(let c=0;c<3;c++)data[k+c]=sums[k+c]/sums[k+3];data[k+3]=255;}
 return {data,w,h};
}
