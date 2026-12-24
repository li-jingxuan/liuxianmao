import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { execFileSync, spawnSync } from "node:child_process";
import {
  mkdirSync,
  readFileSync,
  readdirSync,
  mkdtempSync,
  writeFileSync,
  renameSync,
  rmSync,
} from "node:fs";
import { dirname, resolve } from "node:path";
import { buildSync } from "esbuild";
import { openBrowser } from "@remotion/renderer";
import {
  audioPath,
  bpm,
  editor,
  here,
  length,
  plan,
  rate,
  root,
  scorePath,
  source,
  video,
} from "./plan.mjs";

const ffmpeg = process.env.FFMPEG || "ffmpeg";
const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
const raw = ["-f", "f32le", "-ar", String(rate), "-ac", "2", "-i", "pipe:0"];
const studio = (args, input) =>
  execFileSync(ffmpeg, ["-hide_banner", "-loglevel", "error", ...args], {
    input,
    maxBuffer: 64 * 1024 * 1024,
  });

async function performance(sounds) {
  // 使用本项目锁定的 Chromium 和产品源文件，无需启动网站或访问线上素材。
  process.chdir(video);
  const bundle = buildSync({
    entryPoints: [resolve(here, "guitar.js")],
    bundle: true,
    write: false,
    globalName: "ideal026",
    alias: { "@liuxianmao/lxm-editor": editor },
  }).outputFiles[0].text;
  const dir = resolve(
    root,
    "apps/website/public/assets/audio/meta-steel-guitar-v1/ogg",
  );
  const files = Object.fromEntries(
    readdirSync(dir)
      .filter((f) => f.endsWith(".ogg"))
      .map((f) => [f, readFileSync(resolve(dir, f), "base64")]),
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
    await page.evaluate(bundle);
    const { pcm, scheduled, lead, sampleKeys } = await page.evaluate(
      (options, bank) => window.ideal026.play(options, bank),
      { bpm, rate, length, sounds },
      files,
    );
    const expected = (tick) => Math.round((tick * rate * 60) / (bpm * 960));
    assert.deepEqual(
      scheduled,
      sounds.map((s) => [s, expected(s.startTick), expected(s.endTick)]),
    );
    const bytes = Buffer.from(pcm, "base64");
    assert.equal(bytes.length, length * 8);
    console.log(
      `引擎排入 ${scheduled.length} 个声部，${sampleKeys} 个采样键，前导补偿 ${lead} 点`,
    );
    return { bytes, scheduled };
  } finally {
    await browser.close({ silent: true });
  }
}

function master(bytes) {
  // 去除琴身下方的次声，轻收低中频的箱体共鸣，保留指尖触弦和高频泛音。
  const tone =
    "highpass=f=49,equalizer=f=284:t=q:w=1.15:g=-1.5,highshelf=f=4200:g=1.1";
  const eq = studio([...raw, "-af", tone, "-f", "f32le", "pipe:1"], bytes);
  assert.equal(eq.length, bytes.length);
  const pcm = new Float32Array(eq.buffer, eq.byteOffset, eq.length / 4);
  for (let i = 0; i < length; i++) {
    // 第 26 小节以 G/B 扫弦结束。最后一拍逐渐松手，保留最后一次上扫的拨弦声；
    // 余下约四分之一秒把直达声、早期反射和混响一起收至零，不延长视频。
    const t = (length - 1 - i) / rate;
    const tail = Math.sin((Math.PI / 2) * Math.min(1, t / 1.04)) ** 1.45;
    const end = Math.sin((Math.PI / 2) * Math.min(1, t / 0.205)) ** 2;
    const fade = Math.min(1, i / 48) * tail * end;
    pcm[2 * i] *= fade;
    pcm[2 * i + 1] *= fade;
  }
  // 用 R128 测量整曲后只加一个固定增益。限制瞬态采用左右联动包络，避免声像漂移。
  // 反向扫描提前约 2 毫秒开始衰减，正向扫描缓慢恢复；音频本身没有移动或重采样。
  const result = spawnSync(
    ffmpeg,
    [
      "-hide_banner",
      ...raw,
      "-af",
      "ebur128=framelog=verbose",
      "-f",
      "null",
      "-",
    ],
    { input: eq },
  );
  if (result.status !== 0)
    throw result.error || Error(result.stderr.toString());
  const lufs = Number(
    result.stderr.toString().match(/I:\s+(-?[\d.]+) LUFS/)?.[1],
  );
  assert(Number.isFinite(lufs));
  const gain = 10 ** ((-14.8 - lufs) / 20);
  const ceiling = 10 ** (-1.9 / 20);
  const reduction = new Float32Array(length);
  const attack = Math.exp(-1 / (rate * 0.002)),
    release = Math.exp(-1 / (rate * 0.078));
  let ahead = 0,
    held = 0,
    worst = 0;
  for (let i = length - 1; i >= 0; i--) {
    const peak =
      gain * Math.max(Math.abs(pcm[2 * i]), Math.abs(pcm[2 * i + 1]));
    ahead = Math.max(ahead * attack, 1 - ceiling / peak);
    reduction[i] = ahead;
  }
  for (let i = 0; i < length; i++) {
    held = Math.max(held * release, reduction[i]);
    worst = Math.max(held, worst);
    pcm[2 * i] *= gain * (1 - held);
    pcm[2 * i + 1] *= gain * (1 - held);
  }
  console.log(
    `均衡后 ${lufs} LUFS，最大瞬态衰减 ${(-20 * Math.log10(1 - worst)).toFixed(2)} dB`,
  );
  return eq;
}

const { sync, sounds } = plan();
const scratch = mkdtempSync(resolve(here, ".render-"));
try {
  const { bytes, scheduled } = await performance(sounds);
  const temp = resolve(scratch, "ideal.flac");
  studio(
    [
      ...raw,
      "-c:a",
      "flac",
      "-sample_fmt",
      "s32",
      "-bits_per_raw_sample",
      "24",
      "-compression_level",
      "8",
      "-bitexact",
      temp,
    ],
    master(bytes),
  );
  const decoded = studio(["-i", temp, "-f", "s24le", "pipe:1"]);
  assert.equal(decoded.length, length * 6);
  // 把实际排程和对应的无损 PCM 绑定起来。验收脚本可分别发现谱源变动、排程变动和文件置换。
  const proof = {
    source: hash(readFileSync(source)),
    scheduled: hash(JSON.stringify(scheduled)),
    pcm24: hash(decoded),
  };
  mkdirSync(dirname(audioPath), { recursive: true });
  mkdirSync(dirname(scorePath), { recursive: true });
  writeFileSync(scorePath, JSON.stringify(sync, null, 2) + "\n");
  writeFileSync(
    resolve(here, "proof.json"),
    JSON.stringify(proof, null, 2) + "\n",
  );
  renameSync(temp, audioPath);
  console.log(proof);
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
