export const PSY_PRESETS=["goa-sunrise","psy-forest","fullon-neon","dark-psy","cosmic-mandala"] as const;
export type PsyPreset=typeof PSY_PRESETS[number];
export type Spectrum={bass:number;mids:number;highs:number;energy:number};
export const quietSpectrum=():Spectrum=>({bass:0,mids:0,highs:0,energy:0});
export const unit=(x:number)=>Number.isFinite(x)?Math.max(0,Math.min(1,x)):0;
export function spectrum(data:Uint8Array,rate:number,fft:number):Spectrum{
 if(!Number.isFinite(rate)||rate<=0||!Number.isFinite(fft)||fft<=0||!data.length)return quietSpectrum();
 const band=(a:number,b:number)=>{const lo=Math.max(1,Math.ceil(a*fft/rate)),hi=Math.min(data.length-1,Math.ceil(b*fft/rate)-1);let sum=0;for(let i=lo;i<=hi;i++)sum+=data[i];return hi>=lo?sum/(hi-lo+1)/255:0;};
 const bass=band(35,160),mids=band(160,2200),highs=band(2200,12000);return {bass,mids,highs,energy:unit(.55*bass+.30*mids+.15*highs)};
}
export function normalizeSpectrum(s:Spectrum):Spectrum{return {bass:unit(s.bass),mids:unit(s.mids),highs:unit(s.highs),energy:unit(s.energy)};}
export function normalizePreset(p:unknown):PsyPreset{return PSY_PRESETS.includes(p as PsyPreset)?p as PsyPreset:"cosmic-mandala";}
