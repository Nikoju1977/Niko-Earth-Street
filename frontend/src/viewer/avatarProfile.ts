export type AvatarProfile={skin:string;jacket:string;trousers:string;boots:string;hair:string;hairstyle:"bald"|"short"|"long";height:number;build:number};
export const defaultAvatar:AvatarProfile={skin:"#c79576",jacket:"#151518",trousers:"#111114",boots:"#0b0b0d",hair:"#30231f",hairstyle:"bald",height:1.75,build:1};
const color=(v:unknown,fallback:string)=>typeof v==="string"&&/^#[0-9a-f]{6}$/i.test(v)?v:fallback;
const bounded=(v:unknown,min:number,max:number,fallback:number)=>typeof v==="number"&&Number.isFinite(v)?Math.min(max,Math.max(min,v)):fallback;
export function normalizeAvatar(value:unknown):AvatarProfile{
 const p=(value&&typeof value==="object"?value:{}) as Partial<AvatarProfile>;
 return {skin:color(p.skin,defaultAvatar.skin),jacket:color(p.jacket,defaultAvatar.jacket),trousers:color(p.trousers,defaultAvatar.trousers),boots:color(p.boots,defaultAvatar.boots),hair:color(p.hair,defaultAvatar.hair),hairstyle:p.hairstyle==="short"||p.hairstyle==="long"?p.hairstyle:"bald",height:bounded(p.height,1.45,2.05,1.75),build:bounded(p.build,.8,1.25,1)};
}
const AVATAR_KEY="niko-avatar-v1";
const SHOULDER_KEY="niko-avatar-shoulder-v1";
export type AvatarShoulder="left"|"center"|"right";
export const AVATAR_SHOULDER_OFFSET:Record<AvatarShoulder,number>={left:-.45,center:0,right:.45};
export function loadAvatar():AvatarProfile{try{return normalizeAvatar(JSON.parse(localStorage.getItem(AVATAR_KEY)??"null"));}catch{return {...defaultAvatar};}}
export function saveAvatar(p:AvatarProfile){try{localStorage.setItem(AVATAR_KEY,JSON.stringify(normalizeAvatar(p)));}catch{}}
export function normalizeAvatarShoulder(v:unknown):AvatarShoulder{return v==="left"||v==="center"?v:"right";}
export function loadAvatarShoulder():AvatarShoulder{try{return normalizeAvatarShoulder(localStorage.getItem(SHOULDER_KEY));}catch{return "right";}}
export function saveAvatarShoulder(v:AvatarShoulder){try{localStorage.setItem(SHOULDER_KEY,normalizeAvatarShoulder(v));}catch{}}
export function hasSavedAvatar(){try{const p=JSON.parse(localStorage.getItem(AVATAR_KEY)??"null");return !!p&&typeof p==="object"&&!Array.isArray(p);}catch{return false;}}
export function smoothGait(state:{speed:number;phase:number;gait:number;run:number},speed:number,dt:number){
 const t=Number.isFinite(dt)?Math.max(0,Math.min(dt,.1)):0;
 const v=Number.isFinite(speed)?Math.max(0,Math.min(speed,10)):0;
 const blend=(a:number,b:number,k:number)=>a+(b-a)*(1-Math.exp(-t*k));
 const filtered=blend(state.speed,v,9);
 const gait=blend(state.gait,Math.min(1,filtered/1.35),8);
 const run=blend(state.run,Math.max(0,Math.min(1,(filtered-2)/2)),7);
 const stride=.65+.35*run;
 const phase=(state.phase+t*filtered*Math.PI/stride)%(Math.PI*2);
 return {speed:filtered,phase,gait,run};
}

/** Hysteresis prevents idle/walk/run clip oscillation near speed thresholds. */
export function locomotionMode(previous:"idle"|"walk"|"run",speed:number,hasRun:boolean):"idle"|"walk"|"run"{const v=Number.isFinite(speed)?Math.max(0,speed):0;if(v<(previous==="idle"?.17:.08))return "idle";return hasRun&&v>(previous==="run"?2.35:2.85)?"run":"walk";}

/** Stable variety for remote avatars without adding assets or network fields. */
export function remoteAvatarProfile(id:string):AvatarProfile{
 let h=2166136261;for(let i=0;i<id.length;i++){h=Math.imul(h^id.charCodeAt(i),16777619)>>>0;}
 const skins=["#c79576","#e0b299","#a87555","#815539","#d6a17c"];
 const jackets=["#151518","#283846","#343832","#653c36","#3a3049","#4c4436"];
 const hairs=["#30231f","#181719","#564233","#79604c"];
 const styles=["bald","short","long"] as const;
 return normalizeAvatar({...defaultAvatar,skin:skins[h%skins.length],jacket:jackets[(h>>>5)%jackets.length],hair:hairs[(h>>>10)%hairs.length],hairstyle:styles[(h>>>15)%styles.length],height:1.62+((h>>>18)%24)/100,build:.9+((h>>>25)%21)/100});
}

export const AVATAR_STYLES:Record<string,AvatarProfile>={
 noir:{...defaultAvatar},
 urbain:normalizeAvatar({...defaultAvatar,jacket:"#294452",trousers:"#282b33",hairstyle:"short",hair:"#30231f"}),
 rave:normalizeAvatar({...defaultAvatar,jacket:"#553654",trousers:"#232035",boots:"#171720",hairstyle:"long",hair:"#352629"}),
 outdoor:normalizeAvatar({...defaultAvatar,jacket:"#44543c",trousers:"#45423b",boots:"#332c24",hairstyle:"short",hair:"#57412e"})
};

/** The bundled animated reference must not replace a customized saved character. */
export function prefersReferenceAvatar(profile:AvatarProfile):boolean {
 const p=normalizeAvatar(profile);
 return (Object.keys(defaultAvatar) as (keyof AvatarProfile)[]).every(k=>typeof p[k]==="string"?String(p[k]).toLowerCase()===String(defaultAvatar[k]).toLowerCase():p[k]===defaultAvatar[k]);
}
