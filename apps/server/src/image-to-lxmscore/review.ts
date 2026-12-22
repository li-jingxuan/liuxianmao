// @env node
import { isDeepStrictEqual } from 'node:util'
import {
  reviewMinimumMs,
  reviewPublishReserveMs,
  reviewTimeoutMs
} from './constants.ts'
import type { ModelQueue } from './model-queue.ts'
import { correctionSchema } from './model/schema.ts'
import type { Correction, RecognizedTabPage } from './model/types.ts'
import type { RecognizedNumberedEvent } from './model/numbered.ts'
import type { RecognizedTechnique } from './model/techniques.ts'
import { resolveDiagram } from './score/chord-diagram.ts'
import { buildScore } from './score/build.ts'
import { missingLayers, type CoverageIssue } from './score/coverage.ts'
import type { RecognitionModel, ReviewTarget, UploadedImage } from './types.ts'

type Score = ReturnType<typeof buildScore>

/** 全批只选一张原图。多个独立漏层页无法通过一次复核挽救，直接返回全部页的问题。 */
function selectTarget(
  issues: CoverageIssue[],
  pages: RecognizedTabPage[]
): ReviewTarget | undefined {
  if (missingLayers(issues).length > 1) return
  const priority = { missing: 0, sound: 1, local: 2 }
  const ordered = issues.toSorted(
    (a, b) =>
      priority[a.level] - priority[b.level] ||
      a.pageNumber - b.pageNumber ||
      a.range.first - b.range.first
  )
  if (!ordered.length) return
  const pageNumber = ordered[0].pageNumber
  const ranges = ordered
    .filter((issue) => issue.pageNumber === pageNumber)
    .map((issue) => issue.range)
  // 纯歌词行没有可挂字的事件时，模型需要给出位置和时值。只在空小节授权新增 gap，
  // 不允许写入旋律或标记。该授权本身不算缺口，仍以最终挂接的有效文字判断是否改善。
  const page = pages[pageNumber - 1]
  for (const { first, last, lyrics, numbered } of page.systems ?? []) {
    if (
      lyrics.state !== 'present' ||
      numbered.state !== 'absent' ||
      !ranges.some((r) => r.field === 'lyrics' && r.first === first)
    )
      continue
    for (let measure = first; measure <= last; measure++) {
      if (page.measures[measure - 1].numberedEvents?.length) continue
      ranges.push({
        field: 'numbered',
        first: measure,
        last: measure,
        reason: '仅可用带歌词的 gap 补回可定位的文字，不可添加音符',
        gapsOnly: true
      })
    }
  }
  return { pageNumber, ranges }
}

/** 允许补全未识别的字及其他段落，不允许用新增数量抵消已识别歌词被移除或改写。 */
function preservesLyrics(
  before: RecognizedNumberedEvent['lyrics'],
  after: RecognizedNumberedEvent['lyrics']
) {
  return before.every(
    ({ verse, text }) =>
      !text?.trim() ||
      after.some((item) => item.verse === verse && item.text === text)
  )
}

/**
 * 模型返回整个小节的集合。允许重排和补入漏项，但不能用另一种技巧或弧线顶替原有标记。
 * 逐项消耗旧记录，防止同一项被重复匹配。跨出授权范围的连接只能原样保留，不能新增。
 */
function preservesMarks<T>(
  before: T[] | undefined,
  after: T[],
  outside: (mark: T) => boolean
) {
  const remaining = [...after]
  for (const mark of before ?? []) {
    const index = remaining.findIndex((item) => isDeepStrictEqual(item, mark))
    if (index < 0) return false
    remaining.splice(index, 1)
  }
  return !remaining.some(outside)
}

/**
 * 首轮允许从前页找 H 的起音，但复核时模型只能看到目标范围。旧协议只提供目标拍，
 * 所以还要沿同弦回查起音是否在授权范围内。休止、方向与品位仍交给合谱统一判断。
 */
function outsideTechniques(
  mark: RecognizedTechnique,
  page: RecognizedTabPage,
  measure: number,
  allowed: (index: number) => boolean
) {
  if ('edge' in mark) return true
  if ('toMeasure' in mark) return !allowed(mark.toMeasure)
  if (mark.type !== 'hammerOn') return false
  for (let current = measure; current > 0 && allowed(current); current--) {
    const beats = page.measures[current - 1].beats
    const end = current === measure ? mark.beat - 1 : beats.length
    if (
      beats
        .slice(0, end)
        .some((beat) => beat.notes.some((note) => note.string === mark.string))
    )
      return false
  }
  return true
}

/** 在页副本应用全部补丁。任意一项越界、重复或篡改未授权内容时丢弃整组，绝不部分写回。 */
function correctedPage(
  original: RecognizedTabPage,
  target: ReviewTarget,
  patch: Correction
) {
  if (patch.pageNumber !== target.pageNumber || !patch.changes.length) return
  const page = structuredClone(original)
  const seen = new Set<string>()
  const permitted = (field: string, measure: number, beat?: number) =>
    target.ranges.some(
      (range) =>
        range.field === field &&
        measure >= range.first &&
        measure <= range.last &&
        (range.beat === undefined || range.beat === beat)
    )
  const diagrams = (page.diagrams ??= [])
  // 无效的悬空引用也要预留编号，否则给某一拍分配新图时可能顺带让另一拍误绑定。
  const references = (p: RecognizedTabPage) =>
    new Set(
      p.measures.flatMap((bar) => bar.beats.map((beat) => beat.diagramRef))
    )
  const before = references(original)
  const ids = new Set([...before, ...diagrams.map(({ id }) => id)])
  let freshId = 1
  for (const change of patch.changes) {
    const { field, measure } = change
    const bar = page.measures[measure - 1]
    if (
      !bar ||
      !permitted(field, measure, 'beat' in change ? change.beat : undefined)
    )
      return
    const key = `${field}/${measure}/${'beat' in change ? change.beat : 'event' in change ? change.event : 0}`
    if (seen.has(key)) return
    seen.add(key)
    switch (change.field) {
      case 'diagrams': {
        const beat = bar.beats[change.beat - 1]
        if (
          !beat ||
          !change.chord.trim() ||
          change.diagram.visibility !== 'clear' ||
          !resolveDiagram(change.diagram) ||
          (beat.chord && beat.chord !== change.chord)
        )
          return
        // 整行缺图只允许补缺口。原图已经清晰且可用时，只有明确定位的试听冲突才允许换图。
        const old = original.diagrams?.find(
          (item) => item.id === beat.diagramRef
        )
        if (
          old?.visibility === 'clear' &&
          resolveDiagram(old) &&
          !target.ranges.some(
            (range) =>
              range.field === field &&
              range.first === measure &&
              range.beat === change.beat
          )
        )
          return
        while (ids.has(freshId)) freshId++
        ids.add(freshId)
        diagrams.push({ ...change.diagram, id: freshId })
        beat.chord = change.chord
        beat.diagramRef = freshId
        break
      }
      case 'lyrics': {
        const event = bar.numberedEvents?.[change.event - 1]
        if (
          !event ||
          seen.has(`numbered/${measure}/0`) ||
          !preservesLyrics(event.lyrics, change.lyrics)
        )
          return
        event.lyrics = change.lyrics
        break
      }
      case 'numbered': {
        if (
          target.ranges.some(
            (range) => range.gapsOnly && range.first === measure
          ) &&
          (change.marks.length ||
            change.events.some((event) => event.kind !== 'gap') ||
            !change.events.some((event) => event.lyrics.length))
        )
          return
        if ([...seen].some((item) => item.startsWith(`lyrics/${measure}/`)))
          return
        // 原序号也可能被其他小节的弧线引用。不能只校验最终数量，否则补回一个音的同时
        // 也可能把前音改成别的音高，或移动已经挂字的事件。允许在原有等长留白上补录。
        const prior = bar.numberedEvents ?? []
        for (const [i, event] of prior.entries()) {
          const next = change.events[i]
          if (!next || !preservesLyrics(event.lyrics, next.lyrics)) return
          if (event.rhythm && !isDeepStrictEqual(event.rhythm, next.rhythm))
            return
          if (
            event.kind !== 'gap' &&
            (event.kind !== next.kind ||
              !isDeepStrictEqual(event.tokens, next.tokens))
          )
            return
        }
        if (
          !permitted('lyrics', measure) &&
          change.events.some(
            (event, i) =>
              !isDeepStrictEqual(event.lyrics, prior[i]?.lyrics ?? [])
          )
        )
          return
        // 页内连接也要检查远端。已有跨行、跨页引用可以照抄，不能凭本行的授权新增范围外的连接。
        if (
          !preservesMarks(
            bar.numberedMarks,
            change.marks,
            (mark) =>
              mark.type !== 'fermata' &&
              (!mark.from || !mark.to || !permitted(field, mark.to.measure))
          )
        )
          return
        bar.numberedEvents = change.events
        bar.numberedMarks = change.marks
        break
      }
      case 'techniques':
        if (
          !preservesMarks(bar.techniques, change.techniques, (mark) =>
            outsideTechniques(mark, page, measure, (index) =>
              permitted(field, index)
            )
          )
        )
          return
        bar.techniques = change.techniques
        break
    }
  }
  // 旧图若仍被本页别处使用必须原样保留。只移除本次替换导致的孤立图号。
  const after = references(page)
  page.diagrams = diagrams.filter(({ id }) => !before.has(id) || after.has(id))
  return page
}

/** 比较同页、同位置的缺口。不能用补好一行抵消另一行新引入的错误。 */
function improves(before: Score, after: Score) {
  function key({ pageNumber, range, level }: CoverageIssue) {
    return `${pageNumber}/${range.first}/${range.last}/${range.field}/${level === 'sound' ? range.beat : 'count'}`
  }
  const prior = new Map(before.issues.map((issue) => [key(issue), issue]))
  let improved = false
  for (const issue of after.issues) {
    const old = prior.get(key(issue))
    if (
      !old ||
      old.distance < issue.distance ||
      (issue.level === 'missing' && old.level !== 'missing')
    )
      return false
    if (old.distance > issue.distance) improved = true
    prior.delete(key(issue))
  }
  if (!improved && !prior.size) return false
  // 数量变化已在上面逐行比较。其余复核提示按位置、内容及出现次数检查，新增一条也不接受。
  const notices = new Set(
    [...before.issues, ...after.issues].map((issue) => issue.notice)
  )
  const existing = new Map<string, number>()
  for (const review of before.reviews) {
    if (notices.has(review)) continue
    const id = JSON.stringify(review)
    existing.set(id, (existing.get(id) ?? 0) + 1)
  }
  for (const review of after.reviews) {
    if (notices.has(review)) continue
    const id = JSON.stringify(review)
    const count = existing.get(id)
    if (!count) return false
    existing.set(id, count - 1)
  }
  return true
}

/** 给合谱、试听和落盘留 10 秒。实图短补丁约需 14 秒，剩余不足 15 秒不再发起，最多用 90 秒。
 * 上游即使忽略取消，也不能阻止本批结束；迟到结果没有合谱和发布入口。
 */
export async function reviewScore(
  first: Score,
  pages: RecognizedTabPage[],
  images: readonly UploadedImage[],
  model: RecognitionModel,
  queue: ModelQueue,
  signal: AbortSignal,
  deadline: number
): Promise<Score> {
  signal.throwIfAborted()
  const target = selectTarget(first.issues, pages)
  const review = model.review
  const now = Date.now()
  const expires = Math.min(
    now + reviewTimeoutMs,
    deadline - reviewPublishReserveMs
  )
  const budget = expires - now
  if (!target || !review || budget < reviewMinimumMs) return first
  // 首轮名额在合谱前已归还。复核从队尾重新申请，排队消耗局部预算；局部到期
  // 仅取消补丁，整批取消则必须连同后续合谱和发布一起停止。
  const timer = new AbortController()
  const timeout = setTimeout(() => timer.abort(), budget)
  const local = AbortSignal.any([signal, timer.signal])
  const index = target.pageNumber - 1
  try {
    const result = await queue.run(local, expires, async () => {
      if (expires - Date.now() < reviewMinimumMs) return
      return review.call(model, images[index], pages[index], target, local)
    })
    signal.throwIfAborted()
    if (!result || local.aborted || Date.now() >= expires) return first
    const page = correctedPage(
      pages[index],
      target,
      correctionSchema.parse(result)
    )
    if (!page) return first
    const candidate = buildScore(pages.with(index, page))
    return Date.now() < expires && improves(first, candidate)
      ? candidate
      : first
  } catch {
    // 复核自身的模型异常、坏补丁或试合谱失败不能覆盖首轮可用内容。整批取消则必须继续向外传播。
    signal.throwIfAborted()
    return first
  } finally {
    clearTimeout(timeout)
  }
}
