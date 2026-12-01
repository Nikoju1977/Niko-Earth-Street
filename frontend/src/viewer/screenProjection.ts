export type ScreenPoint={x:number;y:number};
/** Perspective mapping from a rectangular DOM surface to four projected 3D corners (TL, TR, BR, BL). */
export function screenMatrix(points:readonly ScreenPoint[],width:number,height:number):string|null{
 if(points.length!==4||!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0||!points.every(p=>Number.isFinite(p.x)&&Number.isFinite(p.y)))return null;
 const [a,b,c,d]=points;
 const dx1=b.x-c.x,dx2=d.x-c.x,dx3=a.x-b.x+c.x-d.x;
 const dy1=b.y-c.y,dy2=d.y-c.y,dy3=a.y-b.y+c.y-d.y;
 const det=dx1*dy2-dx2*dy1;if(Math.abs(det)<.01)return null;
 const g=(dx3*dy2-dx2*dy3)/det,h=(dx1*dy3-dx3*dy1)/det;
 if(Math.min(1,1+g,1+h,1+g+h)<=.001)return null;
 const m=[(b.x-a.x+g*b.x)/width,(b.y-a.y+g*b.y)/width,0,g/width,(d.x-a.x+h*d.x)/height,(d.y-a.y+h*d.y)/height,0,h/height,0,0,1,0,a.x,a.y,0,1];
 return m.every(Number.isFinite)?"matrix3d("+m.join(",")+")":null;
}
