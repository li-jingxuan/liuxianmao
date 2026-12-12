// @env node
import { randomUUID } from 'node:crypto'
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
  type ILXMNote,
  type ILXMTrack,
  type ILXMTuning
} from '@liuxianmao/lxm-editor'
import type { RecognizedTabPage } from './model-types.ts'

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

/**
 * 按上传顺序将所有小节放入一条吉他轨，校验各页的全曲信息、节拍时长和反复线。
 * 返回可直接下载的文件名和字节。任一处校验失败时抛出异常，整批不生成成品。
 */
export function buildScore(pages: readonly RecognizedTabPage[]): {
  fileName: string
  bytes: Buffer
} {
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

  // 在整首曲谱内统一分配小节、节拍、音符和和弦编号，拼页时避免重复。
  const ids = createDocumentIdFactory(document)
  // 击弦连接目标音和同弦上一个音。跨小节或跨页可继续查找，遇到明确休止则断开。
  const previousNotes = new Map<number, ILXMNote>()
  // 没有印出拍号的续页沿用上一小节。全曲第一小节缺失时按常见 4/4 检查，时长不符则拒绝。
  let timeSignature = { numerator: 4, denominator: 4 }
  for (const [pageIndex, page] of pages.entries()) {
    const previous = track.measures.at(-1)
    if (previous && page.startsRepeat) {
      // 同一个小节边界可出现在前页右侧或后页左侧。Core 统一记录在前一小节的右侧。
      if (previous.barline === 'repeatEnd') previous.barline = 'repeatBoth'
      else if (previous.barline === 'single') previous.barline = 'repeatStart'
      else if (
        previous.barline !== 'repeatStart' &&
        previous.barline !== 'repeatBoth'
      ) {
        throw new Error(
          `第 ${pageIndex + 1} 页的起始反复线与上一页的小节线冲突。`
        )
      }
    }

    for (const [measureIndex, measure] of page.measures.entries()) {
      const invalidMeasure = (reason: string) =>
        new ScoreMeasureError(pageIndex + 1, measureIndex + 1, reason)
      // 首尾从合并后的整首曲谱判断，单页的开头和末尾不一定是全曲首尾。
      const first = !track.measures.length
      const last =
        pageIndex === pages.length - 1 &&
        measureIndex === page.measures.length - 1
      const barline = measure.barline ?? 'single'
      if (barline === 'final' && !last)
        throw invalidMeasure('的终止线后仍有谱面。')
      if (measure.timeSignature) {
        const parsed = LXMTimeSignatureSchema.safeParse(measure.timeSignature)
        if (!parsed.success) throw invalidMeasure('的拍号无效。')
        timeSignature = parsed.data
      }

      // 和弦单独存放，通过节拍编号指向它所在的位置。
      const chordSymbols: ILXMTrack['measures'][number]['chordSymbols'] = []
      const techniquesByBeat = new Map<
        number,
        NonNullable<typeof measure.techniques>
      >()
      for (const technique of measure.techniques ?? []) {
        const { beat } = technique
        if (
          !Number.isInteger(beat) ||
          beat < 1 ||
          beat > measure.beats.length
        ) {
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

        const beat = {
          id: beatId,
          tick,
          rhythm,
          kind: notes.length ? ('notes' as const) : ('rest' as const),
          notes: notes.map(({ string, fret }) => {
            if (
              !Number.isInteger(string) ||
              string < 1 ||
              string > GUITAR_STRING_COUNT
            ) {
              throw invalidMeasure('的弦号无效。')
            }
            if (
              typeof fret === 'number' &&
              (!Number.isInteger(fret) || fret < 0 || fret > MAX_FRET)
            ) {
              throw invalidMeasure('的品位无效。')
            }
            return { id: ids.createNoteId(), string, fret }
          })
        }
        // 模型只给出谱面位置。建立技巧引用后才更新各弦的前音，避免同拍音符相互连接。
        for (const technique of techniquesByBeat.get(beatIndex + 1) ?? []) {
          const id = ids.createTechniqueId()
          if (technique.type === 'hammerOn') {
            const from = previousNotes.get(technique.string)
            const to = beat.notes.find(
              ({ string }) => string === technique.string
            )
            if (
              !from ||
              !to ||
              typeof from.fret !== 'number' ||
              typeof to.fret !== 'number' ||
              from.fret >= to.fret
            ) {
              throw invalidMeasure('的击弦需要同弦上先低后高的两个确定品位。')
            }
            track.techniques.push({
              id,
              type: 'hammerOn',
              fromNoteId: from.id,
              toNoteId: to.id
            })
          } else {
            const { direction, minString, maxString } = technique
            // 琶音和它覆盖的弦区间沿用 Core 表示。短横仅延长上一拍，不用单独创建琶音。
            if (
              !beat.notes.some(
                ({ string, fret }) =>
                  string >= minString && string <= maxString && fret !== '-'
              )
            ) {
              throw invalidMeasure('的琶音缺少弦区间内的起音。')
            }
            track.techniques.push({
              id,
              type: 'arpeggio',
              beatId,
              minString,
              maxString,
              direction
            })
          }
        }
        if (beat.kind === 'rest') previousNotes.clear()
        for (const note of beat.notes) previousNotes.set(note.string, note)
        tick += duration.ticks
        return beat
      })

      // 普通小节须正好填满拍号。只有全曲首小节的弱起或全曲末小节的短尾可以少拍。
      const capacity = getMeasureCapacityTicks(timeSignature)
      const partial =
        (first && measure.partial === 'pickup') ||
        (last && measure.partial === 'closing')
      if (
        !Number.isSafeInteger(capacity) ||
        tick <= 0 ||
        (measure.partial ? !partial || tick >= capacity : tick !== capacity)
      ) {
        throw invalidMeasure('的节拍与拍号或弱起、短尾标记不符。')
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
        ...(partial ? { actualDurationTicks: tick } : {})
      })
    }
  }
  checkRepeats(track)

  // 用编辑器实际导入 .lxm 的入口检查这些字节，确认文件能读懂、能排成谱面后才交付。
  const bytes = Buffer.from(`${JSON.stringify(document, null, 2)}\n`, 'utf8')
  const checked = decodeScoreFile(bytes)
  if (!checked.ok) throw new Error(checked.errors.join('、'))
  return { fileName: scoreFileName(checked.document.score.title), bytes }
}
