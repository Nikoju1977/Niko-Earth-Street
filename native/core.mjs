export function tileMesh(x,z,span,segments=16,heights=null){
 if(![x,z,span].every(Number.isFinite)||span<=0||!Number.isInteger(segments)||segments<1||segments>64)throw Error('Invalid terrain');
 const n=segments+1;if(heights&&heights.length!==n*n)throw Error('Invalid heights');
 const vertices=new Float32Array(n*n*5),indices=new Uint16Array(segments*segments*6);
 let k=0;for(let j=0;j<n;j++)for(let i=0;i<n;i++){const h=heights?heights[j*n+i]:0;if(!Number.isFinite(h))throw Error('Invalid elevation');vertices.set([x+i/segments*span,h,z+j/segments*span,i/segments,j/segments],k);k+=5;}
 k=0;for(let j=0;j<segments;j++)for(let i=0;i<segments;i++){const a=j*n+i,b=a+n;indices.set([a,b,a+1,a+1,b,b+1],k);k+=6;}return {vertices,indices};
}

export function cameraMatrix(eye,yaw,pitch,aspect,fov=72,near=.2,far=6000){
 if(![...eye,yaw,pitch,aspect,fov,near,far].every(Number.isFinite)||aspect<=0||near<=0||far<=near||fov<=0||fov>=180)throw Error('Invalid camera');
 const [x,y,z]=eye,c=Math.cos(yaw),s=Math.sin(yaw),cp=Math.cos(pitch),sp=Math.sin(pitch),r=[c,0,-s],u=[s*sp,cp,c*sp],b=[s*cp,-sp,c*cp],dot=a=>a[0]*x+a[1]*y+a[2]*z;
 const v=[r[0],u[0],b[0],0,r[1],u[1],b[1],0,r[2],u[2],b[2],0,-dot(r),-dot(u),-dot(b),1],t=1/Math.tan(fov*Math.PI/360),a=(far+near)/(near-far),d=2*far*near/(near-far),p=[t/aspect,0,0,0,0,t,0,0,0,0,a,-1,0,0,d,0],out=new Float32Array(16);
 for(let j=0;j<4;j++)for(let i=0;i<4;i++)for(let k=0;k<4;k++)out[j*4+i]+=p[k*4+i]*v[j*4+k];return out;
}

export function elevationGrid(data,width,height,u,v,s,segments=16){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<2||height<2||data.length!==width*height*4||![u,v,s].every(Number.isFinite)||s<=0||u<0||v<0||u+s>1+1e-8||v+s>1+1e-8||!Number.isInteger(segments)||segments<1||segments>64)throw Error('Invalid DEM');
 const read=(x,y)=>{const k=(y*width+x)*4;return data[k]*256+data[k+1]+data[k+2]/256-32768;};
 const h=new Float32Array((segments+1)**2);for(let j=0;j<=segments;j++)for(let i=0;i<=segments;i++){const x=Math.max(0,Math.min(width-1,(u+s*i/segments)*width-.5)),y=Math.max(0,Math.min(height-1,(v+s*j/segments)*height-.5)),a=Math.floor(x),b=Math.floor(y),c=Math.min(width-1,a+1),d=Math.min(height-1,b+1),fx=x-a,fy=y-b;h[j*(segments+1)+i]=(read(a,b)*(1-fx)+read(c,b)*fx)*(1-fy)+(read(a,d)*(1-fx)+read(c,d)*fx)*fy;}return h;
}

export function sampleHeight(h,u,v,segments=16){if(!h)return null;const a=Math.max(0,Math.min(segments,u*segments)),b=Math.max(0,Math.min(segments,v*segments)),i=Math.min(segments-1,Math.floor(a)),j=Math.min(segments-1,Math.floor(b)),x=a-i,y=b-j,k=j*(segments+1)+i;return (h[k]*(1-x)+h[k+1]*x)*(1-y)+(h[k+segments+1]*(1-x)+h[k+segments+2]*x)*y;}

export function pixelRatio(w,h,dpr,budget=2500000){return Math.min(Math.max(1,dpr||1),2,Math.sqrt(budget/Math.max(1,w*h)),4096/Math.max(1,w),4096/Math.max(1,h));}

export function preferSource(current,incoming){const ranks={none:0,EOX:1,USGS:2,IGN:3,SWISS:3,PDOK:3,PNOA:3};return (ranks[incoming]??-1)>(ranks[current]??0);}
