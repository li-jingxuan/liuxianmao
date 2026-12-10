// @env node
import { randomUUID } from "node:crypto";
import {
  CURRENT_SCHEMA_VERSION,
  GUITAR_STRING_COUNT,
  LXMTimeSignatureSchema,
  MAX_FRET,
  SCORE_DOCUMENT_SCHEMA,
  calculateRhythmTicks,
  createDocumentIdFactory,
  createTuningPreset,
  decodeScoreFile,
  getMeasureCapacityTicks,
  normalizeMusicText,
  parsePitchMidi,
  scoreFileName,
  type ILXMDocument,
  type ILXMTrack,
  type ILXMTuning,
} from "@liuxianmao/lxm-editor";
import type { RecognizedTabPage } from "./model-types.ts";

/** 缺省值只用于未标注的字段。明确给出的全曲属性彼此冲突时，无法确认这些页属于同一份谱。 */
function sharedValue<T>(
  values: readonly (T | null | undefined)[],
  label: string,
  identity: (value: T) => unknown = (value) => value,
): T | undefined {
  let selected: T | undefined;
  for (const [index, value] of values.entries()) {
    if (value == null) continue;
    if (selected !== undefined && identity(selected) !== identity(value)) {
      throw new Error(`第 ${index + 1} 页的${label}与前页不一致。`);
    }
    selected = value;
  }
  return selected;
}

function identifiedText(
  value: string | null | undefined,
  limit: number,
  label: string,
): string | undefined {
  if (!value?.trim()) return;
  const normalized = normalizeMusicText(value, limit);
  if (normalized === null) throw new Error(`${label}无效。`);
  return normalized;
}

function recognizedTuning(
  pitches: string[] | null | undefined,
  page: number,
): ILXMTuning | undefined {
  if (pitches == null) return;
  if (pitches.length !== GUITAR_STRING_COUNT) {
    throw new Error(`第 ${page} 页的调弦应包含 1 至 6 弦。`);
  }
  return {
    strings: pitches.map((pitch, index) => {
      const name = pitch.trim().replaceAll("♯", "#").replaceAll("♭", "b");
      const midi = parsePitchMidi(name);
      if (midi === null)
        throw new Error(`第 ${page} 页的第 ${index + 1} 弦音名无效。`);
      return { index: index + 1, pitch: name, midi };
    }),
  };
}

/** Core 支持普通顺序反复。拼页时检出嵌套、未闭合和来源不明确的反复，避免输出播放顺序错误的谱。 */
function checkRepeats(track: ILXMTrack): void {
  let open = track.startBarline === "repeatStart";
  let alreadyRepeated = false;
  for (const { barline } of track.measures) {
    if (barline === "repeatEnd" || barline === "repeatBoth") {
      if (!open && alreadyRepeated) throw new Error("缺少反复段的起始小节线。");
      open = false;
      alreadyRepeated = true;
    }
    if (barline === "repeatStart" || barline === "repeatBoth") {
      if (open) throw new Error("反复线发生嵌套，无法确定演奏顺序。");
      open = true;
    }
  }
  if (open) throw new Error("缺少反复段的结束小节线。");
}

/** 按上传顺序保留页内小节和节拍，遇到无法确定的边界时整份失败。 */
export function buildScore(pages: readonly RecognizedTabPage[]): {
  fileName: string;
  bytes: Buffer;
} {
  if (!pages.length) throw new Error("没有可转换的六线谱页。");
  for (const [index, page] of pages.entries()) {
    if (page.unsupportedReason?.trim()) {
      throw new Error(`第 ${index + 1} 页：${page.unsupportedReason.trim()}`);
    }
    if (!page.measures.length)
      throw new Error(`第 ${index + 1} 页没有可合并的小节。`);
  }

  const track: ILXMTrack = {
    id: "guitar",
    name: "吉他",
    instrument: "guitar",
    capo:
      sharedValue(
        pages.map((page) => page.capo),
        "变调夹品位",
      ) ?? 0,
    tuning:
      sharedValue(
        pages.map((page, index) => recognizedTuning(page.tuning, index + 1)),
        "调弦",
        (tuning) => tuning.strings.map(({ midi }) => midi).join(","),
      ) ?? createTuningPreset("standard"),
    startBarline: pages[0]?.startsRepeat ? "repeatStart" : "none",
    techniques: [],
    numberedMarks: [],
    measures: [],
  };
  const tempoBpm = sharedValue(
    pages.map((page) => page.tempoBpm),
    "速度",
  );
  const document: ILXMDocument = {
    schema: SCORE_DOCUMENT_SCHEMA,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    documentRevision: 1,
    score: {
      id: `score-${randomUUID()}`,
      title:
        sharedValue(
          pages.map((page) => identifiedText(page.title, 128, "曲名")),
          "曲名",
        ) ?? "",
      arranger:
        sharedValue(
          pages.map((page) => identifiedText(page.arranger, 64, "编谱作者")),
          "编谱作者",
        ) ?? "",
      keySignature:
        sharedValue(
          pages.map((page) => page.keySignature),
          "调号",
        ) ?? null,
      ...(tempoBpm === undefined ? {} : { tempoBpm }),
      meta: {},
      tracks: [track],
    },
  };

  const ids = createDocumentIdFactory(document);
  // 没有印出拍号的续页沿用上一小节。全曲第一小节缺失时按常见 4/4 检查，时长不符则拒绝。
  let timeSignature = { numerator: 4, denominator: 4 };
  for (const [pageIndex, page] of pages.entries()) {
    const previous = track.measures.at(-1);
    if (previous && page.startsRepeat) {
      // 同一个小节边界可出现在前页右侧或后页左侧。Core 统一记录在前一小节的右侧。
      if (previous.barline === "repeatEnd") previous.barline = "repeatBoth";
      else if (previous.barline === "single") previous.barline = "repeatStart";
      else if (
        previous.barline !== "repeatStart" &&
        previous.barline !== "repeatBoth"
      ) {
        throw new Error(
          `第 ${pageIndex + 1} 页的起始反复线与上一页的小节线冲突。`,
        );
      }
    }

    for (const [measureIndex, measure] of page.measures.entries()) {
      const location = `第 ${pageIndex + 1} 页第 ${measureIndex + 1} 小节`;
      const first = !track.measures.length;
      const last =
        pageIndex === pages.length - 1 &&
        measureIndex === page.measures.length - 1;
      const barline = measure.barline ?? "single";
      if (barline === "final" && !last)
        throw new Error(`${location}的终止线后仍有谱面。`);
      if (measure.timeSignature) {
        const parsed = LXMTimeSignatureSchema.safeParse(measure.timeSignature);
        if (!parsed.success) throw new Error(`${location}的拍号无效。`);
        timeSignature = parsed.data;
      }

      const chordSymbols: ILXMTrack["measures"][number]["chordSymbols"] = [];
      let tick = 0;
      const beats = measure.beats.map(({ rhythm, notes, chord }) => {
        // Core 负责把音符时值准确换算为 tick，页内累加可避免模型输出错位的起始时间。
        const duration = calculateRhythmTicks(rhythm);
        if (!duration.ok) throw new Error(`${location}的节拍时值无效。`);
        const beatId = ids.createBeatId();
        const name = identifiedText(chord, 32, `${location}的和弦名称`);
        if (name) {
          chordSymbols.push({
            id: ids.createChordSymbolId(),
            beatId,
            display: "name",
            chord: { name, diagram: null },
          });
        }

        const beat = {
          id: beatId,
          tick,
          rhythm,
          kind: notes.length ? ("notes" as const) : ("rest" as const),
          notes: notes.map(({ string, fret }) => {
            if (
              !Number.isInteger(string) ||
              string < 1 ||
              string > GUITAR_STRING_COUNT
            ) {
              throw new Error(`${location}的弦号无效。`);
            }
            if (
              typeof fret === "number" &&
              (!Number.isInteger(fret) || fret < 0 || fret > MAX_FRET)
            ) {
              throw new Error(`${location}的品位无效。`);
            }
            return { id: ids.createNoteId(), string, fret };
          }),
        };
        tick += duration.ticks;
        return beat;
      });

      const capacity = getMeasureCapacityTicks(timeSignature);
      const partial =
        (first && measure.partial === "pickup") ||
        (last && measure.partial === "closing");
      if (
        !Number.isSafeInteger(capacity) ||
        tick <= 0 ||
        (measure.partial ? !partial || tick >= capacity : tick !== capacity)
      ) {
        throw new Error(`${location}的节拍与拍号或弱起、短尾标记不符。`);
      }

      track.measures.push({
        id: ids.createMeasureId(),
        timeSignature,
        barline,
        beats,
        chordSymbols,
        lyrics: [],
        tuplets: [],
        numberedVoice: { events: [], tuplets: [] },
        ...(partial ? { actualDurationTicks: tick } : {}),
      });
    }
  }
  checkRepeats(track);

  // 字节就是下载产物。走编辑器同一个 UTF-8 解码、文档语义、排版及场景预检，全部通过才交付。
  const bytes = Buffer.from(`${JSON.stringify(document, null, 2)}\n`, "utf8");
  const checked = decodeScoreFile(bytes);
  if (!checked.ok) throw new Error(checked.errors.join("、"));
  return { fileName: scoreFileName(checked.document.score.title), bytes };
}
