import { useSyncExternalStore } from "react";
import { languages, resolveLanguage, translate, rtl, type Language } from "./locales";
const storageKey="niko-language-v2";
function initial(): Language {
 try { const saved=localStorage.getItem(storageKey); if(saved)return resolveLanguage(saved); } catch {}
 // French is the product default; another language is an explicit user choice.
 return "fr";
}
let current=initial();
const subscribers=new Set<()=>void>();
function subscribe(listener:()=>void){subscribers.add(listener);return()=>{subscribers.delete(listener);};}
function snapshot(){return current;}
function updateDocument(){if(typeof document!=="undefined")document.documentElement.lang=current;}
updateDocument();
export function setLanguage(value:string){
 const next=resolveLanguage(value);if(next===current)return;
 current=next;try{localStorage.setItem(storageKey,next);}catch{}updateDocument();
 for(const cb of subscribers)cb();
}
export function useLanguage(){
 const language=useSyncExternalStore(subscribe,snapshot,()=>"fr" as Language);
 return {language,t:(source:string)=>translate(language,source),rtl:rtl(language)};
}
const names:Record<Language,string>={fr:"Français",en:"English",es:"Español",de:"Deutsch",it:"Italiano",pt:"Português",nl:"Nederlands",pl:"Polski",cs:"Čeština",ru:"Русский",uk:"Українська",tr:"Türkçe",ar:"العربية",he:"עברית",hi:"हिन्दी",zh:"中文",ja:"日本語",ko:"한국어"};
export function LanguageSelect(){
 const {language,t,rtl:isRTL}=useLanguage();
 return <label dir={isRTL?"rtl":"ltr"} className="inline-flex max-w-full items-center gap-2 rounded-lg border border-slate-500/60 bg-slate-950/85 px-3 py-2 text-sm text-slate-100">
  <span>{t("Langue")}</span><select data-testid="niko-language" aria-label={t("Langue")} className="max-w-[12rem] rounded bg-slate-900 p-1 text-slate-100" value={language} onChange={e=>setLanguage(e.target.value)}>
   {languages.map(code=><option key={code} value={code} lang={code} dir={rtl(code)?"rtl":"ltr"}>{names[code]}</option>)}
  </select>
 </label>;
}
