import { playbackTicksToSeconds } from "@liuxianmao/lxm-editor";
import { ScoreAudioEngine } from "../../../packages/lxm-editor-react/src/EditorShell/playback/engine.ts";
import manifest from "../../../apps/website/public/assets/audio/meta-steel-guitar-v1/manifest.json";

// 所有力度都在引擎发声之后处理。原始音符、奏法、采样层、起止时间交给产品决定。
// 同样的分解和弦，第二遍略有呼吸；第 17 小节进入琶音，24 小节后扫弦逐步收束。
function voiceDb(s) {
  const bar = s.visitIndex;
  const tick = s.startTick - s.onsetOffsetTicks - bar * 3840;
  const phrase = [
    0, -0.4, -0.1, -0.8, 0.6, 0.3, 0.5, -0.9, 0.4, 0.1, 0.3, -0.6, 0.8, 0.4,
    0.9, -0.2, 0.9, 0.3, 1.1, 0.5, 0.9, 1.2, 1.5, 1.3, 1, 0.6,
  ][bar];
  // 对 meta-steel-guitar-v1 的实际音量做校准。首轮测量连续 180 ms 的独奏拨弦，
  // 六弦 G2 和三弦空弦比二弦 D4 高约 10 dB，会盖住旋律。只补偿其中一部分，
  // 保留拇指重音和击勾弦本身的音色。此表按弦号与实际 MIDI 查询，不生成任何音符。
  const trim = {
    1: { 64: 3.1, 67: 2.2 },
    2: { 59: 1.1, 60: 3.1, 62: 3.6 },
    3: { 55: s.attack === "pullOff" ? -7 : -4.7, 56: -2 },
    4: { 50: 1.8, 52: 0.6, 54: -5.3 },
    5: { 45: -1.8, 48: 1.5 },
    6: { 43: -5.6 },
  };
  const balance =
    [0, 0.25, 0.6, -0.45, -0.65, 0, 0][s.string] +
    (trim[s.string][s.midi] ?? 0);
  // 同一轮扫弦的各弦使用同一个力度因子，避免密集上扫掩盖下一次下扫的重音。
  const swell = 0.45 * Math.sin((bar * 3840 + tick) / 610 + 0.9);
  if (s.techniques.includes("strum")) {
    const stroke =
      tick === 0
        ? -2.6
        : tick % 960 === 0
          ? -4.6
          : tick % 480 === 0
            ? -5.8
            : -7;
    return phrase + balance + swell + stroke;
  }
  const accent =
    tick === 0
      ? 0.6
      : tick === 1920
        ? 0.35
        : tick % 960 === 720
          ? -0.35
          : -0.85;
  return phrase + balance + swell + accent + (s.attack === "pluck" ? 0 : 1.3);
}

// 短房间的左右反射来自同一个琴体。卷积核只处理实录吉他，不向输出另加声源。
// 用固定种子和衰减曲线生成扩散尾音，保留直达声与第一处反射之间的清晰间隔。
function room(ctx, input) {
  const rate = ctx.sampleRate;
  const ir = ctx.createBuffer(2, Math.round(rate * 1.35), rate);
  let seed = 26;
  for (let c = 0; c < 2; ++c) {
    const data = ir.getChannelData(c);
    const early = c
      ? [
          [16, 0.104],
          [31, -0.074],
          [46, 0.052],
          [62, 0.042],
        ]
      : [
          [12, 0.114],
          [26, 0.078],
          [41, -0.054],
          [57, 0.039],
        ];
    for (const [ms, gain] of early) data[Math.round((ms * rate) / 1000)] = gain;
    for (let i = Math.round(rate * 0.035); i < data.length; ++i) {
      const t = i / rate - 0.035;
      seed = (seed * 16807) % 2147483647;
      data[i] +=
        (seed / 1073741824 - 1) *
        0.0058 *
        Math.min(1, t / 0.032) *
        Math.exp(-5.4 * t);
    }
  }
  const convolution = ctx.createConvolver();
  convolution.normalize = false;
  convolution.buffer = ir;
  const filter = (type, frequency) => {
    const node = ctx.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = -3;
    return node;
  };
  input
    .connect(filter("highpass", 140))
    .connect(filter("lowpass", 5900))
    .connect(convolution)
    .connect(ctx.destination);
}

export async function play({ bpm, rate, length, sounds }, files) {
  const ctx = new OfflineAudioContext(2, length + rate / 10, rate);
  const engine = new ScoreAudioEngine(() => ctx, undefined, {
    manifest,
    load: async (name, codec) => files[`${name}.${codec}`],
  });
  // 沿用在线引擎的解码、复音、推弦曲线、包络和峰值压缩。离线渲染一次性排入所有声部，
  // 避免实时定时器的抖动，也没有点击、倒数与起播预留时间。内部接口变化应直接报错。
  engine.initializeContext();
  const samples = await engine.bank.load(sounds, new AbortController().signal);
  const seconds = (tick) => playbackTicksToSeconds(tick, bpm);
  const scheduled = [];
  const pan = [0, 0.155, 0.105, 0.01, -0.095, -0.12, -0.07];
  room(ctx, engine.peakCompressor);
  // 三弦以上同时发声时，浏览器遍历连接的顺序可能变化。浮点数连加的末位误差经压缩、
  // 卷积后会改变文件摘要。每根弦先独立混合，再固定两两相加，消除遍历顺序的影响。
  // 本谱同弦没有重叠的音符，保留断言，改谱后一旦出现重叠须重新检查混合顺序。
  const strings = pan.map((value) => {
    const panner = ctx.createStereoPanner();
    panner.pan.value = value;
    return panner;
  });
  const pair = (a, b) => {
    const bus = ctx.createGain();
    a.connect(bus);
    b.connect(bus);
    return bus;
  };
  pair(pair(strings[1], strings[2]), pair(strings[3], strings[4])).connect(
    engine.master,
  );
  pair(strings[5], strings[6]).connect(engine.master);
  const last = pan.map(() => 0);
  for (const s of sounds) {
    if (last[s.string] > s.startTick) throw Error(`同弦重叠 ${s.beatId}`);
    last[s.string] = s.endTick;
    const gate = ctx.createGain();
    gate.gain.value = 10 ** (voiceDb(s) / 20);
    gate.connect(strings[s.string]);
    const run = { gate, samples, voices: new Set() };
    engine.playSound(
      ctx,
      run,
      s,
      seconds,
      seconds(s.startTick - s.sourceStartTick),
      seconds(s.startTick),
      seconds(s.endTick),
    );
    // 只记录引擎实际创建的声部，防止采样为空、偏移越界等情况导致漏音仍通过验收。
    if (run.voices.size !== 1)
      throw Error(`未正确排入 ${s.beatId} 第 ${s.string} 弦`);
    const [voice] = run.voices;
    scheduled.push([
      s,
      Math.round(voice.when * rate),
      Math.round(voice.end * rate),
    ]);
  }
  const buffer = await ctx.startRendering();
  const left = buffer.getChannelData(0),
    right = buffer.getChannelData(1);
  // 压缩器有前瞻延迟。测量曲首的第一个有效采样，全轨只裁切一次，保留扫弦内部时间差。
  const lead = left.findIndex(
    (v, i) => Math.max(Math.abs(v), Math.abs(right[i])) > 0.00001,
  );
  if (lead < 0 || lead > rate * 0.03) throw Error(`无法确定前导延迟 ${lead}`);
  const pcm = new Float32Array(length * 2);
  for (let i = 0; i < length; i++) {
    pcm[2 * i] = left[i + lead];
    pcm[2 * i + 1] = right[i + lead];
  }
  return {
    scheduled,
    lead,
    sampleKeys: samples.size,
    pcm: new Uint8Array(pcm.buffer).toBase64(),
  };
}
