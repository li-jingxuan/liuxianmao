import {
  createPlaybackPlan,
  type ILXMTrack,
  type PlaybackPlan
} from '@liuxianmao/lxm-editor'
import type { TabGrid } from './tab-grid.ts'

/** 下标均指向录音顺序谱，从零开始。房子位于每遍主体之后，单独占拍，
 * 不可与下一遍主体共用小节；只推断等长的二房或三房，不猜不等长出口。 */
export interface StructurePattern {
  kind:
    | 'measure'
    | 'repeat'
    | 'endings'
    | 'dsAlFine'
    | 'dcAlFine'
    | 'dsAlCoda'
    | 'dcAlCoda'
  first: number
  second: number
  length: number
  third?: number
}

/** 独立核验真实播放计划。expected 是每个录音小节应访问的书写小节 ID。
 * 到访编号与原音区间始终取自本遍，绝不用同一书写 ID 覆盖上一遍。
 * 限制总步数并检查每个位置，数量碰巧一致的错跳、漏房和多播也不能通过。 */
export function checkStructureVisits(
  plan: PlaybackPlan,
  expected: readonly string[],
  grid: TabGrid
) {
  if (
    plan.jumpIssue ||
    plan.repeatEndingIssue ||
    plan.warnings.length ||
    expected.length !== grid.bars.length ||
    plan.visits.length !== expected.length ||
    plan.durationTicks !== grid.total
  )
    return
  const visits = []
  for (const [i, visit] of plan.visits.entries()) {
    const bar = grid.bars[i]
    if (
      visit.visitIndex !== i ||
      visit.measureId !== expected[i] ||
      visit.startTick !== bar.start ||
      visit.endTick !== bar.end ||
      bar.frame >= bar.endFrame ||
      (i && bar.frame !== grid.bars[i - 1].endFrame)
    )
      return
    visits.push({
      measureId: visit.measureId,
      writtenMeasure: visit.measureIndex + 1,
      visitIndex: i,
      measure: i + 1,
      startFrame: bar.frame,
      endFrame: bar.endFrame
    })
  }
  return visits
}

/** 仅投影节拍容量和边界，交给与编辑器相同的路线解析器试走。试走验证的是
 * 路线，不能证明两遍演奏可互换；音符、技巧、歌词由实录指纹另行比对。
 * 每次只建一个有界反复组或一条单次回跳，不导入外来的回放指令或嵌套循环。 */
export function verifyStructureRoute(
  track: ILXMTrack,
  grid: TabGrid,
  pattern: StructurePattern
) {
  const { first, second, length, kind, third } = pattern
  const count = track.measures.length
  const tail = second - first - length
  const exit = second + length
  const endings = kind === 'endings'
  const adjacent = kind === 'measure' || kind === 'repeat'
  const fine = kind === 'dsAlFine' || kind === 'dcAlFine'
  const capo = kind === 'dcAlFine' || kind === 'dcAlCoda'
  if (
    ![first, second, length].every(Number.isSafeInteger) ||
    first < 0 ||
    length < 1 ||
    tail < 0 ||
    exit > count ||
    (kind === 'measure' && length !== 1) ||
    (adjacent ? tail !== 0 : tail === 0) ||
    (third !== undefined && (!endings || third !== second + length + tail)) ||
    (endings && (third ?? second) + length + tail > count) ||
    (!adjacent &&
      !endings &&
      (capo !== (first === 0) || fine !== (exit === count))) ||
    count !== grid.bars.length ||
    track.startBarline !== 'none' ||
    track.playbackReplay ||
    track.repeatEndingGroups?.length ||
    track.measures.some(
      (m, i) =>
        m.jumpMarks?.length ||
        m.measureRepeat ||
        m.barline.startsWith('repeat') ||
        m.timeSignature.numerator !== grid.bars[i].meter[0] ||
        m.timeSignature.denominator !== grid.bars[i].meter[1]
    )
  )
    return

  if (new Set(track.measures.map((m) => m.id)).size !== count) return
  const { track: trial, expected } = projectStructure(
    {
      ...track,
      techniques: [],
      numberedMarks: [],
      measures: track.measures.map((m) => ({
        ...m,
        beats: [],
        tuplets: [],
        chordSymbols: [],
        lyrics: [],
        numberedVoice: { events: [], tuplets: [] }
      }))
    },
    [pattern]
  )
  return checkStructureVisits(createPlaybackPlan(trial), expected, grid)
}

/** 投影已经各自试走且互不相交的候选。所有坐标始终使用原录音下标，
 * 直至完成每个标记才移除副本，避免前段的简写把后段出口挪错。 */
export function projectStructure(
  track: ILXMTrack,
  patterns: readonly StructurePattern[]
) {
  const ids = track.measures.map((m) => m.id)
  const expected = [...ids]
  const bars = track.measures.map((m) => ({ ...m }))
  const removed = new Set<number>()
  const trial: ILXMTrack = { ...track, measures: bars, repeatEndingGroups: [] }
  for (const p of patterns) {
    if (p.kind !== 'measure') {
      for (const start of p.third === undefined
        ? [p.second]
        : [p.second, p.third]) {
        for (let offset = 0; offset < p.length; offset++) {
          expected[start + offset] = ids[p.first + offset]
          removed.add(start + offset)
        }
      }
    }
    mark(p)
  }
  if (!trial.repeatEndingGroups?.length) delete trial.repeatEndingGroups
  const discarded = new Set<string>()
  for (const i of removed) {
    for (const b of bars[i].beats) {
      discarded.add(b.id)
      for (const n of b.notes) discarded.add(n.id)
    }
    for (const e of bars[i].numberedVoice.events) {
      discarded.add(e.id)
      for (const item of e.items) discarded.add(item.id)
    }
  }
  // 保留跨界另一端的关系会产生悬空引用。正常候选已拦截跨界，异常引用
  // 仍由文件校验和逐遍关系比对双重拒绝，不能静默删除一条演奏技巧。
  trial.techniques = track.techniques.filter(
    (t) =>
      !discarded.has(
        'beatId' in t
          ? t.beatId
          : 'fromBeatId' in t
            ? t.fromBeatId
            : t.fromNoteId
      )
  )
  trial.numberedMarks = track.numberedMarks.filter(
    (t) =>
      !discarded.has(
        'eventId' in t
          ? t.eventId
          : 'fromEventId' in t
            ? t.fromEventId
            : t.fromItemId
      )
  )
  // 反复房子的二房、三房和 Coda 原来紧跟主体，删去主体副本后书写上的
  // 上一节可能变成另一房或过门。若首拍原本继承另一和弦，在该拍显式保存
  // 原始快照；不能依靠上一次播放留下的状态。无和弦时不补造，交给回读拒绝。
  let originalChord:
    ILXMTrack['measures'][number]['chordSymbols'][number]['chord'] | undefined
  let writtenChord: typeof originalChord
  for (const [i, m] of bars.entries()) {
    const beat = m.beats[0]
    if (
      !removed.has(i) &&
      removed.has(i - 1) &&
      beat &&
      originalChord &&
      !m.chordSymbols.some((s) => s.beatId === beat.id) &&
      JSON.stringify(originalChord) !== JSON.stringify(writtenChord)
    ) {
      m.chordSymbols = [
        {
          id: `structure-chord-${i}`,
          beatId: beat.id,
          chord: originalChord,
          display: 'name'
        },
        ...m.chordSymbols
      ]
    }
    originalChord =
      track.measures[i].chordSymbols.at(-1)?.chord ?? originalChord
    if (!removed.has(i))
      writtenChord = m.chordSymbols.at(-1)?.chord ?? writtenChord
  }
  trial.measures = bars.filter((_, i) => !removed.has(i))
  const last = trial.measures.at(-1)
  if (last?.barline === 'single' && bars.at(-1)?.barline === 'final')
    last.barline = 'final'
  return { track: trial, expected }

  function mark({ kind, first, second, length, third }: StructurePattern) {
    const tail = second - first - length
    const exit = second + length
    const fine = kind === 'dsAlFine' || kind === 'dcAlFine'
    const capo = kind === 'dcAlFine' || kind === 'dcAlCoda'
    const sharedEnd = first + length - 1
    if (kind === 'measure') {
      // 原生重复要求两节的和弦标注和显示方式也完全一致。连续同和弦时，
      // 首节写出、次节继承是等价的；按源拍位补齐快照，保留本遍所有音符
      // 和拍位 ID。回读还会检查每一拍的有效和弦，绝不覆盖真的和声变化。
      bars[second].measureRepeat = { type: 'previousSingle' }
      bars[second].chordSymbols = bars[first].chordSymbols.map((s, i) => ({
        ...s,
        id:
          bars[second].chordSymbols[i]?.id ??
          `structure-snapshot-${second}-${i}`,
        beatId:
          bars[second].beats[
            bars[first].beats.findIndex((b) => b.id === s.beatId)
          ]?.id ?? ''
      }))
      const own = new Set(bars[first].chordSymbols.map((s) => s.beatId))
      for (const beat of bars[first].beats) {
        if (own.has(beat.id)) break
        if (
          beat.notes.some((n) => n.fret === 'x') ||
          (!beat.notes.length &&
            track.techniques.some(
              (t) =>
                (t.type === 'strum' || t.type === 'arpeggio') &&
                t.beatId === beat.id
            ))
        ) {
          bars[second].openingChordPlayback =
            bars
              .slice(0, first)
              .flatMap((b) => b.chordSymbols)
              .at(-1)?.chord ?? null
          break
        }
      }
    } else if (kind === 'repeat') {
      let prev = first - 1
      while (removed.has(prev)) prev--
      if (prev >= 0)
        bars[prev].barline =
          bars[prev].barline === 'repeatEnd' ? 'repeatBoth' : 'repeatStart'
      else trial.startBarline = 'repeatStart'
      bars[sharedEnd].barline = 'repeatEnd'
    } else if (kind === 'endings') {
      const starts =
        third === undefined ? [first, second] : [first, second, third]
      trial.repeatEndingGroups!.push({
        id: `structure-group-${first}`,
        startMeasureId: ids[first],
        sharedEndMeasureId: ids[sharedEnd],
        endMeasureId: ids[(third ?? second) + length + tail - 1],
        passCount: starts.length,
        endings: starts.map((start, i) => ({
          id: `structure-ending-${first}-${i}`,
          startMeasureId: ids[start + length],
          endMeasureId: ids[start + length + tail - 1],
          passes: [i + 1]
        }))
      })
    } else {
      // 首次经过出口继续顺行。回跳时才激活配对的 Fine 或 To Coda，
      // 因而指令在第二遍之前，Coda 则是第二遍主体之后的独立尾段。
      if (!capo) bars[first].jumpMarks = [{ id: 'target', kind: 'segno' }]
      bars[second - 1].jumpMarks = [
        {
          id: 'return',
          kind,
          ...(capo ? {} : { segnoId: 'target' }),
          ...(fine ? { fineId: 'exit' } : { toCodaId: 'exit' })
        }
      ]
      bars[sharedEnd].jumpMarks = [
        ...(bars[sharedEnd].jumpMarks ?? []),
        fine
          ? { id: 'exit', kind: 'fine' }
          : { id: 'exit', kind: 'toCoda', codaId: 'tail' }
      ]
      if (!fine) bars[exit].jumpMarks = [{ id: 'tail', kind: 'coda' }]
    }
  }
}
