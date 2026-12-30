import type {
  AudioJob,
  AudioJobResponse,
  AudioQuota,
  AudioRequest
} from '@liuxianmao/lxm-editor'
import { active, AudioApi, AudioError, type AudioTransport } from './api'
import { AudioReview, initialState, messageOf } from './review'
import type { AudioState } from './types'

const localRequest: AudioTransport = (path, options) =>
  fetch(path, {
    ...options,
    mode: 'same-origin',
    credentials: 'same-origin',
    cache: 'no-store',
    redirect: 'error'
  })
const timeout = (signal: AbortSignal, ms = 60000) =>
  AbortSignal.any([signal, AbortSignal.timeout(ms)])
const unique = (rows: AudioJob[]) => [
  ...new Map(rows.map((row) => [row.jobId, row])).values()
]

/** 每个登录账号持有自己的工作台会话，侧栏关闭不影响它。请求的生存期分为账号、上传、
 * 当前任务三层；切任务或隐藏只撤销读链路，绝不把连接关闭解释成取消订单。 */
export class AudioSession extends AudioReview {
  private api: AudioApi
  private root = new AbortController()
  private upload?: AbortController
  private reading?: AbortController
  private pending?: string
  private backoff = 0
  private retryTimer?: ReturnType<typeof setTimeout>
  private dayTimer?: ReturnType<typeof setTimeout>
  private listVersion = 0
  private revision = 0
  private hidden = false
  private cancelling = false
  private unknownSince = 0
  constructor(
    private userId?: string,
    private expire?: () => void,
    request: AudioTransport = localRequest
  ) {
    super()
    this.api = new AudioApi(request)
    if (!userId) this.state.status = 'guest'
  }
  private get storageKey() {
    return `lxm:audio:pending:${this.userId}`
  }
  /** 登录浮层可能重建，已在途的请求收到 401 时只通知最近一次提交的宿主回调。 */
  setExpireHandler(expire?: () => void) {
    this.expire = expire
  }
  private remember(id?: string) {
    this.pending = id
    // 只暂存受理不明的随机编号；文件、设置、校对和任务结果都不能跨账号或页面持久化。
    try {
      if (id) sessionStorage.setItem(this.storageKey, id)
      else sessionStorage.removeItem(this.storageKey)
    } catch {
      /* 隐私模式禁用存储时仍可靠集合恢复已受理订单。 */
    }
  }
  start() {
    if (!this.userId) return
    this.root = new AbortController()
    this.state = initialState()
    this.update({})
    try {
      const saved = sessionStorage.getItem(this.storageKey)
      // 会话存储可以被用户清理或改写；只有本机提交生成的 UUID 才能进入查单路径。
      this.pending =
        saved && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(saved)
          ? saved
          : undefined
    } catch {
      /* 仅本次会话内找回。 */
    }
    const signal = this.root.signal
    void this.refresh().then(() => {
      if (!signal.aborted && this.pending && !this.reading) {
        this.unknownSince = Date.now()
        this.update({ status: 'offline' })
        this.retry()
      }
    })
  }
  private abortReads() {
    clearTimeout(this.retryTimer)
    this.reading?.abort()
    this.reading = undefined
  }
  dispose() {
    this.root.abort()
    this.upload?.abort()
    this.upload = undefined
    this.abortReads()
    clearTimeout(this.dayTimer)
    this.clearLocal()
    this.state = { ...initialState(), status: 'guest' }
    this.update({})
  }
  private expired(error: unknown) {
    if (!(error instanceof AudioError) || error.status !== 401) return false
    this.remember()
    this.dispose()
    this.expire?.()
    return true
  }
  private setQuota(quota: AudioQuota) {
    clearTimeout(this.dayTimer)
    this.update({ quota })
    const delay = Date.parse(quota.resetAt) - Date.now()
    if (Number.isFinite(delay))
      this.dayTimer = setTimeout(
        () => void this.refresh(),
        delay > 0 ? delay + 100 : 30000
      )
  }
  async refresh(cursor?: string) {
    const { signal } = this.root
    if (!this.userId || signal.aborted) return false
    const generation = ++this.listVersion
    const revision = this.revision
    try {
      const page = await this.api.list(timeout(signal), cursor)
      if (signal.aborted || generation !== this.listVersion) return false
      const current = this.state.job
      const rows = cursor
        ? unique([...page.jobs, ...this.state.jobs]).sort(
            (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt)
          )
        : page.jobs
      // 列表只负责历史和策略；任何在途阶段、终态和额度都服从较新的单条响应。
      const jobs = rows.map((row) =>
        current?.jobId === row.jobId &&
        (active(current) || revision !== this.revision)
          ? current
          : row
      )
      this.update({
        jobs,
        policy: page.policy,
        nextCursor: page.nextCursor,
        ...(this.state.error === '读取额度和任务记录失败，请重新查询。'
          ? { error: '' }
          : {})
      })
      if (revision === this.revision) this.setQuota(page.quota)
      const found = page.jobs.find(active)
      if (
        found &&
        !current &&
        !this.upload &&
        !this.pending &&
        this.state.status === 'pick' &&
        !this.state.file
      ) {
        this.update({ status: 'busy', job: found, range: found.range })
        this.retry()
      }
      return true
    } catch (error) {
      if (
        !signal.aborted &&
        generation === this.listVersion &&
        !this.expired(error)
      )
        this.update({ error: '读取额度和任务记录失败，请重新查询。' })
      return false
    }
  }
  async submit(accepted: boolean) {
    const { status, file, range, durationMs, policy, quota, jobs } = this.state
    const maxSeconds = Math.ceil((range.endMs - range.startMs) / 1000)
    if (
      !accepted ||
      status !== 'pick' ||
      !file ||
      !policy?.canSubmit ||
      !quota ||
      !maxSeconds ||
      maxSeconds > quota.remainingSeconds ||
      jobs.some(active) ||
      this.upload ||
      this.pending
    )
      return false
    const id = crypto.randomUUID()
    const request: AudioRequest = {
      jobId: id,
      consent: { accepted: true },
      maxSeconds
    }
    if (range.startMs !== 0 || range.endMs !== durationMs) request.range = range
    this.remember(id)
    const controller = (this.upload = new AbortController())
    const { signal } = this.root
    this.update({ status: 'uploading', error: '' })
    try {
      const data = await this.api.job(id, timeout(controller.signal, 150000), {
        file,
        request
      })
      if (signal.aborted) return false
      this.accept(data)
      return true
    } catch (error) {
      if (signal.aborted || this.expired(error)) return false
      if (error instanceof AudioError && error.status === 409) {
        // 同号冲突只查原单，不把这次的文件、编配偏好和取消意图套给原单。
        this.clearCurrent('offline')
        this.update({ error: error.message })
      } else if (
        error instanceof AudioError &&
        (error.status < 500 || error.code.startsWith('AUDIO_'))
      ) {
        this.remember()
        this.update({ status: 'pick', error: error.message })
        void this.refresh()
        return false
      } else
        this.update({
          status: 'offline',
          error: '正在确认受理状态，请勿重复提交。'
        })
      this.unknownSince = Date.now()
      this.retry()
      return false
    } finally {
      if (this.upload === controller) this.upload = undefined
    }
  }
  cancelUpload() {
    // 本地中止不能证明事务没有提交。查到已受理时重新展示任务，需用户另行确认条件取消。
    if (this.state.status === 'uploading') this.upload?.abort()
  }
  private accept({ job, quota }: AudioJobResponse) {
    this.revision++
    this.remember()
    this.unknownSince = 0
    this.setQuota(quota)
    const { result: _result, ...summary } = job
    this.update({
      job: summary,
      jobs: [summary, ...this.state.jobs.filter((j) => j.jobId !== job.jobId)],
      range: job.range,
      error: ''
    })
    if (active(job)) {
      this.update({ status: 'busy' })
      if (!this.hidden) void this.watch(summary)
    } else {
      this.backoff = 0
      if (job.status === 'succeeded') this.load(job)
      else
        this.update({
          status: 'failed',
          error:
            job.status === 'timed_out'
              ? '任务超时，未扣额。'
              : job.errorCode === 'AUDIO_INCOMPLETE'
                ? '主旋律不完整，未扣额。'
                : '识别失败，未扣额。'
        })
    }
  }
  private async watch(job: AudioJob) {
    this.abortReads()
    const { signal } = (this.reading = new AbortController())
    try {
      await this.api.watch(job, signal, (progress) => {
        if (signal.aborted) return
        this.update({
          job: progress,
          jobs: this.state.jobs.map((j) =>
            j.jobId === progress.jobId ? progress : j
          )
        })
      })
      if (!signal.aborted) this.retry()
    } catch (error) {
      if (!signal.aborted && !this.expired(error)) this.defer(error)
    }
  }
  private defer(error: unknown) {
    this.update({
      status: 'offline',
      error:
        error instanceof AudioError
          ? error.message
          : '暂时查不到进度，请稍后重新查询。'
    })
    clearTimeout(this.retryTimer)
    if (!this.hidden)
      this.retryTimer = setTimeout(
        () => this.retry(),
        Math.min(30, 2 ** this.backoff++) * 1000
      )
  }
  retry() {
    const id = this.pending ?? this.state.job?.jobId
    if (
      this.hidden ||
      this.root.signal.aborted ||
      this.state.status === 'uploading'
    )
      return
    if (!id || this.state.result) {
      void this.refresh()
      return
    }
    void this.query(id)
  }
  private async query(id: string) {
    this.abortReads()
    const { signal } = (this.reading = new AbortController())
    try {
      const data = await this.api.job(id, timeout(signal))
      if (signal.aborted) return
      this.accept(data)
    } catch (error) {
      if (signal.aborted || this.expired(error)) return
      if (error instanceof AudioError) {
        if (error.status === 410) {
          this.remember()
          if (error.code === 'AUDIO_EXPIRED') {
            const job = this.state.job
            this.update({
              status: 'expired',
              job: job ? { ...job, expired: true } : undefined,
              error: error.message
            })
          } else {
            // 另一标签页撤权后旧活动行也必须清空，避免重选时再次打开刚移除的任务。
            this.clearCurrent('cancelled')
            this.update({
              jobs: this.state.jobs.filter((j) => j.jobId !== id),
              error: error.message
            })
          }
          void this.refresh()
          return
        }
        if (error.status === 404) {
          void this.refresh()
          // 上传已断开也可能仍在探测。短暂查无结果保留原号，超过受理窗口才允许用户重新授权。
          if (!this.pending || Date.now() - this.unknownSince > 150000) {
            this.remember()
            this.update({
              status: 'cancelled',
              job: undefined,
              error: '未找到该任务，请核对任务记录。'
            })
            return
          }
        }
      }
      this.defer(error)
    }
  }
  visibility(hidden: boolean) {
    this.hidden = hidden
    if (hidden) {
      this.stop()
      this.abortReads()
      return
    }
    if (this.upload) return
    void this.refresh()
    if (
      this.pending ||
      this.state.status === 'busy' ||
      this.state.status === 'offline'
    )
      this.retry()
  }
  reset() {
    if (
      this.upload ||
      this.pending ||
      this.state.status === 'busy' ||
      this.state.status === 'offline'
    )
      return
    this.clearCurrent('pick')
    const running = this.state.jobs.find(active)
    if (running) void this.open(running.jobId)
  }
  private clearCurrent(status: AudioState['status']) {
    this.abortReads()
    this.clearLocal()
    this.backoff = 0
    const { jobs, nextCursor, policy, quota } = this.state
    this.state = { ...initialState(), jobs, nextCursor, policy, quota, status }
    this.update({})
  }
  async open(id: string) {
    const job = this.state.jobs.find((j) => j.jobId === id)
    if (
      !job ||
      this.upload ||
      this.pending ||
      this.state.status === 'busy' ||
      this.state.status === 'offline'
    )
      return
    if (this.state.job?.jobId === id && this.state.result) return
    this.clearCurrent(
      job.expired ? 'expired' : active(job) ? 'busy' : 'offline'
    )
    this.update({ job, range: job.range })
    if (!job.expired) await this.query(id)
  }
  async remove(id: string, condition: 'active' | 'finished') {
    const { signal } = this.root
    if (this.cancelling || signal.aborted) return false
    this.cancelling = true
    try {
      await this.api.remove(id, condition, timeout(signal))
      if (signal.aborted) return false
      if (this.state.job?.jobId === id)
        this.clearCurrent(condition === 'finished' ? 'pick' : 'cancelled')
      this.update({ jobs: this.state.jobs.filter((j) => j.jobId !== id) })
      await this.refresh()
      return true
    } catch (error) {
      if (signal.aborted || this.expired(error)) return false
      // 若发布先赢，取消返回 409。只重查成品，绝不把 active 自动改为 finished。
      this.update({ error: messageOf(error) })
      if (this.state.job?.jobId === id) this.retry()
      else void this.refresh()
      return false
    } finally {
      this.cancelling = false
    }
  }
}
