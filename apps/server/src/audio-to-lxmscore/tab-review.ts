import {
  audioNumberedToken,
  calculateRhythmTicks,
  type AudioBinding,
  type ILXMTrack
} from '@liuxianmao/lxm-editor'
import type { LayerAnalysis } from './integration-contract.ts'
import type { TabGrid } from './tab-grid.ts'
import { scheduleUnits } from './tab-syllables.ts'

/** 一期冻结规则：同一个持续音可能承载多个字。只有每个汉字都有独立时间证据、均指向
 * 同一源音、每段能写成至少十六分的单一时值，才允许分片。全组共同寻找
 * 在 80 ms 内最接近实际字首的切点；首尾冻结，不能按字数插值或改变音高。
 * 多音组、英文、跨节或任一切点无解均保持原文连写，留给人工继续校对。 */
export function lyricSchedule(
  analysis: LayerAnalysis,
  grid: TabGrid,
  legacy: boolean
) {
  if (analysis.performance.revision === 2) return scheduleUnits(analysis, grid)
  const { lyrics, alignments = [] } = analysis.performance
  const grouped = new Map<string, string>()
  const notes = new Map(grid.lead.map((n) => [n.noteId, n]))
  for (const { noteId, text } of lyrics) {
    if (!notes.has(noteId) || !text.trim())
      throw new Error('歌词没有对应的主唱起音。')
    grouped.set(noteId, (grouped.get(noteId) ?? '') + text)
  }
  const trace = new Map<string, typeof alignments>()
  for (const a of alignments)
    for (const id of a.lyricNoteIds) {
      const row = trace.get(id) ?? []
      row.push(a)
      trace.set(id, row)
    }
  const schedule = new Map<number, string>()
  for (const [id, text] of grouped) {
    const n = notes.get(id)!
    schedule.set(n.start, text)
    const spans = trace.get(id)
    const chars = [...text]
    if (
      legacy ||
      !spans ||
      !/^\p{Script=Han}{2,4}$/u.test(text) ||
      chars.length !== spans.length ||
      n.end - n.start < 240 * chars.length ||
      grid.bars.some((b) => b.start > n.start && b.start < n.end) ||
      spans.some(
        (s, i) =>
          s.lyricNoteIds.length !== 1 ||
          s.endFrame <= n.startFrame ||
          s.startFrame >= n.endFrame ||
          s.endFrame <= s.startFrame ||
          (i > 0 &&
            (s.startFrame <= spans[i - 1].startFrame ||
              spans[i - 1].endFrame - s.startFrame >
                analysis.source.sampleRate * 0.08))
      )
    )
      continue
    const lengths = [240, 360, 480, 720, 960, 1440, 1920, 2880, 3840]
    // 首字可能在已经持续的音中间才出现；若差值超过容差，起音本身仍占
    // 完整时值且不写字。首字和后续字一起求解，不能把第一字提前到原起音。
    const late =
      grid.original(spans[0].startFrame) - n.start > grid.perSecond * 0.08
    let paths = [{ ticks: [n.start], cost: 0 }]
    for (const s of spans.slice(late ? 0 : 1)) {
      const target = grid.original(s.startFrame)
      paths = paths.flatMap((path) =>
        lengths.flatMap((length) => {
          const at = path.ticks.at(-1)! + length
          const error = Math.abs(at - target)
          if (
            at > n.end - 240 ||
            error > grid.perSecond * 0.08 ||
            at >= grid.original(s.endFrame)
          )
            return []
          return [{ ticks: [...path.ticks, at], cost: path.cost + error ** 2 }]
        })
      )
    }
    const best = paths
      .filter((p) => lengths.includes(n.end - p.ticks.at(-1)!))
      .sort((a, b) => a.cost - b.cost)[0]
    if (best) {
      if (late) schedule.delete(n.start)
      best.ticks
        .slice(late ? 1 : 0)
        .forEach((at, i) => schedule.set(at, chars[i]))
    }
  }
  return schedule
}

/** 吉他播放不读取简谱，播放成功不能证明主唱正确。回读后逐片检查节内位置、
 * 源音、实音唱名、连线和字。一个源音的全部片段必须连续且刚好覆盖量化区间，
 * 即便两次起音音高相同，也不允许共用一条跨起音的延音线。 */
export function verifyVocals(
  track: ILXMTrack,
  grid: TabGrid,
  analysis: LayerAnalysis,
  bindings: AudioBinding[],
  schedule: ReadonlyMap<number, string>
) {
  const one = analysis.keyRegions[0].oneMidi
  const sources = new Map(grid.lead.map((n) => [n.noteId, n]))
  const bound = new Map(
    bindings.filter((b) => b.numberedItemId).map((b) => [b.numberedItemId, b])
  )
  const ties = new Map(
    track.numberedMarks.flatMap((m) =>
      m.type === 'tie' ? [[m.toItemId, m.fromItemId] as const] : []
    )
  )
  const words = new Map<string, string>()
  const written = new Map<string, string>()
  for (const { noteId, text } of analysis.performance.lyrics)
    words.set(noteId, (words.get(noteId) ?? '') + text)
  const last = new Map<string, { end: number; id: string }>()
  for (const [i, m] of track.measures.entries()) {
    const bar = grid.bars[i]
    let at = bar.start
    const lyrics = new Map(m.lyrics.map((l) => [l.eventId, l.text]))
    for (const e of m.numberedVoice.events) {
      const actual = calculateRhythmTicks(e.rhythm)
      if (!actual.ok || at !== bar.start + e.tick)
        throw new Error('简谱节奏不连续。')
      if (e.kind === 'notes') {
        const item = e.items[0]
        const b = bound.get(item.id)
        const n = b && sources.get(b.noteId)
        if (
          !b ||
          !n ||
          b.measure !== i + 1 ||
          b.tick !== e.tick ||
          b.tabNoteId ||
          item.token !== audioNumberedToken(n.soundingMidi, one)
        )
          throw new Error('人声源音与简谱不一致。')
        const previous = last.get(n.noteId)
        if (
          at !== (previous?.end ?? n.start) ||
          ties.get(item.id) !== previous?.id ||
          lyrics.get(e.id) !== schedule.get(at)
        )
          throw new Error('人声时值、延音或歌词错位。')
        last.set(n.noteId, { end: at + actual.ticks, id: item.id })
        const text = lyrics.get(e.id)
        if (text) written.set(n.noteId, (written.get(n.noteId) ?? '') + text)
        lyrics.delete(e.id)
        bound.delete(item.id)
      }
      at += actual.ticks
    }
    if (at !== bar.end || lyrics.size) throw new Error('人声小节不完整。')
  }
  if (
    bound.size ||
    grid.lead.some(
      (n) =>
        last.get(n.noteId)?.end !== n.end ||
        written.get(n.noteId) !== words.get(n.noteId)
    )
  )
    throw new Error('存在未还原的人声起音或收音。')
}
