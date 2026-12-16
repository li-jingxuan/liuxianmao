import {
  createPlaybackPlan,
  playbackTicksToSeconds,
} from "@liuxianmao/lxm-editor";
import { ScoreAudioEngine } from "../../../packages/lxm-editor-react/src/EditorShell/playback/engine.ts";
import original from "../../../packages/lxm-editor/example/ideal-score.lxm.json";
import chordCatalog from "../../../apps/website/public/assets/chords/catalog-2026.11.11.2.json";
import manifest from "../../../apps/website/public/assets/audio/meta-steel-guitar-v1/manifest.json";

const bar = 3840;
const arranged = structuredClone(original);
const beats = arranged.score.tracks[0].measures[0].beats;
const third = beats.findIndex((beat) => beat.tick === 1920);
if (
  beats[third].notes[0].string !== 2 ||
  beats[third].notes[0].fret !== 0 ||
  beats[third + 1].tick !== 2880
) {
  throw Error("Unexpected opening measure in ideal-score");
}
beats[third].rhythm.base = "eighth";
beats.splice(third + 1, 0, {
  id: "beat-800-1",
  tick: 2400,
  rhythm: { base: "eighth", dots: 0 },
  kind: "notes",
  notes: [{ id: "note-801-1", string: 2, fret: 3 }],
  preserveInputRhythm: true,
});

// Film bar (zero-based), score, first measure (one-based), length in bars.
const passages = [
  [0, original, 1, 1],
  [1, arranged, 1, 5],
  [6, arranged, 1, 6],
  [12, arranged, 9, 8],
  [20, arranged, 5, 4],
  [24, arranged, 1, 1],
  [25, arranged, 7, 2],
];

function performance(bpm) {
  const sounds = [];
  for (const [offset, doc, first, count] of passages) {
    const measures = doc.score.tracks[0].measures;
    const plan = createPlaybackPlan(doc, {
      bpm,
      chordCatalog,
      startMeasureId: measures[first - 1].id,
    });
    if (plan.warnings.length) throw Error(JSON.stringify(plan.warnings));
    for (let i = 0; i < count; i++) {
      const visit = plan.visits[i];
      if (
        visit.measureId !== measures[first - 1 + i].id ||
        visit.startTick !== i * bar ||
        visit.endTick !== (i + 1) * bar
      ) {
        throw Error(`Unexpected playback order at bar ${offset + i}`);
      }
    }
    for (const note of plan.sounds) {
      if (note.startTick >= count * bar || note.sourceStartTick < 0) continue;
      const shift = offset * bar;
      sounds.push({
        ...note,
        sourceStartTick: shift + note.sourceStartTick,
        startTick: shift + note.startTick,
        endTick: shift + Math.min(note.endTick, count * bar),
        envelope: { ...note.envelope },
      });
    }
  }

  // Allow a plucked string to ring under adjacent strings. Keep ties and legato
  // intact, damping before the next attack on this string or a chord change.
  const next = new Map();
  for (let i = sounds.length - 1; i >= 0; i--) {
    const note = sounds[i];
    const limit = Math.min(
      next.get(note.string) ?? Infinity,
      (Math.floor(note.startTick / bar) + 1) * bar,
    );
    const tail = Math.max(
      0,
      Math.min(limit - note.endTick, note.string >= 5 ? 840 : 360),
    );
    if (tail && note.attack === "pluck") {
      note.endTick += tail;
      note.envelope.releaseSeconds += playbackTicksToSeconds(tail, bpm);
    }
    next.set(note.string, note.startTick);
  }
  return sounds;
}

export async function play({ bpm, rate, length }, samples) {
  const seconds = (ticks) => playbackTicksToSeconds(ticks, bpm);
  const sounds = performance(bpm);
  const ctx = new OfflineAudioContext(1, length + rate / 10, rate);
  const engine = new ScoreAudioEngine(() => ctx, undefined, {
    manifest,
    load: async (name, codec) => samples[`${name}.${codec}`],
  });
  // Use the live engine's voice scheduling, with the entire score queued before
  // rendering. A realtime timer and the transport's startup lead are unnecessary.
  engine.initializeContext();
  const run = {
    gate: ctx.createGain(),
    voices: new Set(),
    samples: await engine.bank.load(sounds, new AbortController().signal),
  };
  run.gate.connect(engine.master);
  for (const note of sounds) {
    engine.playSound(
      ctx,
      run,
      note,
      seconds,
      seconds(note.startTick - note.sourceStartTick),
      seconds(note.startTick),
      seconds(note.endTick),
    );
  }
  const pcm = (await ctx.startRendering()).getChannelData(0);
  // Compensate for the lookahead of Web Audio's compressor and sample preroll.
  const lead = pcm.findIndex((v) => Math.abs(v) > 0.00001);
  if (lead < 0 || lead > rate * 0.03)
    throw Error(`Unexpected guitar lead ${lead}`);
  const data = pcm.subarray(lead, lead + length);
  return {
    lead,
    count: sounds.length,
    pcm: new Uint8Array(
      data.buffer,
      data.byteOffset,
      data.byteLength,
    ).toBase64(),
    first: sounds
      .filter((n) => n.startTick < 2 * bar)
      .map((n) => [n.startTick, n.string, n.midi, n.attack]),
  };
}
