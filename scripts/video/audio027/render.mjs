// 在仓库根目录运行 node scripts/video/audio027/render.mjs 。可用 FFMPEG 指定完整的 FFmpeg。
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { openBrowser } from "@remotion/renderer";
import { build } from "esbuild";

const here = dirname(fileURLToPath(import.meta.url));
process.chdir(resolve(here, ".."));
const ffmpeg = process.env.FFMPEG || "ffmpeg";
const { bpm, fps, bars } = JSON.parse(
  readFileSync("src/req027/timing.json", "utf8"),
);
const rate = 48000;
const frames = Math.round(((bars.length * 4 * 60) / bpm) * fps);
const length = (frames * rate) / fps;
// 片尾四小节重现前奏。独立核对顺序，保证重点镜头使用约定的原谱小节。
assert.deepEqual([bpm, fps, frames], [58, 30, 2979]);
assert.deepEqual(bars, [
  ...Array.from({ length: 16 }, (_, i) => i + 1),
  5,
  6,
  7,
  8,
  1,
  2,
  3,
  4,
]);

async function guitar() {
  // 在内存中打包原工程源码，直接绑定同一份播放计划，避免依赖本地编译产物。
  const bundle = await build({
    entryPoints: [join(here, "offline.mjs")],
    write: false,
    bundle: true,
    globalName: "guitar027",
    alias: {
      "@liuxianmao/lxm-editor": resolve(
        "../../packages/lxm-editor/src/core/playback/plan.ts",
      ),
    },
  });
  const dir = "../../apps/website/public/assets/audio/meta-steel-guitar-v1/ogg";
  const ogg = Object.fromEntries(
    readdirSync(dir)
      .filter((f) => f.endsWith(".ogg"))
      .map((f) => [f.slice(0, -4), readFileSync(join(dir, f), "base64")]),
  );
  const browser = await openBrowser("chrome");
  try {
    const page = await browser.newPage({
      context: () => null,
      logLevel: "error",
      indent: false,
      pageIndex: 0,
      onBrowserLog: null,
      onLog: () => {},
    });
    await page.evaluate(bundle.outputFiles[0].text);
    const result = await page.evaluate((args) => guitar027.render(args), {
      rate,
      length,
      ogg,
    });
    // BPM 按引擎排程中的实际小节间隔反算。向整帧取整的差值只留在片尾，绝不伸缩原谱。
    const measured = (bars.length * 4 * 60) / result.duration;
    assert.ok(Math.abs(measured - bpm) < 1e-8);
    result.onsets.forEach((s, i) =>
      assert.ok(Math.abs(s - (i * 4 * 60) / bpm) < 1 / rate),
    );
    console.log(
      `${bars.join(" → ")}，${result.sounds} 个发声事件与原谱一致，4/4，${measured.toFixed(3)} BPM`,
    );
    const pcm = Buffer.from(result.pcm, "base64");
    assert.equal(pcm.length, length * 2 * 4);
    return pcm;
  } finally {
    await browser.close({ silent: true });
  }
}

function run(input, args) {
  const result = spawnSync(ffmpeg, ["-hide_banner", "-nostats", ...args], {
    input,
    maxBuffer: 96 * 1024 ** 2,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr.toString());
  return result;
}

const raw = ["-f", "f32le", "-ar", String(rate), "-ac", "2", "-i", "pipe:0"];
const encoded = ["-f", "flac", "-i", "pipe:0"];
function meter(input, format) {
  // loudnorm 只读入站测量值。实际母带使用固定增益，保留轻重音和各段之间的动态。
  const log = run(input, [
    ...format,
    "-af",
    "loudnorm=print_format=json",
    "-f",
    "null",
    "-",
  ]).stderr.toString();
  const data = JSON.parse(
    log.slice(log.lastIndexOf("{"), log.lastIndexOf("}") + 1),
  );
  return {
    lufs: Number(data.input_i),
    peak: Number(data.input_tp),
    range: Number(data.input_lra),
  };
}

const pcm = await guitar();
// 轻削低中频共鸣，提亮拨弦细节。末和弦的前一拍完整保留，后一拍平滑衰减到静音。
const effects = [
  "highpass=f=56",
  "equalizer=f=245:t=q:w=1:g=-1.4",
  "treble=f=4900:g=1.7",
  "acompressor=threshold=0.085:ratio=1.8:attack=12:release=165:knee=3:detection=rms",
  `afade=t=out:ss=${length - rate}:ns=${rate - 1920}:curve=hsin`,
];
const mix = run(pcm, [
  ...raw,
  "-af",
  effects.join(","),
  "-f",
  "f32le",
  "-",
]).stdout;
const target = -16;
const before = meter(mix, raw);
const gain = target - before.lufs;
console.log(
  `混音 ${before.lufs} LUFS，${before.peak} dBTP，母带增益 ${gain.toFixed(2)} dB`,
);
const master = `volume=${gain.toFixed(3)}dB,alimiter=limit=0.80:attack=5:release=90:level=false:latency=true`;
// FFmpeg 需要可回写的文件才能补全 FLAC 头中的总采样数和校验码。
const staging = join(here, `master-${process.pid}.flac`);
let flac;
try {
  run(mix, [
    ...raw,
    "-af",
    master,
    "-sample_fmt",
    "s32",
    "-c:a",
    "flac",
    staging,
  ]);
  flac = readFileSync(staging);
} finally {
  rmSync(staging, { force: true });
}

// 检查 FLAC 的 STREAMINFO 和实际解码长度，确保压限前瞻已补偿，末尾没有残留或爆音。
const info = flac.readUInt32BE(18);
assert.equal(info >>> 12, rate);
assert.equal(((info >>> 9) & 7) + 1, 2);
assert.equal(((info >>> 4) & 31) + 1, 24);
assert.equal(flac.readUInt32BE(22), length);
const decoded = run(flac, [...encoded, "-f", "s32le", "-"]).stdout;
assert.equal(decoded.length, length * 2 * 4);
assert.ok(
  decoded.subarray(-rate * 0.03 * 2 * 4).every((v) => v === 0),
  "片尾未完全静音",
);
const after = meter(flac, encoded);
console.log(
  `${frames} 帧，${(length / rate).toFixed(6)} 秒，${length} 采样/声道，48 kHz 24 bit 立体声`,
);
console.log(
  `成品 ${after.lufs} LUFS，${after.peak} dBTP，响度范围 ${after.range} LU`,
);
assert.ok(
  Math.abs(after.lufs - target) <= 0.3 && after.peak <= -1,
  "母带响度或真峰值超标",
);
mkdirSync("public/req027", { recursive: true });
writeFileSync("public/req027/ideal.flac", flac);
