import type { AudioIssue, ILXMTrack } from '@liuxianmao/lxm-editor'
import type { LayerAnalysis } from './integration-contract.ts'
import type { TabGrid } from './tab-grid.ts'

/** 按拍位、弦号解析引用，避免把两遍必然不同的生成 ID 当成奏法差异。
 * 跨节连线和范围技巧标出它们穿过的每条边界，防止只看起点丢掉尾音。 */
function techniques(track: ILXMTrack) {
  const refs = new Map<
    string,
    { index: number; tick: number; string?: number }
  >()
  const result = track.measures.map((m, index) => {
    for (const b of m.beats) {
      refs.set(b.id, { index, tick: b.tick })
      for (const n of b.notes)
        refs.set(n.id, { index, tick: b.tick, string: n.string })
    }
    for (const e of m.numberedVoice.events) {
      refs.set(e.id, { index, tick: e.tick })
      for (const item of e.items) refs.set(item.id, { index, tick: e.tick })
    }
    return { items: [] as string[], continued: false }
  })
  // 唱腔跨节延续通常也在原音区间里。回读时另查简谱连接，避免以分片后的
  // 局部时值掩盖跨节延音、连音或跨小节连音组。
  for (const mark of track.numberedMarks) {
    if ('eventId' in mark) continue
    const a = refs.get(
      'fromItemId' in mark ? mark.fromItemId : mark.fromEventId
    )
    const b = refs.get('toItemId' in mark ? mark.toItemId : mark.toEventId)
    if (a && b)
      for (let i = a.index + 1; i <= b.index; i++) result[i].continued = true
  }
  for (const t of track.techniques) {
    const from = refs.get(
      'beatId' in t ? t.beatId : 'fromBeatId' in t ? t.fromBeatId : t.fromNoteId
    )
    const to =
      'toBeatId' in t
        ? refs.get(t.toBeatId)
        : 'toNoteId' in t
          ? refs.get(t.toNoteId)
          : from
    if (!from || !to) continue // 悬空引用已由编谱回读层拒绝。
    const parameters = Object.entries(t)
      .filter(([k]) => k !== 'id' && !k.endsWith('Id'))
      .sort()
    result[from.index].items.push(
      JSON.stringify([
        parameters,
        from.tick,
        from.string,
        to.index - from.index,
        to.tick,
        to.string
      ])
    )
    for (let i = from.index + 1; i <= to.index; i++) result[i].continued = true
  }
  return result
}

/** 仅实听的逐音证据可以发起相似性匹配。编配补出的八分音型、同名和弦、
 * 同一段名和长时间笼统的“扫弦”都不能充当独立起音。弱起、末节及休止
 * 保留实际容量；音跨线时保留相对负起点，区别延续和本节重新起音。 */
export function structureEvidence(
  track: ILXMTrack,
  grid: TabGrid,
  analysis: LayerAnalysis,
  issues: readonly AudioIssue[],
  forWriting = false
) {
  const { performance } = analysis
  const marks = techniques(track)
  const sections = analysis.sections.filter(
    (s) => !['rest', 'silence', 'unknown'].includes(s.role)
  )
  const gaps = issues.filter((q) => q.kind === 'gap')
  let chord:
    ILXMTrack['measures'][number]['chordSymbols'][number]['chord'] | null = null
  const notes = [...grid.lead, ...grid.instruments]
  return grid.bars.map((bar, i) => {
    const m = track.measures[i]
    const { start, end, frame, endFrame } = bar
    const overlaps = (s: { startFrame: number; endFrame: number }) =>
      s.startFrame < endFrame && s.endFrame > frame
    const span = (s: { startFrame: number; endFrame: number }) => [
      grid.tick(Math.max(s.startFrame, frame)) - start,
      grid.tick(Math.min(s.endFrame, endFrame)) - start
    ]
    const meter = JSON.stringify([bar.meter, end - start])
    const source: {
      voice: string
      pitch: number | undefined
      at: number
      off: number
    }[] = notes
      .filter((n) => n.start < end && n.end > start)
      .map((n) => ({
        voice: n.voice,
        pitch: n.soundingMidi,
        at: n.start - start,
        off: n.end - start
      }))
    const gestures = performance.accompaniment.filter(overlaps)
    for (const g of gestures) {
      if (g.midi === undefined && !g.direction) continue
      source.push({
        voice: g.kind,
        // 扫弦方向属于奏法，不是尾音的音高，换扫向不能独自构成换房证据。
        pitch: g.midi,
        at: grid.tick(g.startFrame) - start,
        off: grid.tick(g.endFrame) - start
      })
    }
    const heard = (performance.techniques ?? []).filter(overlaps)
    const symbols = new Map(m.chordSymbols.map((s) => [s.beatId, s.chord]))
    const guitar = m.beats.map((b) => {
      chord = symbols.get(b.id) ?? chord
      return [
        b.tick,
        b.rhythm,
        b.kind,
        chord,
        b.notes.map((n) => [n.string, n.fret]).sort()
      ]
    })
    const events = new Map(m.numberedVoice.events.map((e) => [e.id, e.tick]))
    const words = m.lyrics.map((l) => [events.get(l.eventId), l.verse, l.text])
    const section = sections.find(
      (s) => overlaps(s) && grid.tick(s.startFrame) === start
    )
    const role = section?.role ?? sections.find(overlaps)?.role
    return {
      meter,
      role,
      section: section?.role,
      boundary: !!section || !!m.sectionLabel,
      plainEnd: m.barline === 'single',
      gap:
        gaps.some(overlaps) ||
        m.numberedVoice.events.some((e) => e.kind === 'gap'),
      continued:
        marks[i].continued ||
        track.measures[i - 1]?.numberedVoice.tuplets.some((t) => t.crossBar) ||
        source.some((n) => n.at < 0) ||
        heard.some((t) => t.startFrame < frame) ||
        m.beats[0]?.notes.some((n) => n.fret === '-'),
      source,
      // 留出至少八分音符的收束，避免把一格内的时值抖动当成换房边界。
      release:
        source.length > 0 && source.every((n) => n.off <= end - start - 480),
      attacks: source.filter((n) => n.at >= 0 && n.at < end - start).length,
      pitches: JSON.stringify(source.map((n) => [n.voice, n.pitch])),
      lead: JSON.stringify(source.filter((n) => n.voice === 'lead')),
      words: JSON.stringify(words),
      guitar: JSON.stringify(guitar),
      harmony: JSON.stringify(
        analysis.chords
          .filter(overlaps)
          // 原始边界可能只比节线早几帧；该和弦在下一节确实响起，却在本节
          // 量化为零拍。仅排除跨线的零宽投影，不忽略真正的节内短和弦，也不
          // 修改来源帧。旧版校对沿用原比较口径，写谱后还会逐拍核对有效指型。
          .filter(
            (c) =>
              !forWriting ||
              (c.startFrame >= frame && c.endFrame <= endFrame) ||
              grid.tick(c.startFrame) === grid.tick(c.endFrame) ||
              span(c)[1] > span(c)[0]
          )
          .map((c) => [...span(c), c.root, c.quality, c.bass])
      ),
      technique: JSON.stringify([
        marks[i].items.sort(),
        gestures.map((g) => [...span(g), g.kind, g.direction, g.midi]),
        heard.map((t) => [
          ...span(t),
          t.kind,
          t.string,
          t.fret,
          t.targetFret,
          t.midi,
          t.targetMidi
        ])
      ])
    }
  })
}

export type StructureBar = ReturnType<typeof structureEvidence>[number]

/** 一格容差只用于找到需要对听的多节乐句，不能据此宣称节奏一致或复用本遍。
 * 音序、声部、重起数和每个起止拍位均需对应；单个小节的简写另要求零差异。 */
export function samePhrase(a: StructureBar, b: StructureBar) {
  return (
    !a.gap &&
    !b.gap &&
    a.meter === b.meter &&
    a.pitches === b.pitches &&
    a.source.every(
      (n, i) =>
        Math.abs(n.at - b.source[i].at) <= 120 &&
        Math.abs(n.off - b.source[i].off) <= 120
    )
  )
}

export function differences(a: StructureBar, b: StructureBar) {
  const reasons = []
  if (a.words !== b.words) reasons.push('唱词或字位')
  if (a.technique !== b.technique) reasons.push('技巧或奏法')
  if (a.harmony !== b.harmony) reasons.push('和声')
  if (a.guitar !== b.guitar) reasons.push('六线伴奏')
  if (JSON.stringify(a.source) !== JSON.stringify(b.source))
    reasons.push('起音或时值')
  return reasons
}
