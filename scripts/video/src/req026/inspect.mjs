/**
 * 从交付 MP4 反查规格、音画同步和巡谱位置。无需另装 FFmpeg，使用 Remotion 随平台安装的版本。
 * 必须读取编码后的文件。只检查源数据无法发现 AAC 起点偏移、图层整体错位或翻页晚一帧。
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url),
  here = dirname(fileURLToPath(import.meta.url));
const score = require("./score.json"),
  layout = require("./layout.json");
const folder = resolve(here, "../../../../docs/v1/v1.2/REQ-026-六线猫宣传片");
const movie = resolve(folder, "六线猫-从写谱到弹唱.mp4"),
  pics = resolve(folder, "验收图");
const sound = resolve(here, "../../public/req026/ideal.flac");
const suffix = process.platform === "win32" ? ".exe" : "";
const dir = dirname(
  require.resolve(
    `@remotion/compositor-${process.platform}-${process.arch}/package.json`,
  ),
);
const run = (tool, args) =>
  execFileSync(resolve(dir, tool + suffix), ["-v", "error", ...args], {
    cwd: dir,
    env: { ...process.env, DYLD_LIBRARY_PATH: dir, LD_LIBRARY_PATH: dir },
    maxBuffer: 64 * 1024 ** 2,
  });
const probe = JSON.parse(
  run("ffprobe", [
    "-show_entries",
    "format=duration,size:stream=codec_type,codec_name,width,height,pix_fmt,r_frame_rate,nb_frames,sample_rate,start_time,duration,channels",
    "-of",
    "json",
    movie,
  ]),
);
const [v, a] = probe.streams;
assert.deepEqual(
  [v.codec_name, v.width, v.height, v.pix_fmt, v.r_frame_rate, v.nb_frames],
  ["h264", 1920, 1080, "yuv420p", "30/1", "3228"],
);
assert.deepEqual(
  [a.codec_name, a.sample_rate, a.channels],
  ["aac", "48000", 2],
);
for (const stream of [v, a]) {
  assert.equal(+stream.start_time, 0);
  assert.equal(+stream.duration, 107.6);
}

// 抽取头、中、尾各一秒解码波形，逐样本比对与 FLAC 的零延迟相关系数。
// 逐窗比对可以同时发现整体偏移和随时长累积的漂移。去掉 WAV 容器头，避免元数据误差。
function pcm(path) {
  const data = run("ffmpeg", [
    "-i",
    path,
    "-map",
    "0:a:0",
    "-c:a",
    "pcm_s16le",
    "-ac",
    "1",
    "-f",
    "wav",
    "pipe:1",
  ]);
  return data.subarray(data.indexOf("data") + 8);
}
const original = pcm(sound),
  encoded = pcm(movie);
const correlations = [0, 66.2, 74.5, 106.5].map((second) => {
  const start = Math.round(second * 48000);
  let xy = 0,
    xx = 0,
    yy = 0;
  for (let i = start; i < start + 48000; i++) {
    const x = original.readInt16LE(2 * i),
      y = encoded.readInt16LE(2 * i);
    xy += x * y;
    xx += x * x;
    yy += y * y;
  }
  const r = xy / Math.sqrt(xx * yy);
  assert(r > 0.99, `第 ${second} 秒音频与原曲不符：${r}`);
  return { second, r };
});

// 以帧号定位，向下舍入到微秒，防止向上跨过目标时间戳。准确寻址时 FFmpeg 会从前一个关键帧解码。
const extract = (f, png) =>
  run("ffmpeg", [
    "-ss",
    String(Math.floor((f * 1e6) / 30) / 1e6),
    "-i",
    movie,
    "-frames:v",
    "1",
    "-pix_fmt",
    "rgb24",
    "-c:v",
    png ? "png" : "rawvideo",
    "-f",
    "image2pipe",
    "pipe:1",
  ]);
const cursors = [];
for (const bar of score.bars.slice(16, 20)) {
  const info = layout[bar.measure],
    first = bar.measure < 19;
  assert.equal(info.xs.length, bar.beats.length);
  for (const [j, beat] of bar.beats.entries()) {
    assert.equal(
      beat.frame,
      Math.round(((bar.measure - 1 + beat.tick / 3840) * 7200) / 58),
    );
    const expected =
      171 + ((info.xs[j] - (first ? 579 : 128)) * 1578) / (first ? 428 : 440);
    const pixels = extract(beat.frame, false);
    assert.equal(pixels.length, 1920 * 1080 * 3);
    // 顶部蓝点在和弦图下方。沿水平方向搜索饱和蓝区域，避免把音符黑线误判为位置指示器。
    let sum = 0,
      count = 0;
    for (let y = 390; y < 410; y++)
      for (let x = 172; x < 1749; x++) {
        const p = 3 * (1920 * y + x);
        if (pixels[p + 2] - pixels[p] > 115 && pixels[p + 2] > 167) {
          sum += x;
          count++;
        }
      }
    const measured = sum / count,
      delta = Math.abs(measured - expected);
    assert(
      delta < 3,
      `第 ${beat.frame} 帧预期 ${expected}，检测到 ${measured}`,
    );
    cursors.push({ measure: bar.measure, ...beat, expected, measured, delta });
  }
}
assert.equal(cursors.length, 56);
mkdirSync(pics, { recursive: true });
const frames = [
  24, 101, 304, 475, 603, 900, 1136, 1212, 1420, 1583, 1671, 1799, 2011, 2189,
  2291, 2428, 2527, 2598, 2684, 2940, 3021, 3210,
];
for (const f of frames)
  writeFileSync(
    resolve(pics, `${String(f).padStart(4, "0")}.png`),
    extract(f, true),
  );
const summary = {
  sha256: createHash("sha256").update(readFileSync(movie)).digest("hex"),
  probe,
  correlations,
  frames,
  cursorCount: cursors.length,
  maxErrorPx: Math.max(...cursors.map((c) => c.delta)),
};
writeFileSync(
  resolve(folder, "验收数据.json"),
  JSON.stringify({ ...summary, cursors }, null, 2) + "\n",
);
console.log(JSON.stringify(summary, null, 2));
