// Inferred architecture styles, not a surveyed description of an individual house.
export const HOUSE_STYLES=[
 {name:"stone",wall:"#c7bca9",frame:"#e1d8c6",shutter:"#53604e",plinth:"#948b7d",windowWidth:88,windowHeight:140,bays:2,roofPitch:.65,stone:true},
 {name:"white",wall:"#f4efe4",frame:"#e4ddd0",shutter:"#47667a",plinth:"#aaa397",windowWidth:104,windowHeight:126,bays:2,roofPitch:.48,stone:false},
 {name:"granite",wall:"#a9a69e",frame:"#d0c8b9",shutter:"#454c53",plinth:"#817b70",windowWidth:72,windowHeight:145,bays:3,roofPitch:.70,stone:true},
 {name:"cream",wall:"#e7d5bb",frame:"#f6eee0",shutter:"#844a3d",plinth:"#b5a28b",windowWidth:116,windowHeight:115,bays:2,roofPitch:.42,stone:false},
 {name:"modern",wall:"#dededb",frame:"#55585b",shutter:"#55585b",plinth:"#92918d",windowWidth:174,windowHeight:102,bays:2,roofPitch:.27,stone:false},
 {name:"farm",wall:"#c3ad90",frame:"#ddd0b9",shutter:"#574235",plinth:"#93806d",windowWidth:70,windowHeight:104,bays:2,roofPitch:.56,stone:true}
] as const;
export function houseStyle(seed:number){return HOUSE_STYLES[Math.min(HOUSE_STYLES.length-1,Math.floor(Math.max(0,Math.min(.999999,Number.isFinite(seed)?seed:0))*HOUSE_STYLES.length))];}
export function inferredRoofHeight(width:number,seed:number){return Math.max(.3,Math.min(7,Math.max(0,Number.isFinite(width)?width:0)*houseStyle(seed).roofPitch));}
