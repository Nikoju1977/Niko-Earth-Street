export const CHASSIS=["classic","sport","suv"] as const;
export const FINISHES=["gloss","satin","matte"] as const;
export const RIMS=["chrome","graphite","bronze"] as const;
export type GarageProfile={chassis:typeof CHASSIS[number];color:string;finish:typeof FINISHES[number];rims:typeof RIMS[number]};
export const DEFAULT_GARAGE:GarageProfile={chassis:"classic",color:"#09090b",finish:"gloss",rims:"chrome"};
const KEY="niko.garage.v1";
export function normalizeGarage(value:unknown):GarageProfile{
 const v=(value&&typeof value==="object"?value:{}) as Partial<GarageProfile>;
 return {chassis:CHASSIS.includes(v.chassis!)?v.chassis!:DEFAULT_GARAGE.chassis,color:typeof v.color==="string"&&/^#[0-9a-f]{6}$/i.test(v.color)?v.color.toLowerCase():DEFAULT_GARAGE.color,finish:FINISHES.includes(v.finish!)?v.finish!:DEFAULT_GARAGE.finish,rims:RIMS.includes(v.rims!)?v.rims!:DEFAULT_GARAGE.rims};
}
export function loadGarage():GarageProfile{try{return normalizeGarage(JSON.parse(localStorage.getItem(KEY)||"null"));}catch{return {...DEFAULT_GARAGE};}}
export function saveGarage(p:GarageProfile):boolean{try{localStorage.setItem(KEY,JSON.stringify(normalizeGarage(p)));return true;}catch{return false;}}
