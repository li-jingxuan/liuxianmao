// 针对最终交付文件做回归检查。比较基准是用户确认的 14 张原图，校验时不能重新生成或覆盖它们。
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { RenderInternals } from "@remotion/renderer";

const here = dirname(fileURLToPath(import.meta.url));
const json = (name) => JSON.parse(readFileSync(resolve(here, name), "utf8"));
const keys = json("keys.json");
const { bars, bpm, fps } = json("timing.json");
const dir = resolve(here, "../../../../docs/v1/v1.2/REQ-027-理想");
const film = resolve(dir, "六线猫-理想.mp4");
const frameAt = (beat) => Math.round((beat * fps * 60) / bpm);
const frames = frameAt(bars.length * 4);
assert.deepEqual([keys.length, bpm, fps, frames], [14, 58, 30, 2979]);

// 使用 Remotion 当前平台自带的二进制，动态库随它放在一起，所有输入文件传绝对路径。
function run(type, args) {
  const exe = RenderInternals.getExecutablePath({
    type,
    indent: false,
    logLevel: "error",
  });
  return execFileSync(exe, ["-v", "error", ...args], {
    cwd: dirname(exe),
    maxBuffer: 12 * 1024 ** 2,
  });
}
const { streams } = JSON.parse(
  run("ffprobe", ["-show_streams", "-of", "json", film]),
);
const [video, audio] = streams;
assert.equal(streams.length, 2);
assert.deepEqual(
  [
    video.codec_name,
    video.width,
    video.height,
    video.pix_fmt,
    video.r_frame_rate,
    +video.nb_frames,
  ],
  ["h264", 1920, 1080, "yuv420p", `${fps}/1`, frames],
);
assert.deepEqual(
  [audio.codec_name, +audio.sample_rate, audio.channels],
  ["aac", 48000, 2],
);
for (const s of streams)
  assert.deepEqual([+s.start_time, +s.duration], [0, frames / fps]);
console.log(
  `1920 × 1080，${fps} fps，${frames} 帧，音画均为 ${frames / fps} 秒`,
);

// 时间戳向下截到微秒，防止寻址取到下一帧。H.264 与 JPEG 有损压缩，成片用 RGB 通道平均绝对误差判断。
function image(path, frame) {
  const seek =
    frame === undefined
      ? []
      : ["-ss", String(Math.floor((frame * 1e6) / fps) / 1e6)];
  const data = run("ffmpeg", [
    ...seek,
    "-i",
    path,
    "-frames:v",
    "1",
    "-pix_fmt",
    "rgb24",
    "-c:v",
    "rawvideo",
    "-f",
    "image2pipe",
    "pipe:1",
  ]);
  assert.equal(data.length, 1920 * 1080 * 3);
  return data;
}
for (const [i, [beat, name]] of keys.entries()) {
  const frame = frameAt(beat);
  const ref = image(
    resolve(dir, `关键帧/element-${String(i).padStart(2, "0")}.jpeg`),
  );
  const actual = image(film, frame);
  let total = 0;
  for (let j = 0; j < ref.length; j++) total += Math.abs(ref[j] - actual[j]);
  const mae = total / ref.length;
  console.log(`${frame} ${name}　${mae.toFixed(3)} / 255`);
  assert.ok(mae < 5, `成片第 ${frame} 帧与确认稿差异过大`);
}
execFileSync(
  process.execPath,
  [resolve(here, "../../audio027/check.mjs"), film],
  { stdio: "inherit" },
);
