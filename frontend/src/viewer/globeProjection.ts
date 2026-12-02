/** Precompute the rotation-invariant geometry and lighting of the ASCII globe. */
export function buildGlobeProjection(width:number){
 if(!Number.isFinite(width)||width<1||width>16384)throw RangeError("Invalid globe width");
 const cols=Math.max(36,Math.min(96,Math.round(width/9)));
 const cellW=width/cols,cellH=cellW*1.45,rows=Math.floor(width/cellH),height=rows*cellH;
 const R=Math.min(width,height)/2,cx=width/2,cy=height/2;
 const ct=Math.cos(.42),st=Math.sin(.42);
 const cells=[];
 for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
  const px=(col+.5)*cellW,py=height-(row+.5)*cellH;
  const dx=(px-cx)/R,dy=(py-cy)/R,r2=dx*dx+dy*dy;
  if(r2>1)continue;
  const dz=Math.sqrt(1-r2),wy=dy*ct+dz*st,v1z=-dy*st+dz*ct;
  const lat=Math.asin(Math.max(-1,Math.min(1,wy)));
  const lum=Math.max(0,dx*.38+dy*.30+dz*.88);
  const light=Math.pow(lum,.55)*(.45+.55*dz);
  cells.push({px,py:height-py,dx,v1z,lat,latDeg:lat*180/Math.PI,light,even:(col+row)%2===0});
 }
 return {width,height,cellW,threshold:(cellW/R)*(180/Math.PI)*.55,cells};
}
