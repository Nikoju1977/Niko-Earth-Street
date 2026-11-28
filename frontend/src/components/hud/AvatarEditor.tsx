import { useState } from "react";
import {defaultAvatar,loadAvatar,normalizeAvatar,saveAvatar,type AvatarProfile} from "@/viewer/avatarProfile";
import type {Engine} from "@/viewer/Engine";
import {useLanguage} from "@/lib/language";
const colors=[["skin","Peau"],["jacket","Veste"],["trousers","Pantalon"],["boots","Chaussures"],["hair","Cheveux"]] as const;
export default function AvatarEditor({engine,onPreview}:{engine:{current:Engine|null};onPreview:()=>void}){
 const [profile,setProfile]=useState(loadAvatar);
 const {t}=useLanguage();
 const [shoulder,setShoulder]=useState("right");
 function change(p:AvatarProfile){const next=normalizeAvatar(p);setProfile(next);saveAvatar(next);engine.current?.setAvatarProfile(next);}
 return <section className="niko-settings-section" data-testid="avatar-editor"><h3>{t("Créer mon avatar")}</h3>
 <div className="world-settings">{colors.map(([key,label])=><label key={key}>{t(label)} <input aria-label={t(label)} type="color" value={profile[key]} onChange={e=>change({...profile,[key]:e.target.value})}/></label>)}
 <label>{t("Coiffure")} <select value={profile.hairstyle} onChange={e=>change({...profile,hairstyle:e.target.value as AvatarProfile["hairstyle"]})}><option value="bald">{t("Chauve")}</option><option value="short">{t("Cheveux courts")}</option><option value="long">{t("Cheveux longs")}</option></select></label>
 <label>{t("Taille")} <input type="range" min="1.45" max="2.05" step=".01" value={profile.height} onChange={e=>change({...profile,height:Number(e.target.value)})}/><output>{profile.height.toFixed(2)} m</output></label>
 <label>{t("Morphologie")} <input type="range" min=".8" max="1.25" step=".01" value={profile.build} onChange={e=>change({...profile,build:Number(e.target.value)})}/></label><label>{t("Caméra épaule")} <select value={shoulder} onChange={e=>{const v=e.target.value;setShoulder(v);engine.current?.setWalkShoulder(v==="left" ? -.45 : v==="right" ? .45 : 0);}}><option value="left">{t("Gauche")}</option><option value="center">{t("Centre")}</option><option value="right">{t("Droite")}</option></select></label></div>
 <button type="button" className="rounded border border-white/30 p-2" onClick={()=>change({...defaultAvatar})}>{t("Réinitialiser")}</button>{" "}
 <button type="button" className="rounded border border-white/30 p-2" onClick={onPreview}>{t("Voir mon avatar")}</button>
 <small className="block">{t("Avatar procédural · sauvegardé sur cet appareil.")}</small></section>;
}
