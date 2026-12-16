// Verify the encoded file directly, without transport events or a browser.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const file = fileURLToPath(new URL("../public/ideal-58.flac", import.meta.url));
const ffmpeg = process.env.FFMPEG || "ffmpeg";
const rate = 48000,
  length = (3352 * rate) / 30;
const at = (beat) => Math.round((beat * 60 * rate) / 58);
const decoded = execFileSync(
  ffmpeg,
  ["-loglevel", "error", "-i", file, "-f", "s16le", "-"],
  { maxBuffer: 32 * 1024 * 1024 },
);
assert.equal(decoded.length, length * 4);
const pcm = new Int16Array(
  decoded.buffer,
  decoded.byteOffset,
  decoded.length / 2,
);
const mono = Float32Array.from(
  { length },
  (_, i) => (pcm[2 * i] + pcm[2 * i + 1]) / 65536,
);
const start = mono.findIndex((x) => Math.abs(x) > 0.003);
assert(mono.findIndex((x) => x !== 0) === 0 && mono.at(-1) === 0);
assert(start >= 0 && start < rate / 60);
let jump = 0;
for (let m = 1; m < 27; m++) {
  for (const i of [2 * at(4 * m), 2 * at(4 * m) + 1])
    jump = Math.max(jump, Math.abs(pcm[i] - pcm[i - 2]));
}
assert(jump < 32768 / 100);
console.log(
  `${length} samples/channel, ${length / rate} s, first sample above -50.5 dBFS: ${start}`,
);
console.log(
  `Maximum bar-boundary step: ${(20 * Math.log10(jump / 32768)).toFixed(1)} dBFS`,
);

// Locate recurring guitar attacks in the decoded waveform within ±10 ms.
function match(reference, beat) {
  let best = -1,
    sample;
  for (let i = at(beat) - 480; i <= at(beat) + 480; i++) {
    let xy = 0,
      xx = 0,
      yy = 0;
    for (let k = 0; k < 3900; k += 4) {
      const x = mono[reference + k],
        y = mono[i + k];
      xy += x * y;
      xx += x * x;
      yy += y * y;
    }
    const correlation = xy / Math.sqrt(xx * yy);
    if (correlation > best) {
      best = correlation;
      sample = i;
    }
  }
  return { best, sample };
}
for (const m of [1, 5, 6, 10, 12, 16, 20, 24]) {
  const { best, sample } = match(0, 4 * m);
  assert(best > 0.95 && Math.abs(sample - at(4 * m)) <= 2);
  if (m === 24)
    console.log(
      `Measured over 96 beats: ${((96 * 60 * rate) / sample).toFixed(5)} BPM`,
    );
}
assert(match(at(6.5), 2.5).best < 0.3);
for (const m of [1, 6, 24]) {
  const beat = 4 * m + 2.5;
  const { best, sample } = match(at(6.5), beat);
  assert(best > 0.98 && Math.abs(sample - at(beat)) <= 2);
  console.log(`Bar ${m}, extra note at ${(sample / rate).toFixed(6)} s`);
}
const stats = spawnSync(
  ffmpeg,
  [
    "-hide_banner",
    "-i",
    file,
    "-af",
    "ebur128=peak=sample+true:framelog=verbose",
    "-f",
    "null",
    "-",
  ],
  { encoding: "utf8" },
);
assert.equal(stats.status, 0, stats.stderr);
assert.match(stats.stderr, /48000 Hz, stereo, s16/);
console.log(stats.stderr.split("Summary:").at(-1).split("[out#")[0].trim());
