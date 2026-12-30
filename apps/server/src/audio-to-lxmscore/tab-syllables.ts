import type { LayerAnalysis } from './integration-contract.ts'
import { spell, type TabGrid, type TimedNote } from './tab-grid.ts'
import { validateVocalUnits } from './vocal.ts'

type Unit = {
  startFrame: number
  endFrame: number
  text: string
  independent: boolean
}
type Path = { starts: number[]; cuts: number; cost: number }

// 先比较新增的连线数量，再比较字首偏差。时间误差上限已在枚举前限定，
// 不能让更近的一格挤走已有小节线，徒增一段无词的延音。
const compare = (a: Path, b: Path) => a.cuts - b.cuts || a.cost - b.cost

/** 二期只在已冻结的连续同音里排字。允许借用跨节延音的下一片；若移动一个
 * 字首会把任一侧挤成三十二分，或必须另加无字延音来拼时值，宁可保留连写。
 * 休止、换音和拍号变化完全由原声部负责，此处不能移动源音边界。 */
function place(n: TimedNote, units: Unit[], grid: TabGrid) {
  if (n.end - n.start < Math.max(2, units.length) * 240) return
  const tolerance = grid.perSecond * 0.12
  if (units.length === 1) {
    // 独立字块可能在首音持续中才起唱，之后还可拖腔至其他音。只用本音
    // 的字首；一条听写分配给多个字位时，没有各自独立的时间，不作推断。
    // 原始和量化起音都须与字首的 ±120ms 窗互不相交，排除普通量化偏差。
    const [u] = units
    const target = grid.original(u.startFrame)
    if (
      !u.independent ||
      target - Math.max(n.start, grid.original(n.startFrame)) <=
        2 * tolerance ||
      target >= n.end
    )
      return
    // 只复用同节内原时值就需要的两片，不为独字切音或换节。后片须在
    // 原音收束前、与实测字音重合，两片均至少十六分；无解仍在首片落字。
    const bar = grid.bars.find((b) => b.start <= n.start && n.end <= b.end)
    if (!bar) return
    const parts = spell(n.start - bar.start, n.end - bar.start)
    if (parts.length !== 2) return
    const at = bar.start + parts[1].tick
    if (
      at - n.start >= 240 &&
      n.end - at >= 240 &&
      Math.abs(at - target) <= tolerance &&
      at < grid.original(Math.min(n.endFrame, u.endFrame))
    )
      return [at]
    return
  }
  const bars = grid.bars.filter((b) => b.start < n.end && b.end > n.start)
  function readable(left: number, right: number) {
    for (const b of bars) {
      const start = Math.max(b.start, left),
        end = Math.min(b.end, right)
      if (start >= end) continue
      if (
        end - start < 240 ||
        spell(start - b.start, end - b.start).length !== 1
      )
        return false
    }
    return true
  }
  // 对齐层采用 120ms 的字首容差。源音已经固定；允许第一字的发音早于
  // 旋律进入，但每个字必须真实覆盖自己所在的音段。后字不能越过收音借下一音。
  const onset = (u: Unit) => grid.original(u.startFrame)
  const release = (u: Unit) => grid.original(u.endFrame)
  let paths: Path[] = [{ starts: [], cuts: 0, cost: 0 }]
  for (const [i, u] of units.entries()) {
    const target = onset(u)
    if (
      target >= n.end ||
      release(u) <= n.start ||
      (i &&
        (target <= onset(units[i - 1]) ||
          release(units[i - 1]) - target > grid.perSecond * 0.08))
    )
      return
    // 只枚举实测字首附近的可写格点，绝不按字数平分。第一字已覆盖起音时
    // 不加空片；明显晚入时才允许前面保留一段原音，优先使用已有小节线。
    const anchored = !i && target - n.start <= grid.perSecond * 0.08
    const first = anchored
      ? n.start
      : Math.max(n.start, Math.ceil((target - tolerance) / 120) * 120)
    const last = anchored ? n.start : Math.min(n.end - 240, target + tolerance)
    const next: Path[] = []
    for (let at = first; at <= last; at += 120) {
      if (at >= release(u)) continue
      let best: Path | undefined
      for (const path of paths) {
        const prev = path.starts.at(-1) ?? n.start
        if ((i || at !== n.start) && (at <= prev || !readable(prev, at)))
          continue
        if (i && at <= onset(units[i - 1])) continue
        // 到达同一格点以后，可选的后续时值完全相同；仅留最优前缀。
        const existing = at === n.start || bars.some((b) => b.start === at)
        const candidate = {
          starts: [...path.starts, at],
          cuts: path.cuts + (existing ? 0 : 1),
          cost: path.cost + (at - target) ** 2
        }
        if (!best || compare(candidate, best) < 0) best = candidate
      }
      if (best) next.push(best)
    }
    if (!next.length) return
    paths = next
  }
  return paths.filter((p) => readable(p.starts.at(-1)!, n.end)).sort(compare)[0]
    ?.starts
}

/** 独立音节是唯一允许拆词的依据。一次观测若同时覆盖多音，其逐音文本
 * 已由听写层分配，不再推断音节内部边界。缺字、重复引用或重排必须拒收，
 * 不能因为连写后的显示看起来相同而丢掉来源。 */
export function scheduleUnits(analysis: LayerAnalysis, grid: TabGrid) {
  validateVocalUnits(analysis.performance)
  const { lyrics, alignments = [] } = analysis.performance
  const lead = new Map(grid.lead.map((n) => [n.noteId, n]))
  const groups = new Map<string, Unit[]>()
  for (const a of alignments) {
    const { lyricUnits, lyricNoteIds, startFrame, endFrame } = a
    if (
      !Number.isSafeInteger(startFrame) ||
      !Number.isSafeInteger(endFrame) ||
      startFrame >= endFrame
    )
      throw new Error('逐字时间或音节映射不完整。')
    for (const [i, id] of lyricNoteIds.entries()) {
      const n = lead.get(id),
        text = lyricUnits![i]
      if (
        !n ||
        !text?.trim() ||
        n.startFrame >= endFrame ||
        n.endFrame <= startFrame
      )
        throw new Error('字音缺少相交的原始主唱音。')
      const group = groups.get(id) ?? []
      if (group.length && group.at(-1)!.startFrame >= startFrame)
        throw new Error('同音字首乱序。')
      group.push({
        startFrame,
        endFrame,
        text,
        independent: lyricNoteIds.length === 1
      })
      groups.set(id, group)
    }
  }
  const schedule = new Map<number, string>()
  for (const { noteId, text } of lyrics) {
    // validateVocalUnits 已验证两张表顺序、原文和分组一一对应，上方已检查主唱。
    const n = lead.get(noteId)!,
      units = groups.get(noteId)!
    const starts = place(n, units, grid)
    if (starts) starts.forEach((at, i) => schedule.set(at, units[i].text))
    else schedule.set(n.start, text)
  }
  return schedule
}
