// Original RAUS visual profiles; no third-party game assets.
export type WorldLook = 'natural' | 'cinema' | 'coastal';
export const WORLD_LOOKS: Record<WorldLook, { label: string; exposure: number; sun: number; ambient: number; tint: string; tintMix: number }> = {
  natural: {label:'Naturel', exposure:1, sun:1, ambient:1, tint:'#ffffff', tintMix:0},
  cinema: {label:'Cinéma immersif', exposure:0.96, sun:1.14, ambient:0.79, tint:'#c3e1f4', tintMix:0.10},
  coastal: {label:'Riviera', exposure:1.06, sun:1.04, ambient:0.97, tint:'#9edbdc', tintMix:0.17},
};

// Scene-specific exposure is isolated from the changing outdoor weather.
export const SCENE_EXPOSURE={garage:1.04,stadium:1.0,interior:1.0} as const;
export function withSceneExposure<T>(renderer:{toneMappingExposure:number},scene:keyof typeof SCENE_EXPOSURE,render:()=>T):T{
 const previous=renderer.toneMappingExposure;
 renderer.toneMappingExposure=SCENE_EXPOSURE[scene];
 try{return render();}finally{renderer.toneMappingExposure=previous;}
}

// A small, cool fill preserves silhouettes under cloud and rain without turning night into day.
export function nightReadability(lantern: number) {
 const blend = lantern >= 5 ? 1 : Math.max(0, (lantern - 3.2) / 1.8);
 return {blend, ambientFloor: 0.58 * blend};
}
