// @env node
import { randomUUID } from 'node:crypto'
import {
  CURRENT_SCHEMA_VERSION,
  GUITAR_STRING_COUNT,
  LXMTimeSignatureSchema,
  SCORE_DOCUMENT_SCHEMA,
  calculateRhythmTicks,
  createDocumentIdFactory,
  createTuningPreset,
  decodeScoreFile,
  getMeasureCapacityTicks,
  normalizeMusicText,
  parsePitchMidi,
  reconcileMeasureTimeline,
  scoreFileName,
  type ILXMBeat,
  type ILXMDocument,
  type ILXMIdFactory,
  type ILXMMeasure,
  type ILXMNote,
  type ILXMTimeSignature,
  type ILXMTrack,
  type ILXMTuning
} from '@liuxianmao/lxm-editor'
import type { RecognizedMeasure, RecognizedTabPage } from '../model/types.ts'
import { completeArpeggio, completeNotes } from './repair.ts'
import type { RecognitionReview } from '../types.ts'

/** 小节校验只使用服务端固定文案，路由可安全公开页号、小节号和原因。 */
export class ScoreMeasureError extends Error {
  readonly pageNumber: number

  constructor(pageNumber: number, measureNumber: number, reason: string) {
    super(`第 ${measureNumber} 小节${reason}`)
    this.pageNumber = pageNumber
  }
}

/**
 * 从各页收集同一项全曲信息。跳过未标注的页，已标注的值必须一致。
 * identity 用于比较调弦这样的对象，例如比较六根弦的实际音高。所有页都没标注时由调用方决定默认值。
 */
function sharedValue<T>(
  values: readonly (T | null | undefined)[],
  label: string,
  identity: (value: T) => unknown = (value) => value
): T | undefined {
  let selected: T | undefined
  for (const [index, value] of values.entries()) {
    if (value == null) continue
    if (selected !== undefined && identity(selected) !== identity(value)) {
      throw new Error(`第 ${index + 1} 页的${label}与前页不一致。`)
    }
    selected = value
  }
  return selected
}

/** 清理谱面文字并按编辑器的长度限制校验。空白视为未标注，其他无效内容会中止合谱。 */
function identifiedText(
  value: string | null | undefined,
  limit: number,
  label: string
): string | undefined {
  if (!value?.trim()) return
  const normalized = normalizeMusicText(value, limit)
  if (normalized === null) throw new Error(`${label}无效。`)
  return normalized
}

/** 按一至六弦的顺序读取调弦，把升降符号和音名转成编辑器所需的音高记录。 */
function recognizedTuning(
  pitches: string[] | null | undefined,
  page: number
): ILXMTuning | undefined {
  if (pitches == null) return
  if (pitches.length !== GUITAR_STRING_COUNT) {
    throw new Error(`第 ${page} 页的调弦应包含 1 至 6 弦。`)
  }
  return {
    strings: pitches.map((pitch, index) => {
      const name = pitch.trim().replaceAll('♯', '#').replaceAll('♭', 'b')
      const midi = parsePitchMidi(name)
      if (midi === null)
        throw new Error(`第 ${page} 页的第 ${index + 1} 弦音名无效。`)
      return { index: index + 1, pitch: name, midi }
    })
  }
}

/** 检查每段反复是否能确定起止位置，避免导入后出现错误的播放顺序。 */
function checkRepeats(track: ILXMTrack): void {
  // 第一段反复允许从谱首开始，后续反复都需要明确的左侧起点，段内不得再另起一段。
  let open = track.startBarline === 'repeatStart'
  let alreadyRepeated = false
  for (const { barline } of track.measures) {
    if (barline === 'repeatEnd' || barline === 'repeatBoth') {
      if (!open && alreadyRepeated) throw new Error('缺少反复段的起始小节线。')
      open = false
      alreadyRepeated = true
    }
    // 双向反复线同时是上一段的结束和下一段的开始，必须先处理结束。
    if (barline === 'repeatStart' || barline === 'repeatBoth') {
      if (open) throw new Error('反复线发生嵌套，无法确定演奏顺序。')
      open = true
    }
  }
  if (open) throw new Error('缺少反复段的结束小节线。')
}

/** 先按上传顺序检查每页能否合谱，再核对全曲信息，避免后页的字段冲突掩盖原图问题。 */
function createScoreDocument(pages: readonly RecognizedTabPage[]) {
  if (!pages.length) throw new Error('没有可转换的六线谱页。')
  for (const [index, page] of pages.entries()) {
    if (page.unsupportedReason?.trim()) {
      throw new Error(`第 ${index + 1} 页：${page.unsupportedReason.trim()}`)
    }
    if (!page.measures.length)
      throw new Error(`第 ${index + 1} 页没有可合并的小节。`)
  }

  // 曲谱只有一条吉他轨。没有任何页标出变调夹或调弦时，按空夹位和标准调弦处理。
  const track: ILXMTrack = {
    id: 'guitar',
    name: '吉他',
    instrument: 'guitar',
    capo:
      sharedValue(
        pages.map((page) => page.capo),
        '变调夹品位'
      ) ?? 0,
    tuning:
      sharedValue(
        pages.map((page, index) => recognizedTuning(page.tuning, index + 1)),
        '调弦',
        (tuning) => tuning.strings.map(({ midi }) => midi).join(',')
      ) ?? createTuningPreset('standard'),
    startBarline: pages[0]?.startsRepeat ? 'repeatStart' : 'none',
    techniques: [],
    numberedMarks: [],
    measures: []
  }
  // 速度是全曲共用的标记。所有页都没标时，最终文档省略这个字段。
  const tempoBpm = sharedValue(
    pages.map((page) => page.tempoBpm),
    '速度'
  )
  const document: ILXMDocument = {
    schema: SCORE_DOCUMENT_SCHEMA,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    documentRevision: 1,
    score: {
      id: `score-${randomUUID()}`,
      title:
        sharedValue(
          pages.map((page) => identifiedText(page.title, 128, '曲名')),
          '曲名'
        ) ?? '',
      arranger:
        sharedValue(
          pages.map((page) => identifiedText(page.arranger, 64, '编谱作者')),
          '编谱作者'
        ) ?? '',
      keySignature:
        sharedValue(
          pages.map((page) => page.keySignature),
          '调号'
        ) ?? null,
      ...(tempoBpm === undefined ? {} : { tempoBpm }),
      meta: {},
      tracks: [track]
    }
  }

  return { document, track }
}

/** 同一条轨道跨页延续。换页不重置编号、拍号或各弦前音，只有休止才中断击弦。 */
interface TrackState {
  track: ILXMTrack
  ids: ILXMIdFactory
  timeSignature: ILXMTimeSignature
  previousNotes: Map<number, ILXMNote>
  reviews: RecognitionReview[]
}

type InvalidMeasure = (reason: string) => ScoreMeasureError
type BeatTechniques = NonNullable<RecognizedMeasure['techniques']>

/** 续页左侧的反复起点记在前页最后一小节右侧。两页都标出起点时只记一次。 */
function mergePageRepeat(previous: ILXMMeasure, pageNumber: number): void {
  if (previous.barline === 'repeatEnd') previous.barline = 'repeatBoth'
  else if (previous.barline === 'single') previous.barline = 'repeatStart'
  else if (
    previous.barline !== 'repeatStart' &&
    previous.barline !== 'repeatBoth'
  ) {
    throw new Error(`第 ${pageNumber} 页的起始反复线与上一页的小节线冲突。`)
  }
}

/** 同拍的技巧按识别顺序落谱。即使重复或缺少有效起音而跳过，也要保留后续技巧的编号。 */
function applyBeatTechniques(
  { ids, track, previousNotes }: TrackState,
  beat: ILXMBeat,
  techniques: BeatTechniques,
  invalidMeasure: InvalidMeasure,
  reviewBeat: (message: string) => void
): void {
  const hammerStrings = new Set<number>()
  let hasArpeggio = false
  for (const technique of techniques) {
    const id = ids.createTechniqueId()
    if (technique.type === 'hammerOn') {
      const { string } = technique
      // 弦号本身无法定位时，不能确定要复核哪两个音，沿用技巧引用错误提示。
      if (
        !Number.isInteger(string) ||
        string < 1 ||
        string > GUITAR_STRING_COUNT
      )
        throw invalidMeasure('的击弦弦号无效。')
      if (hammerStrings.has(string)) {
        reviewBeat(`第 ${string} 弦有重复的击弦标记，已忽略重复项，请核对。`)
        continue
      }
      hammerStrings.add(string)
      const from = previousNotes.get(string)
      const to = beat.notes.find((note) => note.string === string)
      if (
        !from ||
        !to ||
        typeof from.fret !== 'number' ||
        typeof to.fret !== 'number' ||
        from.fret >= to.fret
      ) {
        // 未定品位不能建立有效击弦，保留节拍与两端已有音符，提示用户补回技巧。
        reviewBeat(
          `第 ${string} 弦缺少先低后高的两个确定品位，已保留原音符，请核对并补标击弦。`
        )
        continue
      }
      track.techniques.push({
        id,
        type: 'hammerOn',
        fromNoteId: from.id,
        toNoteId: to.id
      })
      continue
    }

    // 同一拍只能标一个琶音，重复时以第一处为准，不合并不同方向和区间。
    if (hasArpeggio) {
      reviewBeat('同拍有重复的琶音标记，已保留第一个，请核对弦区间和方向。')
      continue
    }
    hasArpeggio = true
    const { direction } = technique
    const minString = Math.min(technique.minString, technique.maxString)
    const maxString = Math.max(technique.minString, technique.maxString)
    // 模型有时按箭头方向倒序给出端点。只交换有效端点，不让越界值进入补音循环。
    if (
      !Number.isInteger(minString) ||
      !Number.isInteger(maxString) ||
      minString < 1 ||
      maxString > GUITAR_STRING_COUNT ||
      minString === maxString
    ) {
      throw invalidMeasure('的琶音弦区间无效。')
    }
    if (minString !== technique.minString)
      reviewBeat('琶音弦区间已按弦号排序，请核对箭头方向。')
    completeArpeggio(
      beat.notes,
      minString,
      maxString,
      ids.createNoteId,
      reviewBeat
    )
    if (beat.notes.length) beat.kind = 'notes'
    track.techniques.push({
      id,
      type: 'arpeggio',
      beatId: beat.id,
      minString,
      maxString,
      direction
    })
  }
}

/** 先检查整小节的技巧引用，再逐拍分配编号。和弦单独存放，通过节拍编号指向它所在的位置。 */
function buildBeats(
  state: TrackState,
  measure: RecognizedMeasure,
  invalidMeasure: InvalidMeasure,
  review: (message: string, beatNumber: number) => void
) {
  const { ids, previousNotes } = state
  const chordSymbols: ILXMMeasure['chordSymbols'] = []
  const techniquesByBeat = new Map<number, BeatTechniques>()
  for (const technique of measure.techniques ?? []) {
    const { beat } = technique
    if (!Number.isInteger(beat) || beat < 1 || beat > measure.beats.length) {
      throw invalidMeasure('的演奏技巧指向不存在的节拍。')
    }
    const techniques = techniquesByBeat.get(beat) ?? []
    techniques.push(technique)
    techniquesByBeat.set(beat, techniques)
  }
  // tick 是从小节开头累计的整数时间刻度，每个节拍从上一个节拍结束的位置开始。
  let tick = 0
  const beats = measure.beats.map(({ rhythm, notes, chord }, beatIndex) => {
    // 用编辑器已有的规则换算时值，普通音和附点音符都按同一套规则计时。
    const duration = calculateRhythmTicks(rhythm)
    if (!duration.ok) throw invalidMeasure('的节拍时值无效。')
    const beatId = ids.createBeatId()
    const name = identifiedText(chord, 32, '和弦名称')
    if (name) {
      chordSymbols.push({
        id: ids.createChordSymbolId(),
        beatId,
        display: 'name',
        chord: { name, diagram: null }
      })
    }

    const reviewBeat = (message: string) => review(message, beatIndex + 1)
    const completed = completeNotes(notes, reviewBeat)
    if (!completed) throw invalidMeasure('的弦号无效。')
    const beat: ILXMBeat = {
      id: beatId,
      tick,
      rhythm,
      kind: completed.length ? 'notes' : 'rest',
      notes: completed.map((note) => ({ id: ids.createNoteId(), ...note }))
    }
    applyBeatTechniques(
      state,
      beat,
      techniquesByBeat.get(beatIndex + 1) ?? [],
      invalidMeasure,
      reviewBeat
    )
    // 琶音补音可能把空拍变成有音的拍。处理完同拍所有技巧后，再决定是否清空前音。
    if (beat.kind === 'rest') previousNotes.clear()
    for (const note of beat.notes) previousNotes.set(note.string, note)
    tick += duration.ticks
    return beat
  })
  return { beats, chordSymbols, tick }
}

/** 按全曲首尾判断弱起、短尾和终止线。小节校验、补拍完成后才写入轨道。 */
function appendMeasure(
  state: TrackState,
  measure: RecognizedMeasure,
  pageNumber: number,
  measureNumber: number,
  last: boolean
): void {
  const { track, ids, previousNotes, reviews } = state
  // 失败换图使用原页内小节号，成功后的复核则要能直接在整谱中找到对应位置。
  const invalidMeasure = (reason: string) =>
    new ScoreMeasureError(pageNumber, measureNumber, reason)
  const review = (message: string, beatNumber: number) => {
    reviews.push({
      pageNumber,
      measureNumber: track.measures.length + 1,
      beatNumber,
      message
    })
  }
  const first = !track.measures.length
  const barline = measure.barline ?? 'single'
  if (barline === 'final' && !last) throw invalidMeasure('的终止线后仍有谱面。')
  if (measure.timeSignature) {
    const parsed = LXMTimeSignatureSchema.safeParse(measure.timeSignature)
    if (!parsed.success) throw invalidMeasure('的拍号无效。')
    state.timeSignature = parsed.data
  }
  const { timeSignature } = state
  const { beats, chordSymbols, tick } = buildBeats(
    state,
    measure,
    invalidMeasure,
    review
  )

  // 首尾明确标出的弱起或短尾保留实际时长。不能靠截掉音符解决超拍或跨页冲突。
  const capacity = getMeasureCapacityTicks(timeSignature)
  const partial =
    (first && measure.partial === 'pickup') ||
    (last && measure.partial === 'closing')
  if (
    !Number.isSafeInteger(capacity) ||
    tick <= 0 ||
    (measure.partial ? !partial || tick >= capacity : tick > capacity)
  ) {
    throw invalidMeasure('的节拍与拍号或弱起、短尾标记不符。')
  }

  const merged: ILXMMeasure = {
    id: ids.createMeasureId(),
    timeSignature,
    barline,
    beats,
    chordSymbols,
    lyrics: [],
    tuplets: [],
    numberedVoice: { events: [], tuplets: [] },
    ...(partial ? { actualDurationTicks: tick } : {})
  }
  if (!partial && tick < capacity) {
    // 复用编辑器的按拍补休止规则。保护所有已识别的拍，包含末尾明确休止和技巧引用。
    // 限制自动扩写量，避免异常大的拍号创建海量休止符。
    if (timeSignature.numerator > 64)
      throw invalidMeasure('的拍号超出自动补全范围。')
    const result = reconcileMeasureTimeline(merged, {
      createBeatId: ids.createBeatId,
      protectedBeatIds: new Set(beats.map((beat) => beat.id))
    })
    if (!result.ok) throw invalidMeasure('的节拍无法按拍号补齐。')
    review('小节时值不足，已在末尾补休止符，请核对节奏。', beats.length + 1)
    previousNotes.clear()
    track.measures.push(result.measure)
  } else track.measures.push(merged)
}

/**
 * 按上传顺序将所有小节放入一条吉他轨，校验各页的全曲信息、节拍时长和反复线。
 * 局部补全后附复核位置。整谱仍须通过编辑器实际导入校验才能发布。
 */
export function buildScore(pages: readonly RecognizedTabPage[]): {
  fileName: string
  bytes: Buffer
  reviews: RecognitionReview[]
} {
  const { document, track } = createScoreDocument(pages)
  const reviews: RecognitionReview[] = []
  const state: TrackState = {
    track,
    ids: createDocumentIdFactory(document),
    // 未标拍号时沿用上一小节。全曲第一小节缺失时按常见 4/4 检查。
    timeSignature: { numerator: 4, denominator: 4 },
    previousNotes: new Map(),
    reviews
  }
  for (const [pageIndex, page] of pages.entries()) {
    const previous = track.measures.at(-1)
    if (previous && page.startsRepeat) mergePageRepeat(previous, pageIndex + 1)

    for (const [measureIndex, measure] of page.measures.entries()) {
      const last =
        pageIndex === pages.length - 1 &&
        measureIndex === page.measures.length - 1
      appendMeasure(state, measure, pageIndex + 1, measureIndex + 1, last)
    }
  }
  checkRepeats(track)

  // 用编辑器实际导入 .lxm 的入口检查这些字节，确认文件能读懂、能排成谱面后才交付。
  const bytes = Buffer.from(`${JSON.stringify(document, null, 2)}\n`, 'utf8')
  const checked = decodeScoreFile(bytes)
  if (!checked.ok) throw new Error(checked.errors.join('、'))
  return {
    fileName: scoreFileName(checked.document.score.title),
    bytes,
    reviews
  }
}
