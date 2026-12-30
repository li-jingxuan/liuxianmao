import {
  readSse,
  type AudioJob,
  type AudioJobsResponse,
  type AudioJobResponse,
  type AudioRequest,
  type AudioProgress
} from '@liuxianmao/lxm-editor'

export type AudioTransport = (
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'DELETE'
    signal: AbortSignal
    headers?: HeadersInit
    body?: BodyInit
  }
) => Promise<Response>
const path = '/api/audio-recognition/jobs'
const jobPath = (id: string) => `${path}/${encodeURIComponent(id)}`
export const active = (job?: Pick<AudioJob, 'status'>) =>
  job?.status === 'queued' || job?.status === 'running'
export class AudioError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string
  ) {
    super(message || '暂时无法查询任务，请稍后重试。')
  }
}

/** 仅接收业务服务的公开错误，不透传代理 HTML、上游报错或本地文件内容。 */
async function unpack(response: Response, expected: number) {
  const body = await response.json().catch(() => null)
  if (response.status !== expected || body?.code !== 0 || !body.data) {
    if (!response.ok)
      throw new AudioError(
        response.status,
        body?.data?.errorCode ?? '',
        body?.code === response.status ? body.msg : ''
      )
    throw new Error('任务响应不完整。')
  }
  return body.data
}

function validateProgress(p: AudioProgress | AudioJob, stages = p.stages) {
  if (active(p)) {
    if (
      p.billing === 'reserved' &&
      stages?.length &&
      stages.every((s) => s.id && s.label) &&
      new Set(stages.map((s) => s.id)).size === stages.length &&
      stages.some((s) => s.id === (p.status === 'queued' ? 'queued' : p.stage))
    )
      return
  } else if (
    p.finishedAt &&
    ((p.status === 'succeeded' && p.billing === 'charged' && p.expiresAt) ||
      (['failed', 'timed_out'].includes(p.status) &&
        p.billing === 'released' &&
        p.errorCode))
  )
    return
  throw new Error('任务状态与阶段不一致。')
}

function validateJob(job: AudioJob) {
  validateProgress(job)
  if (
    !job.jobId ||
    !(job.range?.endMs > job.range?.startMs) ||
    !Number.isInteger(job.seconds) ||
    job.seconds < 1
  )
    throw new Error('任务范围异常。')
}

export class AudioApi {
  constructor(private request: AudioTransport) {}
  async list(signal: AbortSignal, cursor?: string): Promise<AudioJobsResponse> {
    const data: AudioJobsResponse = await unpack(
      await this.request(
        path + (cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''),
        { signal }
      ),
      200
    )
    if (
      !Number.isInteger(data.quota?.remainingSeconds) ||
      !Number.isFinite(Date.parse(data.quota.resetAt)) ||
      !data.policy?.notice ||
      typeof data.policy.canSubmit !== 'boolean' ||
      !Number.isInteger(data.policy.maxAudioBytes) ||
      !Number.isInteger(data.policy.maxDurationSeconds) ||
      !Array.isArray(data.jobs)
    )
      throw new Error('任务列表不完整。')
    data.jobs.forEach(validateJob)
    return data
  }
  async job(
    id: string,
    signal: AbortSignal,
    upload?: { file: File; request: AudioRequest }
  ): Promise<AudioJobResponse> {
    let body: FormData | undefined
    if (upload) {
      body = new FormData()
      body.append('audio', upload.file, 'source.mp3')
      body.append('request', JSON.stringify(upload.request))
    }
    const response = await this.request(upload ? path : jobPath(id), {
      signal,
      method: upload ? 'POST' : 'GET',
      body
    })
    const data: AudioJobResponse = await unpack(response, upload ? 202 : 200)
    validateJob(data.job)
    if (
      data.job.jobId !== id ||
      !Number.isInteger(data.quota?.remainingSeconds) ||
      (data.job.status === 'succeeded' && !data.job.result)
    )
      throw new Error('任务详情不完整。')
    return data
  }
  async remove(
    id: string,
    condition: 'active' | 'finished',
    signal: AbortSignal
  ) {
    const response = await this.request(`${jobPath(id)}?ifState=${condition}`, {
      signal,
      method: 'DELETE'
    })
    if (response.status !== 204) await unpack(response, 204)
  }
  /** 首帧限时独立于字节静默；心跳不能掩盖迟迟未收到快照。每次重连重置序号。 */
  async watch(
    initial: AudioJob,
    signal: AbortSignal,
    update: (job: AudioJob) => void
  ) {
    const first = new AbortController()
    const timer = setTimeout(() => first.abort(), 60000)
    const combined = AbortSignal.any([signal, first.signal])
    let seq = 0,
      job = initial
    try {
      const response = await this.request(`${jobPath(initial.jobId)}/events`, {
        signal: combined,
        headers: { Accept: 'text/event-stream' }
      })
      if (!response.ok) await unpack(response, 200)
      if (
        response.status !== 200 ||
        !/^text\/event-stream(?:;|$)/i.test(
          response.headers.get('content-type') ?? ''
        ) ||
        !response.body
      ) {
        await response.body?.cancel()
        throw new Error('任务订阅不可用。')
      }
      for await (const event of readSse(response.body, combined, 60000)) {
        const progress: AudioProgress = JSON.parse(event.data)
        if (
          progress.jobId !== initial.jobId ||
          !Number.isSafeInteger(progress.seq) ||
          progress.seq < 1
        )
          throw new Error('订阅标识错误。')
        if (progress.seq <= seq) continue
        if (
          progress.seq !== seq + 1 ||
          event.type !==
            (seq === 0 ? 'snapshot' : active(progress) ? 'stage' : 'terminal')
        )
          throw new Error('任务进度不连续。')
        const stages = seq === 0 ? progress.stages : job.stages
        validateProgress(progress, stages)
        clearTimeout(timer)
        seq = progress.seq
        // 终态统一交给详情处理，以同一响应中的余额与成品为准，永不从流中读取成品。
        if (!active(progress)) return
        job = { ...job, status: progress.status, stage: progress.stage, stages }
        update(job)
      }
      throw new Error('任务订阅中断。')
    } finally {
      clearTimeout(timer)
    }
  }
}
