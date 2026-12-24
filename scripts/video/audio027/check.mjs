// 验收导出的 MP4。直接对比解码波形，防止母带正确但封装后前置静音或尾段漂移。
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { RenderInternals } from "@remotion/renderer";
import assert from "node:assert/strict";

const file = (path) => fileURLToPath(new URL(path, import.meta.url));
const { bars, bpm, fps } = JSON.parse(
  readFileSync(file("../src/req027/timing.json"), "utf8"),
);
const rate = 48000;
const samplesAt = (i) => Math.round((i * 4 * 60 * rate) / bpm);
const length = (Math.round((bars.length * 4 * 60 * fps) / bpm) * rate) / fps;
const ffmpeg =
  process.env.FFMPEG ||
  RenderInternals.getExecutablePath({
    type: "ffmpeg",
    indent: false,
    logLevel: "error",
  });
function mono(path) {
  // Remotion 附带的 FFmpeg 不包含 f32le 裸流封装，改走 WAV，跳过包含元数据的可变长文件头。
  const wav = execFileSync(
    ffmpeg,
    [
      "-loglevel",
      "error",
      "-i",
      resolve(path),
      "-vn",
      "-ar",
      String(rate),
      "-ac",
      "1",
      "-c:a",
      "pcm_s16le",
      "-f",
      "wav",
      "-",
    ],
    {
      cwd: process.env.FFMPEG ? undefined : dirname(ffmpeg),
      maxBuffer: 32 * 1024 * 1024,
    },
  );
  const header = wav.indexOf("data");
  assert.ok(header >= 12, "未找到 WAV 音频数据");
  const pcm = wav.subarray(header + 8);
  return new Int16Array(pcm.buffer, pcm.byteOffset, pcm.length / 2);
}
const master = mono(file("../public/req027/ideal.flac"));
assert.ok(process.argv[2], "校验时请传入已渲染的 MP4 路径");
const film = mono(process.argv[2]);
assert.equal(master.length, length);
// AAC 结尾按数据包对齐，允许补齐少于一帧的尾部静音，绝不通过伸缩修正速度。
assert.ok(Math.abs(film.length - length) < rate / fps, "视频音轨长度异常");
const offsets = bars.map((bar, i) => {
  const start = samplesAt(i) + rate * 0.03;
  let best = -1,
    offset = 0;
  for (let shift = -1200; shift <= 1200; shift++) {
    let xy = 0,
      xx = 0,
      yy = 0;
    for (let j = start; j < start + 4800; j += 4) {
      const x = master[j],
        y = film[j + shift];
      xy += x * y;
      xx += x * x;
      yy += y * y;
    }
    const correlation = xy / Math.sqrt(xx * yy);
    if (correlation > best) {
      best = correlation;
      offset = shift;
    }
  }
  assert.ok(
    best > 0.95 && Math.abs(offset) < rate / fps / 2,
    `原谱第 ${bar} 小节和母带不符，相关系数 ${best}，偏移 ${offset} 采样`,
  );
  return offset;
});
console.log(
  `已核对 ${bars.length} 个小节，最大偏移 ${Math.max(...offsets.map(Math.abs))} 采样`,
);
