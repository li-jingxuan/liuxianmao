import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { audioPath, here, plan, scorePath, source } from "./plan.mjs";

// 可独立执行，不会触发渲染或覆写任何文件。验收时间基准固定在本片规格，
// 以免渲染脚本改错速度或帧率后，测试也跟着变化、误报成功。
const ffmpeg = process.env.FFMPEG || "ffmpeg";
const rate = 48000,
  frames = 3228,
  length = 5164800;
const sampleAt = (tick) => Math.round((tick * 3000) / 58);
const f = (tick) => Math.round((tick * 30 * 60) / (58 * 960));
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const proof = JSON.parse(readFileSync(resolve(here, "proof.json")));
const sync = JSON.parse(readFileSync(scorePath));
const track = JSON.parse(readFileSync(source)).score.tracks[0];
const { sounds } = plan();
assert.equal(sha(readFileSync(source)), proof.source);
assert.equal(sync.bpm, 58);
assert.equal(sync.fps, 30);
assert.equal(sync.bars.length, 26);
assert.equal(f(26 * 3840), frames);
assert.equal((frames * rate) / 30, length);
assert.equal(sounds.length, 364);
assert.equal(sync.bars.flatMap((b) => b.beats).length, 319);
for (let i = 0; i < 26; i++) {
  const m = track.measures[i];
  assert.deepEqual(sync.bars[i], {
    measure: i + 1,
    frame: f(i * 3840),
    beats: m.beats.map(({ tick }) => ({ tick, frame: f(i * 3840 + tick) })),
  });
}

// 从 TAB 本身和当时生效的和弦指法独立复算音高。标为 x 的和弦音，以及写成
// 休止位置的整组扫弦或琶音，都要查指法。不能只数 notes，也不能用简谱替代吉他。
const expected = sounds.map((s) => {
  const m = track.measures[s.visitIndex];
  assert.equal(s.measureId, m.id);
  const beat = m.beats.find((b) => b.id === s.beatId);
  assert.equal(
    s.startTick,
    s.visitIndex * 3840 + beat.tick + s.onsetOffsetTicks,
  );
  const note = beat.notes.find((n) => n.id === s.noteId);
  if (s.noteId !== null) assert.equal(note.string, s.string);
  else
    assert(s.techniques.includes("strum") || s.techniques.includes("arpeggio"));
  const chord = m.chordSymbols
    .filter((c) => m.beats.find((b) => b.id === c.beatId).tick <= beat.tick)
    .at(-1)?.chord;
  const fret = Number.isInteger(note?.fret)
    ? note.fret
    : chord?.diagram.strings.find((v) => v.string === s.string)?.fret;
  assert(Number.isInteger(fret));
  assert.equal(
    s.midi,
    track.tuning.strings.find((v) => v.index === s.string).midi +
      fret +
      track.capo,
  );
  return [s, sampleAt(s.startTick), sampleAt(s.endTick)];
});
assert.equal(sha(JSON.stringify(expected)), proof.scheduled);
assert(!sounds.some((s) => s.startTick === 2400));
assert(!sounds.some((s) => s.startTick === 3840 + 2400));
console.log(
  "原谱 26 小节、319 个 TAB 拍点、364 个引擎声部的音高、排程和技巧核验通过",
);

// 无重采样、无声道转换，直接解出 24 位 PCM。额外读 FLAC 的 STREAMINFO，
// 区分文件自身的采样格式与解码器可输出的格式，防止把错误的声道数或采样率掩盖掉。
const file = readFileSync(audioPath);
assert.equal(file.toString("ascii", 0, 4), "fLaC");
assert.equal(file[4] & 127, 0);
const info = file.readBigUInt64BE(18);
assert.equal(Number(info >> 44n), rate);
assert.equal(Number((info >> 41n) & 7n) + 1, 2);
assert.equal(Number((info >> 36n) & 31n) + 1, 24);
assert.equal(Number(info & 0xfffffffffn), length);
const decoded = execFileSync(
  ffmpeg,
  ["-loglevel", "error", "-xerror", "-i", audioPath, "-f", "s24le", "pipe:1"],
  { maxBuffer: 48 * 1024 * 1024 },
);
assert.equal(decoded.length, length * 6);
assert.equal(sha(decoded), proof.pcm24);
const mono = new Float32Array(length);
let xx = 0,
  xy = 0,
  yy = 0,
  first = -1;
for (let i = 0; i < length; i++) {
  const l = decoded.readIntLE(6 * i, 3) / 8388608,
    r = decoded.readIntLE(6 * i + 3, 3) / 8388608;
  if (first < 0 && Math.max(Math.abs(l), Math.abs(r)) > 0.003) first = i;
  xx += l * l;
  yy += r * r;
  xy += l * r;
  mono[i] = (l + r) / 2;
}
const correlation = xy / Math.sqrt(xx * yy);
assert(correlation > 0.7 && correlation < 0.995);
assert(first >= 0 && first < rate / 60);
assert(decoded.subarray(0, 6).every((x) => x === 0));
assert(decoded.subarray(-6).every((x) => x === 0));
function rms(from, to) {
  let sum = 0;
  for (let i = from; i < to; i++) sum += mono[i] ** 2;
  return 10 * Math.log10(sum / (to - from));
}
const tail = [500, 400, 300, 200, 100].map((ms) =>
  rms(length - ms * 48, length - (ms - 100) * 48),
);
assert(tail[3] > -45 && tail[4] < -48 && rms(length - 480, length) < -85);
console.log(
  `48 kHz / 24 bit 双声道，${length} 点/声道，${frames} 帧，${length / rate} s，相关系数 ${correlation.toFixed(3)}`,
);
console.log(
  `起音越过 −50.46 dBFS 用时 ${(first / 48).toFixed(2)} ms，末 5 段 100 ms 单声道 RMS ${tail.map((x) => x.toFixed(1)).join(" / ")} dBFS`,
);

// 对解码波形做归一化互相关。各对在原谱上有相同起音，覆盖曲首、分解和弦、琶音、
// 扫弦直到末小节。允许力度与空间余响不同，在目标 ±10 ms 内逐样点搜索最佳位置。
function match(a, b) {
  const start = sampleAt(a),
    target = sampleAt(b);
  let best = -1,
    delay;
  for (let d = -480; d <= 480; d++) {
    let xy = 0,
      xx = 0,
      yy = 0;
    for (let j = 0; j < 3840; j += 4) {
      const x = mono[start + j],
        y = mono[target + d + j];
      xy += x * y;
      xx += x * x;
      yy += y * y;
    }
    const score = xy / Math.sqrt(xx * yy);
    if (score > best) {
      best = score;
      delay = d;
    }
  }
  return { best, delay };
}
const pairs = [
  [0, 4],
  [0, 8],
  [0, 12],
  [16, 18],
  [17, 19],
].map(([a, b]) => [a * 3840, b * 3840]);
for (const m of [24, 25]) pairs.push([m * 3840 + 960, m * 3840 + 3360]);
const markers = pairs.map(([a, b]) => match(a, b));
console.log(
  "重复起音的偏移量（采样点）与相关系数",
  markers.map((m) => [m.delay, m.best.toFixed(3)]),
);
assert(markers.every((m) => Math.abs(m.delay) <= 3 && m.best > 0.85));

// 与母带阶段分开测量交付文件，使用过采样真峰值，为后续视频有损编码留出余量。
const result = spawnSync(
  ffmpeg,
  [
    "-hide_banner",
    "-nostats",
    "-i",
    audioPath,
    "-af",
    "ebur128=peak=true:framelog=verbose",
    "-f",
    "null",
    "-",
  ],
  { encoding: "utf8" },
);
assert.equal(result.status, 0, result.stderr);
const lufs = Number(result.stderr.match(/I:\s+(-?[\d.]+) LUFS/)?.[1]);
const peak = Number(result.stderr.match(/Peak:\s+(-?[\d.]+) dBFS/)?.[1]);
const range = Number(result.stderr.match(/LRA:\s+([\d.]+) LU/)?.[1]);
assert(lufs >= -16 && lufs <= -14 && peak <= -1.4 && range > 1);
console.log(
  `${lufs} LUFS，${peak} dBTP，LRA ${range} LU，FLAC SHA-256 ${sha(file)}`,
);
