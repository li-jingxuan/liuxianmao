// @env node
import { randomUUID } from 'node:crypto'
import {
  CURRENT_SCHEMA_VERSION,
  GUITAR_STRING_COUNT,
  LXMTimeSignatureSchema,
  SCORE_DOCUMENT_SCHEMA,
  SCORE_FILE_MAX_BYTES,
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
  type ILXMTimeSignature,
  type ILXMTrack,
  type ILXMTuning
} from '@liuxianmao/lxm-editor'
import type { RecognizedMeasure, RecognizedTabPage } from '../model/types.ts'
import { completeNotes } from './repair.ts'
import { applyChords } from './chords.ts'
import { applyNumbered } from './numbered.ts'
import { applyTechniques } from './techniques.ts'
import { reviewPlayback } from './playback.ts'
import { createCoverage } from './coverage.ts'
import type { ScoreContext } from './context.ts'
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
      // 仅图片转录创建新谱时写入。原图署名不参与跨页一致性检查，导入和后续保存也不会重置用户修改。
      arranger: '六线猫 AI',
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

/** 先构造 TAB 时间轴。换页不重置编号、拍号，跨页引用等所有目标就绪后统一解析。 */
interface TrackState {
  track: ILXMTrack
  ids: ILXMIdFactory
  timeSignature: ILXMTimeSignature
  reviews: RecognitionReview[]
}

type InvalidMeasure = (reason: string) => ScoreMeasureError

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

/** 逐拍分配编号。和弦先记录谱面名称，收齐所有页的用弦信息后才能选择指法。 */
function buildBeats(
  state: TrackState,
  measure: RecognizedMeasure,
  invalidMeasure: InvalidMeasure,
  review: (message: string, beatNumber: number) => void
) {
  const { ids } = state
  const chordSymbols: ILXMMeasure['chordSymbols'] = []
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
  const { track, ids, reviews } = state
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
    track.measures.push(result.measure)
  } else track.measures.push(merged)
}

/**
 * 按上传顺序将所有小节放入一条吉他轨，校验各页的全曲信息、节拍时长和反复线。
 * 局部补全后附复核位置。整谱仍须通过编辑器实际导入校验才能发布。
 */
export function buildScore(pages: readonly RecognizedTabPage[]) {
  const { document, track } = createScoreDocument(pages)
  const reviews: RecognitionReview[] = []
  const state: TrackState = {
    track,
    ids: createDocumentIdFactory(document),
    // 未标拍号时沿用上一小节。全曲第一小节缺失时按常见 4/4 检查。
    timeSignature: { numerator: 4, denominator: 4 },
    reviews
  }
  const context: ScoreContext = { track, ids: state.ids, measures: [] }
  const coverage = createCoverage(pages, reviews)
  for (const [pageIndex, page] of pages.entries()) {
    const previous = track.measures.at(-1)
    if (previous && page.startsRepeat) mergePageRepeat(previous, pageIndex + 1)

    for (const [measureIndex, measure] of page.measures.entries()) {
      const last =
        pageIndex === pages.length - 1 &&
        measureIndex === page.measures.length - 1
      appendMeasure(state, measure, pageIndex + 1, measureIndex + 1, last)
      const measureNumber = track.measures.length
      const pageNumber = pageIndex + 1
      const localNumber = measureIndex + 1
      context.measures.push({
        page,
        source: measure,
        pageNumber,
        localNumber,
        measureNumber,
        measure: track.measures[measureNumber - 1],
        invalid: (reason) =>
          new ScoreMeasureError(pageNumber, localNumber, reason),
        review(message, beatNumber) {
          reviews.push({
            pageNumber,
            measureNumber,
            ...(beatNumber ? { beatNumber } : {}),
            message
          })
        },
        count: (layer, amount = 1) =>
          coverage.count(measureNumber, layer, amount)
      })
    }
  }
  checkRepeats(track)
  // 先确认原图指法，后解析连接，再做必要的补音。简谱和歌词使用独立时间轴，不改变 TAB 拍序。
  applyChords(context)
  applyNumbered(context)
  applyTechniques(context)

  // 用编辑器实际导入 .lxm 的入口检查这些字节，确认文件能读懂、能排成谱面后才交付。
  const bytes = Buffer.from(`${JSON.stringify(document)}\n`, 'utf8')
  if (bytes.length > SCORE_FILE_MAX_BYTES)
    throw new ScoreOutputError('成品超过编辑器文件大小上限。')
  const checked = decodeScoreFile(bytes)
  if (!checked.ok) throw new ScoreOutputError(checked.errors.join('、'))
  reviewPlayback(checked.document, context, coverage.missingSound)
  const issues = coverage.finish()
  const totals = coverage.totals()
  let embedded = 0,
    unresolved = 0
  for (const bar of track.measures) {
    for (const symbol of bar.chordSymbols) {
      if (symbol.chord.diagram) embedded++
      else unresolved++
    }
  }
  reviews.sort(
    (a, b) =>
      a.measureNumber - b.measureNumber ||
      (a.beatNumber ?? 0) - (b.beatNumber ?? 0)
  )
  return {
    fileName: scoreFileName(checked.document.score.title),
    bytes,
    reviews,
    issues,
    // 总图数包含从指法库或同曲推导的图。漏层判断只用原图，分开统计便于发现过度依赖推导的情况。
    counts: {
      ...totals,
      measures: track.measures.length,
      inferredDiagrams: embedded - totals.diagrams,
      unresolvedDiagrams: unresolved
    }
  }
}

/** 生成结果未通过编辑器导入校验时没有证据要求用户换图。公开响应不包含 Core 的内部错误。 */
export class ScoreOutputError extends Error {}
