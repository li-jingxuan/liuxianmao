import {
  CURRENT_SCHEMA_VERSION,
  SCORE_DOCUMENT_SCHEMA,
  STANDARD_GUITAR_TUNING,
} from "../src/core/constants";
import { copyChordPreset } from "../src/core/chords/chord-presets";
import {
  applyScoreCommand,
  LXMScoreCommandEnum,
} from "../src/core/commands/commands";
import { calculateRhythmTicks } from "../src/core/rhythm/rhythm";
import type { ILXMBeat, ILXMDocument, ILXMMeasure } from "../src/core/types";

interface TestBeat {
  token?: string;
  base?: ILXMBeat["rhythm"]["base"];
  dots?: number;
  strings?: number[];
  fret?: number;
}

/**
 * 每小节独立验证一种输入或排版条件。简谱按原始时值定位，TAB 三连音随后单独设置，
 * 使两个声部有错开的时间列。固定 ID 供选区、跨小节输入和撤销测试定位同一事件。
 */
function measure(
  number: number,
  sectionLabel: string,
  entries: TestBeat[],
): ILXMMeasure {
  const id = `mvp72-measure-${number}`;
  let tick = 0;
  const beats = entries.map(
    (
      { base = "quarter", dots = 0, strings = [2], fret = 1, token },
      i,
    ): ILXMBeat => {
      const beatId = `mvp72-beat-${number}-${i + 1}`;
      const rhythm = { base, dots };
      const duration = calculateRhythmTicks(rhythm);
      if (!duration.ok) throw new Error(`${id} 时值无效`);
      const beat: ILXMBeat = {
        id: beatId,
        tick,
        rhythm,
        kind: token === "0" ? "rest" : "notes",
        notes: strings.map((string) => ({
          id: `${beatId}-note-${string}`,
          string,
          fret,
        })),
      };
      tick += duration.ticks;
      return beat;
    },
  );
  if (tick !== 3840) throw new Error(`${id} 须恰好四拍`);

  const events: ILXMMeasure["numberedVoice"]["events"] = [];
  for (const [i, beat] of beats.entries()) {
    const token = entries[i]!.token;
    if (!token) continue;
    events.push({
      id: `${beat.id}-numbered`,
      tick: beat.tick,
      rhythm: { ...beat.rhythm },
      kind: token === "0" ? "rest" : token === "-" ? "continuation" : "notes",
      items: [{ id: `${beat.id}-numbered-item-0`, token }],
    });
  }
  // 交替使用两个预设，重复出现的同名和弦必须各有独立指法快照。
  const chord = copyChordPreset(number % 2 ? "C" : "G");
  if (!chord) throw new Error(`${id} 缺少测试和弦预设`);
  return {
    id,
    sectionLabel,
    timeSignature: { numerator: 4, denominator: 4 },
    barline:
      number === 2
        ? "repeatEnd"
        : number === 5
          ? "repeatBoth"
          : number === 8
            ? "final"
            : "single",
    beats,
    tuplets: [],
    lyrics: [],
    numberedVoice: { events, tuplets: [] },
    chordSymbols: [
      {
        id: `mvp72-chord-${number}`,
        beatId: beats[0]!.id,
        display: "nameAndDiagram",
        chord,
      },
    ],
  };
}

const measures = [
  measure(
    1,
    "四分音符选区",
    ["1", "2", "1", "2"].map((token) => ({ token })),
  ),
  // 首两音同弦上行，后半段同品，分别作为击弦、滑音和延音线端点。
  measure(
    2,
    "八分音符与三连音",
    Array.from({ length: 8 }, (_, i) => ({
      base: "eighth",
      strings: [1],
      fret: i === 0 ? 1 : 3,
      token: i < 3 ? "5" : "5'",
    })),
  ),
  measure(
    3,
    "升降号与多级八度",
    ["#4'", "b7.", "1''", "6.."].map((token) => ({
      token,
      strings: [1],
      fret: 12,
    })),
  ),
  measure(
    4,
    "多弦齐奏",
    Array.from({ length: 4 }, (_, i) => ({
      strings: [3, 2, 1],
      token: i === 0 ? "1'" : "1",
    })),
  ),
  measure(5, "休止与延音", [
    { token: "1" },
    { token: "-" },
    { token: "0", strings: [] },
    { token: "0", strings: [] },
  ]),
  measure(6, "简谱间隔补录", [{ token: "2" }, {}, { token: "2" }, {}]),
  measure(
    7,
    "纯 TAB 横梁",
    Array.from({ length: 8 }, (_, i) => ({
      base: "eighth",
      fret: i % 2 ? 2 : 1,
    })),
  ),
  // 最后一拍没有 TAB 起音，但保留可编辑的 notes 拍，区别于显式休止。
  measure(8, "附点与空末拍", [
    { token: "1", dots: 1 },
    { token: "1", base: "eighth" },
    { token: "1" },
    { strings: [] },
  ]),
];

const eighths = measures[1]!.beats;
const single = measures[2]!.beats;
const chords = measures[3]!.beats;
const trackId = "mvp72-track-guitar";
const fixture: ILXMDocument = {
  schema: SCORE_DOCUMENT_SCHEMA,
  schemaVersion: CURRENT_SCHEMA_VERSION,
  documentRevision: 1,
  score: {
    id: "mvp72-numbered-mock",
    title: "",
    arranger: "",
    keySignature: "C",
    meta: {},
    tracks: [
      {
        id: trackId,
        name: "标准调弦吉他",
        instrument: "guitar",
        capo: 0,
        tuning: {
          strings: STANDARD_GUITAR_TUNING.map((string) => ({ ...string })),
        },
        startBarline: "none",
        numberedMarks: [],
        measures,
        techniques: [
          {
            id: "hammer",
            type: "hammerOn",
            fromNoteId: eighths[0]!.notes[0]!.id,
            toNoteId: eighths[1]!.notes[0]!.id,
          },
          {
            id: "slide",
            type: "slideUp",
            fromNoteId: eighths[0]!.notes[0]!.id,
            toNoteId: eighths[1]!.notes[0]!.id,
          },
          {
            id: "tie",
            type: "tie",
            fromNoteId: eighths[4]!.notes[0]!.id,
            toNoteId: eighths[5]!.notes[0]!.id,
          },
          {
            id: "bend",
            type: "bend",
            fromNoteId: single[0]!.notes[0]!.id,
            semitones: 2,
          },
          {
            id: "trill",
            type: "trill",
            fromNoteId: single[2]!.notes[0]!.id,
            auxiliaryFret: 14,
          },
          {
            id: "arpeggio",
            type: "arpeggio",
            beatId: chords[0]!.id,
            minString: 1,
            maxString: 3,
            direction: "ascending",
          },
          {
            id: "strum",
            type: "strum",
            beatId: chords[1]!.id,
            minString: 1,
            maxString: 3,
            stroke: "down",
          },
          {
            id: "mute",
            type: "palmMute",
            fromBeatId: eighths[0]!.id,
            toBeatId: eighths[2]!.id,
          },
          {
            id: "ring",
            type: "letRing",
            fromBeatId: chords[0]!.id,
            toBeatId: chords[3]!.id,
          },
        ],
      },
    ],
  },
};

const result = applyScoreCommand(fixture, {
  type: LXMScoreCommandEnum.SetTuplet,
  trackId,
  measureId: measures[1]!.id,
  startBeatId: eighths[0]!.id,
  endBeatId: eighths[2]!.id,
  ratio: { actual: 3, normal: 2 },
});
if (!result.ok) throw new Error(result.message);
export default result.document;
