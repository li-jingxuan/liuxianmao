import { bpm, fps } from "./timing.json";

// 所有镜头都在同一条拍线上求值。每个起点单独取最近帧，分段渲染和拖动时间线都不累积误差。
export const frameAt = (beat: number) => Math.round((beat * fps * 60) / bpm);
export const mix = (from: number, to: number, u: number) =>
  from + (to - from) * u;
export function ease(beat: number, from: number, to: number) {
  const t = Math.min(1, Math.max(0, (beat - from) / (to - from)));
  return t * t * t * (10 + t * (6 * t - 15));
}
// 有限宽度的脉冲在区间之外严格为零，不改变邻近的定版构图。
export const pulse = (beat: number, center: number, width: number) =>
  1 - ease(Math.abs(beat - center), 0, width);
