export const CHASSIS=["classic","sport","suv","roadster","rally","pickup","gt","electric"] as const;
export const FINISHES=["gloss","satin","matte"] as const;
export const RIMS=["chrome","graphite","bronze"] as const;
export type GarageProfile={chassis:typeof CHASSIS[number];color:string;finish:typeof FINISHES[number];rims:typeof RIMS[number]};
export const DEFAULT_GARAGE:GarageProfile={chassis:"classic",color:"#09090b",finish:"gloss",rims:"chrome"};
const KEY="niko.garage.v1";
export function normalizeGarage(value:unknown):GarageProfile{
 const raw=(value&&typeof value==="object"&&!Array.isArray(value)?value:{}) as Partial<GarageProfile>;
 const v=Object.fromEntries((["chassis","color","finish","rims"] as const).filter(k=>Object.hasOwn(raw,k)).map(k=>[k,raw[k]])) as Partial<GarageProfile>;
 return {chassis:CHASSIS.includes(v.chassis!)?v.chassis!:DEFAULT_GARAGE.chassis,color:typeof v.color==="string"&&/^#[0-9a-f]{6}$/i.test(v.color)?v.color.toLowerCase():DEFAULT_GARAGE.color,finish:FINISHES.includes(v.finish!)?v.finish!:DEFAULT_GARAGE.finish,rims:RIMS.includes(v.rims!)?v.rims!:DEFAULT_GARAGE.rims};
}
export function loadGarage():GarageProfile{try{return normalizeGarage(JSON.parse(localStorage.getItem(KEY)||"null"));}catch{return {...DEFAULT_GARAGE};}}
export function saveGarage(p:GarageProfile):boolean{try{localStorage.setItem(KEY,JSON.stringify(normalizeGarage(p)));return true;}catch{return false;}}

export const GARAGE_CATALOG:Record<GarageProfile["chassis"],{label:string;description:string;outline:string}>={
 classic:{label:"Fastback classique",description:"Muscle car",outline:"M5 32L8 22L33 20L44 9L62 9L76 20L94 23L96 32Z"},
 sport:{label:"Coupé sport",description:"Supercar basse",outline:"M5 32L9 25L34 20L43 14L60 13L78 23L95 20L96 32Z"},
 suv:{label:"Profil surélevé",description:"SUV tout-terrain",outline:"M5 32L7 15L25 14L33 5L77 5L91 12L96 32Z"},
 roadster:{label:"Roadster",description:"Cabriolet deux places",outline:"M5 32L10 23L41 21L50 12L53 12L50 22L70 23L92 21L96 32Z"},
 rally:{label:"Rallye",description:"Compacte avec aileron",outline:"M5 32L8 24L28 21L38 8L66 8L82 21L91 21L91 14L96 14L96 32Z"},
 pickup:{label:"Pick-up",description:"Cabine et benne",outline:"M5 32L8 19L27 17L35 6L58 6L67 19L96 19L96 32Z"},
 gt:{label:"Grand Tourisme",description:"Coupé longue distance",outline:"M5 32L8 24L36 18L47 10L63 9L81 18L95 23L96 32Z"},
 electric:{label:"Berline électrique",description:"Silhouette aérodynamique",outline:"M5 32L8 24L27 20L42 9L66 8L83 19L94 23L96 32Z"}
};
