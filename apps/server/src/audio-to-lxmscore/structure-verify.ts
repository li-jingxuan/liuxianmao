import {
  calculateRhythmTicks,
  createPlaybackPlan,
  type AudioBinding,
  type ILXMDocument,
  type ILXMTrack
} from '@liuxianmao/lxm-editor'
import { checkStructureVisits } from './structure-route.ts'
import type { TabGrid } from './tab-grid.ts'

/** 两遍引用的 ID 必然不同。按节内拍位及数组中的声部位置寻址，连线、
 * 技巧和字位必须指回同一位置。保留完整和弦快照；可见指型图的显示频率
 * 属于排版，不影响演奏。继承和弦按书写顺序计算，避免删节改变下节开头。 */
function indexMusic(track: ILXMTrack) {
  const refs = new Map<string, { index: number; slot: string }>()
  let chord:
    ILXMTrack['measures'][number]['chordSymbols'][number]['chord'] | null = null
  const measures = track.measures.map((m, index) => {
    const ids: string[] = []
    function add(id: string, slot: string) {
      refs.set(id, { index, slot })
      ids.push(id)
    }
    const symbols = new Map(m.chordSymbols.map((s) => [s.beatId, s.chord]))
    let local =
      m.openingChordPlayback === undefined ? chord : m.openingChordPlayback
    const beats = m.beats.map((b) => {
      add(b.id, `b${b.tick}`)
      const symbol = symbols.get(b.id)
      if (symbol) local = chord = symbol
      return [
        b.tick,
        b.rhythm,
        b.kind,
        // 同一快照可从前拍继承，也可因换房显式重申，逐拍核有效和弦。
        local,
        b.notes.map((n) => {
          add(n.id, `b${b.tick}:${n.string}`)
          return [n.string, n.fret]
        })
      ]
    })
    const voice = m.numberedVoice.events.map((e) => {
      add(e.id, `v${e.tick}`)
      return [
        e.tick,
        e.rhythm,
        e.kind,
        e.items.map((item, j) => {
          add(item.id, `v${e.tick}:${j}`)
          return item.token
        })
      ]
    })
    const lyrics = m.lyrics.map((l) => [
      refs.get(l.eventId)?.slot,
      l.verse,
      l.text
    ])
    return {
      ids,
      music: JSON.stringify([
        m.timeSignature,
        m.actualDurationTicks,
        beats,
        voice,
        lyrics
      ]),
      relations: [] as string[]
    }
  })
  // 用相对节距处理主体内合法的跨节延音。技巧即使未被播放器实现，
  // 也必须在重开文件中保留所有参数和两个端点。
  for (const mark of [...track.techniques, ...track.numberedMarks]) {
    const { id: _id, ...fields } = mark
    const endpoints = Object.entries(fields).filter(
      (entry): entry is [string, string] =>
        entry[0].endsWith('Id') && typeof entry[1] === 'string'
    )
    if (!endpoints.length) return
    const owner = refs.get(endpoints[0][1])
    if (!owner) return
    const positions = []
    for (const [key, value] of endpoints) {
      const ref = refs.get(value)
      if (!ref) return
      positions.push([key, ref.index - owner.index, ref.slot])
    }
    measures[owner.index].relations.push(
      JSON.stringify([
        Object.entries(fields).filter(([k]) => !k.endsWith('Id')),
        positions
      ])
    )
  }
  return measures
}

/** 保留每个源音的身份和逐片覆盖，只替换它引用的书写音符。两次到访可指向
 * 同一个书写音，但一次到访内不能把两个来源挤到同一音上，更不能把第二遍
 * 绑回第一遍的原音。入口已验证实响和唱名，此处再核源声部、边界与拍位。 */
function rebind(
  bindings: readonly AudioBinding[],
  grid: TabGrid,
  track: ILXMTrack,
  ids: ReadonlyMap<string, string>
) {
  const notes = new Map(
    [...grid.lead, ...grid.instruments].map((n) => [n.noteId, n])
  )
  const through = new Map<string, number>()
  const used = new Set<string>()
  const result: AudioBinding[] = []
  for (const b of bindings) {
    const source = notes.get(b.noteId)
    const m = track.measures[b.measure - 1]
    const target = ids.get(b.numberedItemId || b.tabNoteId)
    if (
      !source ||
      !m ||
      !target ||
      Boolean(b.numberedItemId) === Boolean(b.tabNoteId) ||
      Boolean(b.numberedItemId) !== (source.voice === 'lead')
    )
      return
    const key = `${b.measure}:${target}`
    const event = b.numberedItemId
      ? m.numberedVoice.events.find(
          (e) =>
            e.kind === 'notes' &&
            e.items.some((item) => item.id === b.numberedItemId)
        )
      : m.beats.find((beat) => beat.notes.some((n) => n.id === b.tabNoteId))
    if (used.has(key) || !event || b.tick !== event.tick) return
    const at = grid.bars[b.measure - 1].start + b.tick
    const duration = calculateRhythmTicks(event.rhythm)
    if (
      !duration.ok ||
      at !== (through.get(b.noteId) ?? source.start) ||
      at + duration.ticks > source.end
    )
      return
    through.set(b.noteId, at + duration.ticks)
    used.add(key)
    result.push(
      b.numberedItemId
        ? { ...b, numberedItemId: target }
        : { ...b, tabNoteId: target }
    )
  }
  if ([...notes.values()].some((n) => through.get(n.noteId) !== n.end)) return
  return result
}

/** 只接受从真实序列化文件重新解码的目标。先走编辑器实际播放计划，逐遍核对
 * 书写 ID、起止 tick 和总步数，再核简谱/歌词及全部吉他发声（含扫弦偏移、
 * 技巧音高曲线和包络）。不按声音数量或吉他试听成功推断人声也正确。 */
export function verifyWrittenStructure(
  linear: ILXMDocument,
  written: ILXMDocument,
  expected: readonly string[],
  grid: TabGrid,
  bindings: readonly AudioBinding[]
) {
  const [a] = linear.score.tracks,
    [b] = written.score.tracks
  // 现有编配只生成独立时值；跨小节连音组需要额外的播放上下文，不能用
  // 普通拍的基础时值做来源验证。遇到未来扩展的格式先保留线性谱。
  if (
    [a, b].some((track) =>
      track.measures.some(
        (m) => m.tuplets.length || m.numberedVoice.tuplets.length
      )
    )
  )
    return
  const original = createPlaybackPlan(linear)
  const plan = createPlaybackPlan(written)
  const visits = checkStructureVisits(plan, expected, grid)
  if (
    !visits ||
    !checkStructureVisits(
      original,
      a.measures.map((m) => m.id),
      grid
    ) ||
    original.bpm !== plan.bpm ||
    original.sounds.length !== plan.sounds.length ||
    a.capo !== b.capo ||
    JSON.stringify(a.tuning) !== JSON.stringify(b.tuning) ||
    linear.score.keySignature !== written.score.keySignature
  )
    return
  const before = indexMusic(a),
    after = indexMusic(b)
  if (!before || !after) return
  const ids = new Map<string, string>()
  for (const [i, v] of visits.entries()) {
    const from = before[i],
      to = after[v.writtenMeasure - 1]
    if (
      !to ||
      from.music !== to.music ||
      from.ids.length !== to.ids.length ||
      JSON.stringify(from.relations) !== JSON.stringify(to.relations)
    )
      return
    from.ids.forEach((id, j) => ids.set(id, to.ids[j]))
  }
  for (const [i, s] of original.sounds.entries()) {
    const mapped = {
      ...s,
      measureId: expected[s.visitIndex],
      beatId: ids.get(s.beatId),
      noteId: s.noteId === null ? null : ids.get(s.noteId)
    }
    if (JSON.stringify(mapped) !== JSON.stringify(plan.sounds[i])) return
  }
  const mapped = rebind(bindings, grid, a, ids)
  if (mapped) return { bindings: mapped, structureVisits: visits }
}
