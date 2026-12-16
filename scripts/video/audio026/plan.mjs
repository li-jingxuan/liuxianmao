import assert from "node:assert/strict";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildSync } from "esbuild";

export const here = fileURLToPath(new URL(".", import.meta.url));
export const video = resolve(here, "..");
export const root = resolve(video, "../..");
export const scorePath = resolve(video, "src/req026/score.json");
export const audioPath = resolve(video, "public/req026/ideal.flac");
export const editor = resolve(root, "packages/lxm-editor/src/public.ts");
export const source = resolve(
  root,
  "packages/lxm-editor/example/ideal-score.lxm.json",
);
export const catalog = resolve(
  root,
  "apps/website/public/assets/chords/catalog-2026.11.11.2.json",
);
export const bpm = 58,
  fps = 30,
  rate = 48000,
  count = 26,
  barTicks = 3840;
export const frame = (tick) => Math.round((tick * 60 * fps) / (960 * bpm));
export const frames = frame(count * barTicks);
export const length = (frames * rate) / fps;

// 单次调用产品的播放规划器，保留它对反复、跳转、连音、扫弦及和弦指法的全部解释。
// 从曲首按访问顺序取前 26 个完整小节。不能先切原谱，切片会破坏跨小节记号的引用。
export function plan() {
  const module = {};
  const code = buildSync({
    entryPoints: [editor],
    bundle: true,
    write: false,
    platform: "node",
    format: "cjs",
  }).outputFiles[0].text;
  new Function("module", code)(module);
  const doc = JSON.parse(readFileSync(source, "utf8"));
  const chordCatalog = JSON.parse(readFileSync(catalog, "utf8"));
  const p = module.exports.createPlaybackPlan(doc, { bpm, chordCatalog });
  assert.deepEqual(p.warnings, []);
  const visits = p.visits.slice(0, count);
  assert.equal(visits.length, count);
  const bars = visits.map(
    ({ visitIndex, measureIndex, measureId, startTick, endTick }, index) => {
      const m = doc.score.tracks[0].measures[measureIndex];
      assert.equal(m.id, measureId);
      assert.deepEqual(m.timeSignature, { numerator: 4, denominator: 4 });
      assert.equal(startTick, index * barTicks);
      assert.equal(endTick, startTick + barTicks);
      // 谱面有扫弦、休止与连线，一处 TAB 拍点可以对应零、一或多个发声事件。
      // 光标走谱由 beats 驱动。每处都把绝对 tick 换算一次，避免舍入误差逐拍累积。
      const beats = p.beats
        .filter((b) => b.visitIndex === visitIndex)
        .map((b) => ({
          tick: b.startTick - startTick,
          frame: frame(b.startTick),
        }));
      assert.deepEqual(
        beats.map((b) => b.tick),
        m.beats.map((b) => b.tick),
      );
      return { measure: measureIndex + 1, frame: frame(startTick), beats };
    },
  );
  const sounds = p.sounds.filter((s) => s.visitIndex < count);
  assert(
    sounds.every(
      (s) =>
        s.startTick >= 0 &&
        s.startTick < s.endTick &&
        s.endTick <= count * barTicks,
    ),
  );
  return { sync: { bpm, fps, bars }, sounds };
}

// 单独生成对帧表即可开始排片，渲染和验收共用同一组绝对时间基准。
if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const { sync, sounds } = plan();
  mkdirSync(dirname(scorePath), { recursive: true });
  writeFileSync(scorePath, JSON.stringify(sync, null, 2) + "\n");
  console.log(
    sync.bars.map((b) => `${b.measure}@${b.frame}`).join(" "),
    `\n${sounds.length} 个发声事件，${frames} 帧，${length} 个采样点/声道`,
  );
}
