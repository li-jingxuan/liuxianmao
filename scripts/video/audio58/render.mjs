// Run with Node and a full FFmpeg build (FFMPEG=/path/to/ffmpeg).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
} from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { openBrowser } from "@remotion/renderer";
import { buildSync } from "esbuild";

const here = fileURLToPath(new URL(".", import.meta.url));
process.chdir(resolve(here, "..")); // Use this project's cached Remotion browser.
const bpm = 58,
  rate = 48000,
  fps = 30;
const frame = (bar) => Math.round((bar * 7200) / bpm);
const length = (frame(27) * rate) / fps;
const at = (beat) => Math.round((beat * 60 * rate) / bpm);
assert.equal(length, 5363200);

async function guitar() {
  const { outputFiles } = buildSync({
    entryPoints: [join(here, "guitar.js")],
    bundle: true,
    write: false,
    globalName: "guitar58",
    alias: {
      "@liuxianmao/lxm-editor": resolve(
        "../../packages/lxm-editor/src/public.ts",
      ),
    },
  });
  const dir = "../../apps/website/public/assets/audio/meta-steel-guitar-v1/ogg";
  const samples = Object.fromEntries(
    readdirSync(dir)
      .filter((f) => f.endsWith(".ogg"))
      .map((f) => [f, readFileSync(join(dir, f), "base64")]),
  );
  const browser = await openBrowser("chrome", {
    browserExecutable: process.env.CHROME,
  });
  try {
    const page = await browser.newPage({
      context: () => null,
      logLevel: "error",
      indent: false,
      pageIndex: 0,
      onBrowserLog: null,
      onLog: () => {},
    });
    await page.evaluate(outputFiles[0].text);
    const { pcm, lead, count, first } = await page.evaluate(
      (settings, files) => window.guitar58.play(settings, files),
      { bpm, rate, length },
      samples,
    );
    const bytes = Buffer.from(pcm, "base64");
    assert.equal(bytes.length, length * 4);
    assert(!first.some(([tick]) => tick === 2400));
    assert.deepEqual(
      first.find(([tick]) => tick === 3840 + 2400),
      [6240, 2, 62, "pluck"],
    );
    for (const tick of [3360, 7200])
      assert(first.some((n) => n[0] === tick && n[3] === "pullOff"));
    console.log(
      `${count} guitar voices at ${bpm} BPM, compensated ${lead} samples of preroll`,
    );
    return new Float32Array(bytes.buffer, bytes.byteOffset, length);
  } finally {
    await browser.close({ silent: true });
  }
}

const tau = 2 * Math.PI;
let seed = 5807;
const noise = () => (seed = (seed * 16807) % 2147483647) / 1073741824 - 1;

function percussion() {
  const out = new Float32Array(length);
  function hit(beat, duration, gain, voice) {
    const start = at(beat),
      n = Math.round(duration * rate);
    for (let i = 0; i < n; i++) {
      const edge = Math.min(1, i / 90, (n - i) / 500);
      out[start + i] += gain * edge * voice(i / rate);
    }
  }
  for (const [first, end, level] of [
    [2, 6, 0.78],
    [9, 12, 0.65],
    [16, 24, 0.96],
  ]) {
    for (let m = first; m < end; m++) {
      const g = level * (m === end - 1 ? 0.65 : m === first ? 0.84 : 1);
      for (let i = 0; i < 4; i++) {
        const beat = 4 * m + i;
        if (i % 2 === 0) {
          hit(
            beat,
            0.44,
            g * (i ? 0.065 : 0.085),
            (t) =>
              Math.sin(tau * (59 * t + 0.78 * (1 - Math.exp(-65 * t)))) *
              Math.exp(-14 * t),
          );
        } else {
          hit(
            beat,
            0.24,
            g * 0.034,
            (t) =>
              (Math.sin(tau * 199 * t) + 0.61 * noise()) * Math.exp(-25 * t),
          );
        }
        if (m === end - 1 && i >= 2) continue;
        let last = 0;
        hit(beat + 0.5, 0.16, g * (i % 2 ? 0.01 : 0.007), (t) => {
          const n = noise(),
            high = n - last;
          last = n;
          return high * Math.exp(-34 * t) * Math.min(1, 150 * t);
        });
      }
    }
  }
  for (const [start, end] of [
    [0, 2],
    [6, 9],
    [12, 16],
    [24, 27],
  ]) {
    assert(!out.subarray(at(4 * start), at(4 * end)).some(Boolean));
  }
  return out;
}

function mix(dry) {
  const drums = percussion();
  const stereo = new Float32Array(length * 2);
  for (let channel = 0; channel < 2; channel++) {
    // Short, diffuse stereo room for the guitar. Keep the direct sound centred.
    const wet = new Float32Array(length);
    for (let j = 0; j < 68; j++) {
      const delay = 0.014 + 0.009 * j + noise() * 0.003;
      const offset = Math.round(delay * rate),
        gain = 0.086 * noise() * Math.exp(-4.8 * delay);
      for (let i = offset; i < length; i++) wet[i] += dry[i - offset] * gain;
    }
    for (let i = 0; i < length; i++) {
      const fade =
        Math.sin(
          (Math.min(1, (length - 1 - i) / (1.9 * rate)) * Math.PI) / 2,
        ) ** 2;
      const value = ((dry[i] + wet[i]) * 1.95 + drums[i] * 1.42) * fade;
      stereo[2 * i + channel] = 0.86 * Math.tanh(value / 0.86);
    }
  }
  return Buffer.from(stereo.buffer);
}

function ffmpeg(args, input) {
  return execFileSync(
    process.env.FFMPEG || "ffmpeg",
    ["-hide_banner", "-loglevel", "error", ...args],
    { input, maxBuffer: 64 * 1024 * 1024 },
  );
}

const scratch = mkdtempSync(join(here, ".render-"));
try {
  const temp = join(scratch, "ideal-58.flac");
  ffmpeg(
    [
      "-f",
      "f32le",
      "-ar",
      `${rate}`,
      "-ac",
      "2",
      "-i",
      "-",
      "-c:a",
      "flac",
      "-sample_fmt",
      "s16",
      "-compression_level",
      "8",
      temp,
    ],
    mix(await guitar()),
  );
  const decoded = ffmpeg(["-i", temp, "-f", "s16le", "-"]);
  assert.equal(decoded.length, length * 4);
  console.log(
    `Decoded ${length} samples per channel, ${frame(27)} frames, ${length / rate} s`,
  );
  renameSync(temp, resolve("public/ideal-58.flac"));
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
