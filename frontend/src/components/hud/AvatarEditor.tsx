import { useRef, useState } from "react";
import {AVATAR_MAX_BYTES} from "@/viewer/avatarGLB";
import {defaultAvatar,loadAvatar,normalizeAvatar,saveAvatar,type AvatarProfile} from "@/viewer/avatarProfile";
import type {Engine} from "@/viewer/Engine";
import {useLanguage} from "@/lib/language";
const colors=[["skin","Peau"],["jacket","Veste"],["trousers","Pantalon"],["boots","Chaussures"],["hair","Cheveux"]] as const;
export default function AvatarEditor({engine,onPreview}:{engine:{current:Engine|null};onPreview:()=>void}){
 const [profile,setProfile]=useState(loadAvatar);
 const {t}=useLanguage();
 const [shoulder,setShoulder]=useState("right");
 const [rigged,setRigged]=useState(false),[busy,setBusy]=useState(false),[message,setMessage]=useState("");
 const generation=useRef(0);
 async function importModel(f:File){if(!engine.current||f.size>AVATAR_MAX_BYTES||!f.name.toLowerCase().endsWith(".glb")){setMessage("Fichier GLB de 16 Mio maximum requis.");return;}const id=++generation.current;setBusy(true);try{const ok=await engine.current.importAvatar(await f.arrayBuffer());if(id!==generation.current)return;if(ok){setRigged(true);setMessage("Avatar animé importé.");}else setMessage("Import annulé.");}catch(e){if(id===generation.current)setMessage(e instanceof Error?e.message:"Import impossible");}finally{if(id===generation.current)setBusy(false);}}
 function change(p:AvatarProfile){const next=normalizeAvatar(p);setProfile(next);saveAvatar(next);engine.current?.setAvatarProfile(next);}
 return <section className="niko-settings-section" data-testid="avatar-editor"><h3>{t("Créer mon avatar")}</h3>
 <div className="world-settings">{colors.map(([key,label])=><label key={key}>{t(label)} <input aria-label={t(label)} type="color" value={profile[key]} onChange={e=>change({...profile,[key]:e.target.value})}/></label>)}
 <label>{t("Coiffure")} <select value={profile.hairstyle} onChange={e=>change({...profile,hairstyle:e.target.value as AvatarProfile["hairstyle"]})}><option value="bald">{t("Chauve")}</option><option value="short">{t("Cheveux courts")}</option><option value="long">{t("Cheveux longs")}</option></select></label>
 <label>{t("Taille")} <input type="range" min="1.45" max="2.05" step=".01" value={profile.height} onChange={e=>change({...profile,height:Number(e.target.value)})}/><output>{profile.height.toFixed(2)} m</output></label>
 <label>{t("Morphologie")} <input type="range" min=".8" max="1.25" step=".01" value={profile.build} onChange={e=>change({...profile,build:Number(e.target.value)})}/></label><label>{t("Caméra épaule")} <select value={shoulder} onChange={e=>{const v=e.target.value;setShoulder(v);engine.current?.setWalkShoulder(v==="left" ? -.45 : v==="right" ? .45 : 0);}}><option value="left">{t("Gauche")}</option><option value="center">{t("Centre")}</option><option value="right">{t("Droite")}</option></select></label></div>
 <button type="button" className="rounded border border-white/30 p-2" onClick={()=>change({...defaultAvatar})}>{t("Réinitialiser")}</button>{" "}
 <button type="button" className="rounded border border-white/30 p-2" onClick={onPreview}>{t("Voir mon avatar")}</button>
 <div className="mt-3 space-y-2 border-t border-white/20 pt-3"><h4>Avatar 3D animé · GLB</h4><label>Importer un personnage squelettique<input type="file" accept=".glb" disabled={busy} onChange={e=>{const f=e.target.files?.[0];if(f)void importModel(f);e.target.value="";}}/></label><small className="block">GLB autonome, textures intégrées, animations Idle et Walk sur place, +Y haut / +Z face. Les couleurs du modèle importé sont conservées. Run facultatif.</small><button type="button" disabled={!rigged||busy} onClick={()=>{generation.current++;engine.current?.clearImportedAvatar();setRigged(false);setMessage("Avatar procédural restauré.");}}>Revenir au personnage original</button><p role="status">{message}</p></div><small className="block">{rigged?"Modèle importé en mémoire ; à réimporter après rechargement.":t("Avatar procédural · sauvegardé sur cet appareil.")}</small></section>;
}
