/** Hysteresis-based quality control, inspired by Open World's RenderQuality.
 * Uses RAUS's existing five levels so telemetry and shadow policy remain compatible.
 */
export interface QualityState { level: number; slow: number; fast: number }
export function nextQuality(s: QualityState, fps: number, active = true): QualityState {
  s={level:Number.isFinite(s.level)?Math.max(0,Math.min(4,Math.round(s.level))):0,slow:Number.isFinite(s.slow)?Math.max(0,Math.min(2,Math.floor(s.slow))):0,fast:Number.isFinite(s.fast)?Math.max(0,Math.min(6,Math.floor(s.fast))):0};
  if (!active || !Number.isFinite(fps) || fps <= 0) return {level: s.level, slow: 0, fast: 0};
  const slow = fps < 40 ? s.slow + 1 : 0;
  const fast = fps >= 55 ? s.fast + 1 : 0;
  if (slow >= 2 && s.level < 4) return {level: s.level + 1, slow: 0, fast: 0};
  if (fast >= 6 && s.level > 0) return {level: s.level - 1, slow: 0, fast: 0};
  return {level: s.level, slow: Math.min(slow, 2), fast: Math.min(fast, 6)};
}

export type FrameWindow={start:number;frames:number};
export function sampleFrame(state:FrameWindow,now:number,active:boolean):{window:FrameWindow;fps:number|null}{
 if(!active||!Number.isFinite(now)||now<0)return {window:{start:-1,frames:0},fps:null};
 const elapsed=now-state.start;
 if(!Number.isSafeInteger(state.frames)||state.frames<0||state.start<0||!Number.isFinite(elapsed)||elapsed<0||elapsed>3000)return {window:{start:now,frames:1},fps:null};
 const frames=state.frames+1;
 if(elapsed<1000)return {window:{start:state.start,frames},fps:null};
 return {window:{start:now,frames:0},fps:Math.round(frames*1000/elapsed)};
}

/** Yield at least one display interval after a costly render, so input/layout
 * can make progress instead of submitting another frame immediately. */
export function renderRestMs(costMs:number, menuOpen=false):number {
 if (!Number.isFinite(costMs)||costMs<0)return 0;
 // While a panel is open, favor DOM input over background 3D updates.
 // Expensive frames receive a longer but bounded rest to let pointer/layout work run.
 if(menuOpen)return Math.max(100,Math.min(1000,Math.ceil(costMs*2)));
 if(costMs>=250)return Math.min(300,Math.ceil(costMs/2));
 return costMs>=40?Math.min(96,Math.ceil(costMs/3)):0;
}

/** Preserve the existing deadline while allowing the DOM to commit mode/menu changes. */
export function interactionRenderDeadline(current:number,now:number):number {
 return Math.max(current,now+120);
}
