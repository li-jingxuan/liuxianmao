import { createStore } from 'zustand/vanilla'
import { zipSync } from 'fflate'
import type {
  RecognitionAccessState,
  RecognitionFailure,
  RecognitionResult,
  ScoreRecognition
} from '../../score-recognition'

// 与识谱上传接口一致。页数按当前列表计算，替换原位置不会占用新名额。
export const maxPages = 5
const maxBytes = 10 * 1024 * 1024
// 页号只说明故障发生在哪一页。模型不可用等技术故障无需用户换图。
const replaceable = new Set([
  'NOT_TAB',
  'UNREADABLE_TAB',
  'INVALID_SCORE',
  'IMAGE_TOO_LARGE',
  'UNSUPPORTED_IMAGE_TYPE',
  'ANIMATED_IMAGE',
  'INVALID_IMAGE'
])

export interface RecognitionPage {
  id: number
  file: File
  status?:
    | '等待中'
    | '识别中'
    | '已识别，待合谱'
    | '已替换，待重试'
    | '待确认'
    | '未识别'
    | '转换失败'
    | '转换成功'
    | '已过期'
  reason?: string
}

interface Batch {
  phase:
    | 'draft'
    | 'adjust'
    | 'running'
    | 'repair'
    | 'failed'
    | 'unknown'
    | 'ready'
    | 'expired'
  pages: RecognitionPage[]
  skipped: string[]
  notice: string
  result?: RecognitionResult
  fetching?: 'open' | 'file' | 'zip'
}

const emptyBatch: Batch = { phase: 'draft', pages: [], skipped: [], notice: '' }

/** 刷新期间可能还带着上一次的余额，不能据此放行；缺少余额也不等于额度耗尽。 */
export function readyQuota(state: RecognitionAccessState) {
  return state.phase === 'ready' ? state.quota : undefined
}

function fileProblem(file: File) {
  if (!file.size || file.size > maxBytes) return '图片不能为空或超过 10 MiB'
  // 部分系统不填写 MIME。允许常用扩展名，服务端再核对文件签名、元数据、动画标记和像素上限。
  if (
    file.type
      ? !/^image\/(png|jpeg|webp)$/.test(file.type)
      : !/\.(png|jpe?g|webp)$/i.test(file.name)
  )
    return '仅支持 PNG、JPEG 或 WebP'
}

function failure(error: unknown): RecognitionFailure {
  if (
    typeof error === 'object' &&
    error !== null &&
    'message' in error &&
    typeof error.message === 'string' &&
    'code' in error &&
    typeof error.code === 'string'
  )
    return error as RecognitionFailure
  return { code: 'UNKNOWN', message: '未能完成操作，请稍后重试。' }
}

/** 每个工作区独享批次。切换历史面板、编辑或换谱不会重发请求，也不会把图片写进曲谱历史。 */
export function createRecognitionBatch(host: ScoreRecognition) {
  const { access } = host
  const store = createStore<Batch>(() => emptyBatch)
  const { getState: read, setState: update } = store
  let sequence = 0
  let request: AbortController | undefined
  let timer: ReturnType<typeof setTimeout> | undefined

  function stop() {
    clearTimeout(timer)
    request?.abort()
    request = undefined
  }
  function reset() {
    stop()
    update(emptyBatch, true)
  }
  // 取消只中止本地读取，断线时服务端也可能已发布整谱。逐页进度不能证明最终扣额，
  // 因此仅保留原图和顺序，由用户决定是否重传。余额由宿主在 recognize 结束时刷新。
  function resultUnknown() {
    update({
      phase: 'unknown',
      notice:
        '未收到最终结果。若已生成曲谱，本次已计入额度，重新转换成功会再次扣减。',
      pages: read().pages.map(({ id, file }) => ({
        id,
        file,
        status: '待确认'
      }))
    })
  }
  function adjust() {
    stop()
    if (access && read().phase === 'running') return resultUnknown()
    update(
      {
        ...emptyBatch,
        phase: 'adjust',
        notice: '已保留原图和顺序，请确认谱页连续。',
        pages: read().pages.map((page) =>
          page.reason || page.status === '已替换，待重试'
            ? page
            : { id: page.id, file: page.file }
        )
      },
      true
    )
  }
  // 等待用户确认期间服务可能已经交付整谱或明确失败。只取消在途转换，
  // 不能用过期的确认动作清除已到达的结果、过期计时器或新的取件请求。
  function cancelConversion() {
    if (read().phase === 'running') adjust()
  }
  function select(files: readonly File[], replaceId?: number) {
    // 系统文件选择器打开期间，宿主可能已暂停识谱入口，迟到的选择不能写入本批。
    if (access && !readyQuota(access.getState())) return
    const { phase, pages } = read()
    const editing = phase === 'draft' || phase === 'adjust'
    if (!files.length || (!editing && phase !== 'repair')) return
    if (replaceId !== undefined) {
      const target = pages.find((page) => page.id === replaceId)
      if (!target?.reason) return
      const file = files[0]
      const problem = fileProblem(file)
      if (problem) return update({ notice: problem })
      update({
        notice: '',
        pages: pages.map((page) =>
          page === target
            ? { id: target.id, file, status: '已替换，待重试' }
            : page
        )
      })
      return
    }
    if (!editing) return
    const next = [...pages]
    const skipped: string[] = []
    for (const file of files) {
      const reason = next.length >= maxPages ? '最多 5 张' : fileProblem(file)
      if (reason) skipped.push(`${file.name} · ${reason}`)
      else next.push({ id: ++sequence, file })
    }
    update({ pages: next, skipped, notice: '' })
  }
  function edit(from: number, to?: number) {
    const { phase, pages } = read()
    if ((phase !== 'draft' && phase !== 'adjust') || !pages[from]) return
    const next = [...pages]
    const [item] = next.splice(from, 1)
    if (to === undefined) {
      if (!next.length) return reset()
      update({ pages: next, notice: '请检查剩余谱页是否连续。' })
    } else if (pages[to] && from !== to) {
      next.splice(to, 0, item)
      update({
        pages: next,
        notice: `第 ${from + 1} 页已移至第 ${to + 1} 页。`
      })
    }
  }

  function expire() {
    stop()
    update({
      phase: 'expired',
      fetching: undefined,
      result: undefined,
      notice: '下载链接已过期，已保留原图和顺序。',
      pages: read().pages.map((page) => ({ ...page, status: '已过期' }))
    })
  }

  async function submit() {
    const { phase, pages } = read()
    // 按当前页序的实际张数复核最新快照，覆盖按钮渲染后余额变化和所有手动重试入口。
    // 余量不足时不截断，也不在本地预扣，用户仍能调整后整批提交。
    if (access) {
      const quota = readyQuota(access.getState())
      if (!quota || pages.length > quota.remaining) return
    }
    if (
      phase === 'running' ||
      phase === 'ready' ||
      !pages.length ||
      pages.some((page) => page.reason)
    )
      return
    stop()
    request = new AbortController()
    const { signal } = request
    // 服务按本次上传顺序从 1 编号。独立快照锁定页序，取消后旧回调即使到达也不能更新新列表。
    const batch: RecognitionPage[] = pages.map(({ id, file }) => ({
      id,
      file,
      status: '等待中'
    }))
    update(
      {
        ...emptyBatch,
        phase: 'running',
        pages: [...batch],
        notice: '正在上传并检查图片…'
      },
      true
    )
    try {
      const result = await host.recognize(
        pages.map((page) => page.file),
        (event) => {
          // 即使宿主在已返回终态后又推送缓存进度，也不再改写成品或下一批。
          if (request?.signal !== signal || signal.aborted) return
          const index = event.pageNumber - 1
          const page = batch[index]
          if (!page) return
          if (event.stage === 'failed') {
            batch[index] = replaceable.has(event.code)
              ? { ...page, reason: event.message, status: '转换失败' }
              : { ...page, status: '未识别' }
          } else {
            batch[index] = {
              ...page,
              status:
                event.stage === 'recognizing' ? '识别中' : '已识别，待合谱'
            }
          }
          // 同批谱页并行识别，后页可能先返回。按每页最新状态统计进度，避免把页号当成进度，
          // 也避免 converting 和 succeeded 重复计数。问题页计入已处理数，但不能进入合谱提示。
          const processed = batch.filter(
            (item) => item.status !== '等待中' && item.status !== '识别中'
          ).length
          update({
            pages: [...batch],
            notice: batch.every((item) => item.status === '已识别，待合谱')
              ? '正在合成整谱…'
              : `已处理 ${processed} 页，共 ${batch.length} 页。`
          })
        },
        signal
      )
      if (signal.aborted) return
      const remaining = Date.parse(result.expiresAt) - Date.now()
      if (remaining <= 0) return expire()
      // 只有 completed 带有整谱取件信息。到期撤掉全部入口，已解码的预览由文件流程独立保管。
      timer = setTimeout(expire, remaining)
      update({
        phase: 'ready',
        notice: '',
        result,
        pages: pages.map(({ id, file }) => ({ id, file, status: '转换成功' }))
      })
    } catch (error) {
      if (signal.aborted) return
      const problem = failure(error)
      if (
        access &&
        (problem.code === 'RESULT_UNKNOWN' || problem.code === 'UNKNOWN')
      )
        return resultUnknown()
      // 终态可能只包含最后一次模型故障。合并已有逐页错误，保留此前确认需要换图的谱页。
      for (const issue of problem.pages ?? []) {
        const i = issue.pageNumber - 1
        if (batch[i] && replaceable.has(issue.code))
          batch[i] = { ...batch[i], status: '转换失败', reason: issue.message }
      }
      const repair = batch.some((page) => page.reason)
      // 登录、环境和余额错误由访问面板根据最新状态展示。恢复后不应继续提示登录失效或旧余额。
      const accessProblem =
        access &&
        [
          'SESSION_EXPIRED',
          'FINGERPRINT_REQUIRED',
          'QUOTA_INSUFFICIENT'
        ].includes(problem.code)
      update({
        phase: repair ? 'repair' : 'failed',
        notice:
          accessProblem ||
          (repair &&
            (replaceable.has(problem.code) ||
              problem.code === 'UNRECOGNIZABLE_PAGES'))
            ? ''
            : problem.message,
        pages: batch.map((page) =>
          page.reason || page.status === '已识别，待合谱'
            ? page
            : { ...page, status: '未识别' }
        )
      })
    } finally {
      if (!signal.aborted) request = undefined
    }
  }

  async function retrieve(
    kind: NonNullable<Batch['fetching']>,
    preview?: (name: string, bytes: ArrayBuffer) => void
  ) {
    const { result, fetching } = read()
    if (!result || fetching) return
    if (Date.parse(result.expiresAt) <= Date.now()) return expire()
    request = new AbortController()
    const { signal } = request
    update({ fetching: kind, notice: '' })
    try {
      const bytes = await host.retrieve(result, signal)
      if (signal.aborted) return
      if (Date.parse(result.expiresAt) <= Date.now()) return expire()
      const name = result.fileName
      if (kind === 'open') preview?.(name, bytes)
      else if (kind === 'zip') {
        // 每行指向同一份整谱，压缩包仅收录一次。保持服务端文件的原始字节。
        const zip = zipSync({ [name]: new Uint8Array(bytes) }, { level: 0 })
        await host.save(name.replace(/\.lxm$/i, '.zip'), zip.slice().buffer)
      } else await host.save(name, bytes)
    } catch (error) {
      if (signal.aborted) return
      const problem = failure(error)
      if (problem.code === 'EXPIRED') expire()
      else update({ notice: problem.message })
    } finally {
      if (!signal.aborted) {
        request = undefined
        update({ fetching: undefined })
      }
    }
  }
  return {
    access,
    store,
    reset,
    adjust,
    cancelConversion,
    select,
    edit,
    submit,
    retrieve
  }
}

export type RecognitionBatch = ReturnType<typeof createRecognitionBatch>
