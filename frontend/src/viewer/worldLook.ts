// Original RAUS visual profiles; no third-party game assets.
export type WorldLook = 'natural' | 'cinema' | 'coastal';
export const WORLD_LOOKS: Record<WorldLook, { label: string; exposure: number; sun: number; ambient: number; tint: string; tintMix: number }> = {
  natural: {label:'Naturel', exposure:1, sun:1, ambient:1, tint:'#ffffff', tintMix:0},
  cinema: {label:'Cinéma immersif', exposure:0.96, sun:1.14, ambient:0.79, tint:'#c3e1f4', tintMix:0.10},
  coastal: {label:'Riviera', exposure:1.06, sun:1.04, ambient:0.97, tint:'#9edbdc', tintMix:0.17},
};
