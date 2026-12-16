import type { Layer, RecognizedTabPage } from '../model/types.ts'
import type { RecognitionReview, ReviewTarget } from '../types.ts'
import type { SourceMeasure } from './context.ts'

const labels = {
  diagrams: '和弦指法图',
  numbered: '简谱',
  lyrics: '歌词',
  techniques: '演奏技巧'
}
const layers = Object.keys(labels) as Layer[]

/** 失败等级与文案分开保存，调度不依赖中文提示匹配。只有明确整层缺失和不可信的页边界阻断交付。 */
export interface CoverageIssue {
  pageNumber: number
  level: 'missing' | 'sound' | 'local'
  range: ReviewTarget['ranges'][number]
  distance: number
  /** 行计数文案中有动态数字，复核时按缺口距离比较，不能要求提示文字逐字相同。 */
  notice?: RecognitionReview
}

/** 清单本身不可靠时禁止按猜测的小节位置打补丁。缺清单的旧测试替身仍可单测合谱，真实响应由严格结构要求必填。 */
export function invalidBoundaries(pages: readonly RecognizedTabPage[]) {
  return pages.flatMap(({ systems, measures }, index) => {
    if (systems === undefined && measures.length) return []
    let next = 1
    const valid =
      systems?.length &&
      systems.every(({ first, last }) => {
        if (first !== next || !Number.isSafeInteger(last) || last < first)
          return false
        next = last + 1
        return true
      })
    return valid && next === measures.length + 1 ? [] : [index + 1]
  })
}

/** 以最终有效内容为准。计数器位于每次试合谱的局部作用域，不能污染首轮或另一批请求。 */
export function createCoverage(
  pages: readonly RecognizedTabPage[],
  reviews: RecognitionReview[]
) {
  const counts = pages.flatMap((page) =>
    page.measures.map(() => ({
      diagrams: 0,
      numbered: 0,
      lyrics: 0,
      techniques: 0
    }))
  )
  const issues: CoverageIssue[] = []
  function count(measureNumber: number, layer: Layer, amount: number) {
    counts[measureNumber - 1][layer] += amount
  }

  // 从试听检查直接接收生效和弦的原始位置。只复核取音失败的指法，同一拍被多弦、反复引用只记一次。
  const unresolved = new Set<string>()
  function missingSound(
    { pageNumber, localNumber }: SourceMeasure,
    beat: number
  ) {
    const key = `${pageNumber}/${localNumber}/${beat}`
    if (unresolved.has(key)) return
    unresolved.add(key)
    issues.push({
      pageNumber,
      level: 'sound',
      distance: 1,
      range: {
        first: localNumber,
        last: localNumber,
        beat,
        field: 'diagrams',
        reason: `核对第 ${beat} 拍指法和实际发声`
      }
    })
  }

  function finish() {
    let offset = 0
    for (const [index, page] of pages.entries()) {
      const pageNumber = index + 1
      const systems = page.systems ?? []
      for (const field of layers) {
        const actual = counts
          .slice(offset, offset + page.measures.length)
          .map((values) => values[field])
        // 一个明确出现的简谱或歌词位置就构成可见证据。指法图和技巧至少两处才属于成组缺失。
        const expected = systems.reduce((total, line) => {
          const { state, count } = line[field]
          if (state !== 'present') return total
          // 可见但数不清时只承认至少一处，不能用负值、小数或模型给出的零抵消可见证据。
          return (
            total +
            (count !== null && Number.isSafeInteger(count) && count > 0
              ? count
              : 1)
          )
        }, 0)
        const missing =
          expected >=
            (field === 'diagrams' || field === 'techniques' ? 2 : 1) &&
          !actual.some(Boolean)
        for (const { first, last, ...line } of systems) {
          const { state, count } = line[field]
          const found = actual.slice(first - 1, last).reduce((a, b) => a + b, 0)
          const known =
            count !== null && Number.isSafeInteger(count) && count > 0
          const expectedCount =
            state === 'absent' ? 0 : state === 'present' && known ? count : null
          if (
            state !== 'uncertain' &&
            !(state === 'present' && !found) &&
            (expectedCount === null || expectedCount === found)
          )
            continue
          const reason =
            state === 'uncertain'
              ? `${labels[field]}可见性不确定`
              : `${labels[field]}与原图清单不符（识得 ${found} 处）`
          const range = { first, last, field, reason }
          const notice = {
            pageNumber,
            measureNumber: offset + first,
            message: `本行${reason}，请对照原图复核。`
          }
          reviews.push(notice)
          issues.push({
            pageNumber,
            level: missing ? 'missing' : 'local',
            range,
            notice,
            distance:
              expectedCount === null ? 1 : Math.abs(expectedCount - found) || 1
          })
        }
      }
      offset += page.measures.length
    }
    return issues
  }
  // 只向服务日志提供总数。提示文案、原图、歌词以及具体音符不应作为日志参数传递。
  function totals() {
    const result = { diagrams: 0, numbered: 0, lyrics: 0, techniques: 0 }
    for (const bar of counts)
      for (const field of layers) result[field] += bar[field]
    return result
  }
  return { count, missingSound, finish, totals }
}

export function missingLayers(issues: CoverageIssue[]) {
  const grouped = new Map<number, Set<string>>()
  for (const { pageNumber, level, range } of issues) {
    if (level !== 'missing') continue
    const names = grouped.get(pageNumber) ?? new Set<string>()
    names.add(labels[range.field])
    grouped.set(pageNumber, names)
  }
  return [...grouped].map(([pageNumber, names]) => ({
    pageNumber,
    message: `第 ${pageNumber} 页未完整识别${[...names].join('、')}，请用原图重试。`
  }))
}
