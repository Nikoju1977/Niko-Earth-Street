/** Hysteresis-based quality control, inspired by Open World's RenderQuality.
 * Uses RAUS's existing five levels so telemetry and shadow policy remain compatible.
 */
export interface QualityState { level: number; slow: number; fast: number }
export function nextQuality(s: QualityState, fps: number, active = true): QualityState {
  if (!active || !Number.isFinite(fps) || fps <= 0) return {level: s.level, slow: 0, fast: 0};
  const slow = fps < 40 ? s.slow + 1 : 0;
  const fast = fps >= 55 ? s.fast + 1 : 0;
  if (slow >= 2 && s.level < 4) return {level: s.level + 1, slow: 0, fast: 0};
  if (fast >= 6 && s.level > 0) return {level: s.level - 1, slow: 0, fast: 0};
  return {level: s.level, slow: Math.min(slow, 2), fast: Math.min(fast, 6)};
}
