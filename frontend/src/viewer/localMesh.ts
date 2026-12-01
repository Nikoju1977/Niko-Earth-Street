import type {HomeModel} from "./homeModel";
export type LocalMesh={vertices:number[][];faces:number[][];colors?:number[][]};
export function validLocalMesh(m:unknown,room:HomeModel):m is LocalMesh{
 if(![room.width,room.depth,room.height].every(Number.isFinite)||room.width<2||room.width>30||room.depth<2||room.depth>30||room.height<2.2||room.height>6||!m||typeof m!=="object")return false;
 const a=m as LocalMesh;
 if(!Array.isArray(a.vertices)||a.vertices.length<3||a.vertices.length>60000||!Array.isArray(a.faces)||a.faces.length<1||a.faces.length>120000)return false;
 const n=a.vertices.length;
 if(!a.vertices.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)&&Math.abs(p[0])<=room.width/2+.5&&p[1]>=-.2&&p[1]<=room.height+.5&&Math.abs(p[2])<=room.depth/2+.5))return false;
 if(!a.faces.every(f=>Array.isArray(f)&&f.length===3&&f.every(i=>Number.isInteger(i)&&i>=0&&i<n)&&new Set(f).size===3))return false;
 return a.colors===undefined||(Array.isArray(a.colors)&&a.colors.length===n&&a.colors.every(c=>Array.isArray(c)&&c.length===3&&c.every(v=>Number.isInteger(v)&&v>=0&&v<=255)));
}
