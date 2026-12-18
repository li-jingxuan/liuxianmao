// 此模块只在 Remotion 的无头浏览器里运行，直接使用编辑器的木吉他引擎和音色库。
import { ScoreAudioEngine } from "../../../packages/lxm-editor-react/src/EditorShell/playback/engine";
import { GuitarSampleBank } from "../../../packages/lxm-editor-react/src/EditorShell/playback/samples";
import { TICKS_PER_QUARTER } from "../../../packages/lxm-editor/src/core/constants";
import {
  createPlaybackPlan,
  playbackTicksToSeconds,
} from "../../../packages/lxm-editor/src/core/playback/plan";
import score from "../../../packages/lxm-editor/example/ideal-score.lxm.json";
import manifest from "../../../apps/website/public/assets/audio/meta-steel-guitar-v1/manifest.json";
import { bars, bpm } from "../src/req027/timing.json";

function makePlan() {
  const track = score.score.tracks[0];
  const measures = bars.map((n) => track.measures[n - 1]);
  const original = createPlaybackPlan(track, { bpm });
  // 只取指定小节，略去原曲后半段的反复路线。保留原有弦位、变调夹和技巧引用。
  const plan = createPlaybackPlan(
    { ...track, measures, playbackReplay: undefined, repeatEndingGroups: [] },
    { bpm },
  );
  if (
    plan.bpm !== bpm ||
    plan.visits.length !== bars.length ||
    plan.warnings.length
  ) {
    throw new Error(`播放计划不符合要求 ${JSON.stringify(plan.warnings)}`);
  }
  for (const [i, visit] of plan.visits.entries()) {
    const { id, timeSignature } = measures[i];
    const from = original.visits.find((v) => v.measureId === id);
    if (
      !from ||
      visit.measureId !== id ||
      timeSignature.numerator !== 4 ||
      timeSignature.denominator !== 4 ||
      visit.startTick !== i * 4 * TICKS_PER_QUARTER ||
      visit.endTick !== (i + 1) * 4 * TICKS_PER_QUARTER
    ) {
      throw new Error(`原谱第 ${bars[i]} 小节顺序或拍号有误`);
    }
    // 将原谱事件整体平移到剪辑时间轴，逐字段比较，避免段落接缝改变连音或弦的止音时刻。
    const delta = visit.startTick - from.startTick;
    const expected = original.sounds
      .filter((s) => s.visitIndex === from.visitIndex)
      .map((s) => ({
        ...s,
        visitIndex: i,
        startTick: s.startTick + delta,
        endTick: s.endTick + delta,
        sourceStartTick: s.sourceStartTick + delta,
      }));
    const actual = plan.sounds.filter((s) => s.visitIndex === i);
    if (JSON.stringify(actual) !== JSON.stringify(expected))
      throw new Error(`原谱第 ${bars[i]} 小节发声事件不符`);
  }
  return plan;
}

// 两侧早期反射略有错开，叠加衰减的短混响。固定种子只用于构造脉冲响应，静音时没有底噪。
function room(context, bus) {
  const hz = context.sampleRate;
  const ir = context.createBuffer(2, Math.round(hz * 0.82), hz);
  let seed = 27;
  for (const channel of [0, 1]) {
    const data = ir.getChannelData(channel);
    const taps = channel ? [18, 27, 42] : [13, 32, 47];
    taps.forEach((ms, i) => {
      data[Math.round((hz * ms) / 1000)] = [0.1, -0.07, 0.05][i];
    });
    for (let i = Math.round(hz * 0.05); i < data.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      data[i] = (seed / 2 ** 31 - 1) * 0.0045 * Math.exp(-(i / hz - 0.05) * 9);
    }
  }
  const reverb = context.createConvolver();
  reverb.normalize = false;
  reverb.buffer = ir;
  const damping = context.createBiquadFilter();
  damping.type = "lowpass";
  damping.frequency.value = 5900;
  damping.Q.value = -3;
  bus.connect(reverb).connect(damping).connect(context.destination);
}

export async function render({ rate, length, ogg }) {
  const plan = makePlan();
  const context = new OfflineAudioContext(2, length, rate);
  const bank = new GuitarSampleBank(context, undefined, "", undefined, {
    manifest,
    load: async (file) => ogg[file],
  });
  const samples = await bank.load(plan.sounds, new AbortController().signal);
  const bus = context.createGain();
  bus.connect(context.destination);
  room(context, bus);
  // 将低音弦保持在中央附近。高音弦适度展开，让手机单声道回放也能听清拨弦。
  const gates = [0.17, 0.09, -0.07, -0.14, -0.06, 0].map((pan) => {
    const gate = context.createStereoPanner();
    gate.pan.value = pan;
    gate.connect(bus);
    return gate;
  });
  const engine = new ScoreAudioEngine();
  const voices = new Set();
  const seconds = (ticks) => playbackTicksToSeconds(ticks, plan.bpm);
  // 复用引擎内部的单音排程入口，一次排完所有声部，省去实时轮询和起播预留时间。
  // 每个起止点都从绝对 tick 换算，避免逐拍取整累积误差。混音总线由离线母带步骤处理。
  for (const sound of plan.sounds) {
    const run = { samples, voices, gate: gates[sound.string - 1] };
    engine.playSound(
      context,
      run,
      sound,
      seconds,
      seconds(sound.startTick - sound.sourceStartTick),
      seconds(sound.startTick),
      seconds(sound.endTick),
    );
  }
  if (voices.size !== plan.sounds.length)
    throw new Error("存在未排程的吉他音符");
  const buffer = await context.startRendering();
  const pcm = new Float32Array(length * 2);
  for (const c of [0, 1]) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < length; i++) pcm[i * 2 + c] = data[i];
  }
  return {
    pcm: new Uint8Array(pcm.buffer).toBase64(),
    sounds: plan.sounds.length,
    duration: seconds(plan.durationTicks),
    onsets: plan.visits.map((v) => seconds(v.startTick)),
  };
}
