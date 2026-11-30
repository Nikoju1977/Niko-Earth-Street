export type HomeModel={width:number;depth:number;height:number;points:number[][]};
export function validHome(m:HomeModel){return Number.isFinite(m.width)&&m.width>=2&&m.width<=30&&Number.isFinite(m.depth)&&m.depth>=2&&m.depth<=30&&Number.isFinite(m.height)&&m.height>=2.2&&m.height<=6&&Array.isArray(m.points)&&m.points.length<=1500&&m.points.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)&&Math.abs(p[0])<=m.width/2+.5&&p[1]>=-.2&&p[1]<=m.height+.5&&Math.abs(p[2])<=m.depth/2+.5);}

// Dense measured preview is local-only; keep the small persisted HomeModel contract unchanged.
export function validDensePoints(points:unknown,room:HomeModel):points is number[][]{
 return Array.isArray(points)&&points.length>=50&&points.length<=60000&&points.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)&&Math.abs(p[0])<=room.width/2+.5&&p[1]>=-.2&&p[1]<=room.height+.5&&Math.abs(p[2])<=room.depth/2+.5);
}
