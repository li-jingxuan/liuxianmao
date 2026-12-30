import { afterEach, describe, expect, it, vi } from 'vitest'
import { ScoreAudioEngine } from '../../../packages/lxm-editor-react/src/EditorShell/playback/engine'
import {
  compileAudioScore,
  createPlaybackPlan,
  type AudioJob,
  type AudioRequest
} from '@liuxianmao/lxm-editor'
import { AudioSession } from '../../../packages/lxm-editor-react/src/EditorShell/audio/session'
import {
  AudioApi,
  type AudioTransport
} from '../../../packages/lxm-editor-react/src/EditorShell/audio/api'

const path = '/api/audio-recognition/jobs'
const now = new Date().toISOString()
const quota = {
  limitSeconds: 600,
  usedSeconds: 0,
  reservedSeconds: 0,
  remainingSeconds: 600,
  resetAt: new Date(Date.now() + 3600000).toISOString()
}
const policy = {
  canSubmit: true,
  maxDurationSeconds: 600,
  maxAudioBytes: 31457280,
  notice: '测试说明'
}
const summary: AudioJob = {
  jobId: 'test',
  createdAt: now,
  deadlineAt: now,
  billing: 'reserved',
  seconds: 2,
  status: 'queued',
  range: { startMs: 1000, endMs: 3000 },
  stages: [
    { id: 'queued', label: '准备' },
    { id: 'notes', label: '识别' }
  ]
}
const success: AudioJob = {
  ...summary,
  billing: 'charged',
  status: 'succeeded',
  finishedAt: now,
  expiresAt: new Date(Date.now() + 86400000).toISOString()
}
const response = (data: unknown, status = 200) =>
  Response.json({ code: status >= 400 ? status : 0, data, msg: '' }, { status })
const list = (jobs: AudioJob[] = []) =>
  response({ jobs, quota, policy, nextCursor: null })
const stream = (...events: [string, unknown][]) =>
  new Response(
    events
      .map(
        ([event, data]) => `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`
      )
      .join(''),
    { headers: { 'Content-Type': 'text/event-stream' } }
  )
const sessions: AudioSession[] = []
const create = (transport: AudioTransport, expire?: () => void) => {
  const session = new AudioSession('user', expire, transport)
  sessions.push(session)
  return session
}
// 仅使用无声解码替身、单个抽象音高和内存 HTTP 响应；不访问本机媒体、音乐服务或音频设备。
async function pick(session: AudioSession) {
  vi.stubGlobal(
    'OfflineAudioContext',
    class {
      async decodeAudioData() {
        return {
          length: 4000,
          sampleRate: 1000,
          numberOfChannels: 1,
          getChannelData: () => new Float32Array(4000)
        }
      }
    }
  )
  await session.refresh()
  expect(await session.pick(new File(['ID3'], 'local.mp3'))).toBe(true)
  session.setRange(summary.range)
}
async function fixture() {
  const interval = { startFrame: 1000, endFrame: 3000 }
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode('ID3')
  )
  return compileAudioScore(
    {
      schemaVersion: 1,
      source: {
        ...interval,
        validFrames: 4000,
        sampleRate: 1000,
        fileSha256: Array.from(new Uint8Array(digest), (n) =>
          n.toString(16).padStart(2, '0')
        ).join('')
      },
      layers: { melody: 'available', chords: 'unavailable' },
      sections: [],
      chords: [],
      keyRegions: [{ ...interval, tonic: 'D', mode: 'major', oneMidi: 62 }],
      anchors: [0, 1].map((i) => ({
        measure: i + 1,
        tick: 0,
        quarter: 4 * i,
        frame: 1000 + 2000 * i,
        bpm: 120,
        meter: [4, 4]
      })),
      melody: [{ ...interval, noteId: 'n', voice: 'lead', soundingMidi: 62 }]
    },
    [
      {
        ...interval,
        id: 'q',
        kind: 'pitch',
        reason: '待校',
        noteId: 'n',
        candidates: [{ soundingMidi: 64 }]
      }
    ]
  )
}
afterEach(() => {
  sessions.splice(0).forEach((s) => s.dispose())
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
describe('音频账号会话', () => {
  it('旧成品取回时重建 maj 和弦并修正缺层标识，重新编配保持提示且不改变原文', async () => {
    const result = await fixture()
    const before = result.baseLxmText
    result.analysis.layers.chords = 'available'
    result.analysis.chords = [
      {
        root: 'D',
        bass: 'D',
        quality: 'maj',
        startFrame: 1000,
        endFrame: 2000
      },
      {
        root: 'G',
        bass: 'G',
        quality: 'unsupported',
        startFrame: 2000,
        endFrame: 3000
      }
    ]
    result.issues = result.issues.filter((q) => q.kind !== 'layer')
    const session = create(async (url) =>
      url === path
        ? list([success])
        : response({ job: { ...success, result }, quota })
    )
    await session.refresh()
    await session.open('test')
    const state = session.snapshot()
    expect(state.result?.analysis.layers.chords).toBe('partial')
    expect(state.result?.issues.filter((q) => q.kind === 'layer')).toHaveLength(
      1
    )
    expect(state.result?.baseLxmText).toBe(before)
    expect(
      session.getFile()?.document.score.tracks[0]?.measures[0]?.chordSymbols[0]
        ?.chord.name
    ).toBe('C')
    session.previewArrangement({ ...state.settings, key: 'D', capo: 0 })
    expect(session.apply()).toBe(true)
    expect(
      session.getFile()?.document.score.tracks[0]?.measures[0]?.chordSymbols[0]
        ?.chord.name
    ).toBe('D')
    expect(session.snapshot().result?.issues).toEqual(state.result?.issues)
  })
  it('取回未知分析版本仍可导出已验证的基础谱，不沿用未知的候选或锚点', async () => {
    const result = await fixture()
    const job = {
      ...success,
      result: { ...result, analysis: { schemaVersion: 2 } }
    }
    const session = create(async (url) =>
      url === path ? list([success]) : response({ job, quota })
    )
    await session.refresh()
    await session.open('test')
    expect(session.snapshot()).toMatchObject({
      status: 'ready',
      bars: [],
      bindings: []
    })
    expect(session.getFile()?.text).toBe(result.baseLxmText)
    expect(session.previewCandidate('q', 64)).toBe(false)
  })
  it('其他页面移除任务后停止重连，重选时不恢复已移除记录', async () => {
    let removed = false
    const session = create(async (url) => {
      if (url === path) return list(removed ? [] : [summary])
      removed = true
      return response({ errorCode: 'AUDIO_REMOVED' }, 410)
    })
    await session.refresh()
    await vi.waitFor(() => expect(session.snapshot().status).toBe('cancelled'))
    session.reset()
    expect(session.snapshot().status).toBe('pick')
    expect(session.snapshot().jobs).toEqual([])
  })
  it('全谱按引擎时钟跨组，暂停跳节、末节停止及重播不改变已应用内容', async () => {
    const result = await fixture()
    const analysis = result.analysis
    analysis.source.validFrames = analysis.source.endFrame = 23000
    analysis.keyRegions[0]!.endFrame = 23000
    analysis.anchors = Array.from({ length: 12 }, (_, i) => ({
      measure: i + 1,
      tick: 0,
      quarter: 4 * i,
      frame: 1000 + i * 2000,
      bpm: 120,
      meter: [4, 4]
    }))
    const job = {
      ...success,
      range: { startMs: 1000, endMs: 23000 },
      seconds: 22,
      result: compileAudioScore(analysis, [])
    }
    const session = create(async (url) =>
      url === path ? list([success]) : response({ job, quota })
    )
    await session.refresh()
    await session.open('test')
    let render: FrameRequestCallback = () => {}
    let tick = 0
    vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
      render = fn
      return 1
    })
    vi.stubGlobal('cancelAnimationFrame', () => {})
    const engine = ScoreAudioEngine.prototype
    vi.spyOn(engine, 'unlock').mockResolvedValue()
    vi.spyOn(engine, 'prepare').mockResolvedValue()
    vi.spyOn(engine, 'currentTick').mockImplementation(() => tick)
    const start = vi
      .spyOn(engine, 'start')
      .mockImplementation((_plan, _bpm, offset) => {
        tick = offset
      })
    session.seek(6)
    session.play('full')
    await vi.waitFor(() => expect(start).toHaveBeenCalledTimes(1))
    expect(session.snapshot().measure).toBe(1)
    tick = 10 * 3840 + 120
    render(0)
    expect(session.snapshot().measure).toBe(11)
    session.play('full')
    session.seek(4)
    expect(session.snapshot().playback.paused).toBe(true)
    session.play('full')
    await vi.waitFor(() => expect(start).toHaveBeenCalledTimes(2))
    expect(tick).toBe(3 * 3840)
    tick = 11 * 3840
    render(0)
    expect(session.snapshot().measure).toBe(11)
    expect(session.snapshot().playback.mode).toBe('idle')
    session.play('full')
    await vi.waitFor(() => expect(start).toHaveBeenCalledTimes(3))
    expect(tick).toBe(0)
    session.visibility(true)
    expect(session.snapshot().playback.mode).toBe('idle')
    expect(session.getFile()).toBeDefined()
  })
  it('仅确认后上传完整文件，订阅终态只取一次，改音编配不联网，草稿不交付', async () => {
    const result = await fixture()
    let jobId = ''
    const calls: string[] = []
    const session = create(async (url, { method, body }) => {
      calls.push(url)
      if (method === 'POST') {
        const data = body as FormData
        const request: AudioRequest = JSON.parse(String(data.get('request')))
        jobId = request.jobId
        expect(request).toEqual({
          jobId,
          range: summary.range,
          consent: { accepted: true },
          maxSeconds: 2
        })
        expect((data.get('audio') as File).size).toBe(3)
        return response({ job: { ...summary, jobId }, quota }, 202)
      }
      if (url === path) return list()
      if (url.endsWith('/events'))
        return stream(
          ['snapshot', { ...summary, jobId, seq: 1 }],
          [
            'stage',
            {
              jobId,
              seq: 2,
              status: 'running',
              billing: 'reserved',
              stage: 'notes'
            }
          ],
          ['terminal', { ...success, jobId, seq: 3 }]
        )
      return response({
        job: { ...success, jobId, result },
        quota: { ...quota, usedSeconds: 2, remainingSeconds: 598 }
      })
    })
    await pick(session)
    expect(await session.submit(false)).toBe(false)
    expect(await session.submit(true)).toBe(true)
    await vi.waitFor(() => expect(session.snapshot().status).toBe('ready'))
    expect(session.snapshot().quota?.remainingSeconds).toBe(598)
    expect(session.snapshot().waveform[0]).toEqual(Array(32).fill(0))
    expect(session.getFile()?.document).toBeDefined()
    expect(session.previewCandidate('q', 64)).toBe(true)
    expect(session.getFile()).toBeUndefined()
    session.confirmCandidate()
    session.previewArrangement({
      ...session.snapshot().settings,
      key: 'C',
      capo: 0
    })
    expect(session.apply()).toBe(false)
    session.discard()
    expect(
      createPlaybackPlan(session.getFile()!.document).sounds[0]?.midi
    ).toBe(64)
    session.previewArrangement({
      ...session.snapshot().settings,
      key: 'C',
      capo: 0,
      keep: false
    })
    expect(session.apply()).toBe(false)
    expect(session.apply(true)).toBe(true)
    expect(
      createPlaybackPlan(session.getFile()!.document).sounds[0]?.midi
    ).toBe(62)
    expect(await session.pick(new File(['ID3other'], 'local.mp3'))).toBe(false)
    expect(session.snapshot().error).toContain('不匹配')
    expect(calls).toEqual([
      path,
      path,
      `${path}/${jobId}/events`,
      `${path}/${jobId}`
    ])
  })
  it('丢失受理响应和短暂 404 只按原号重查，拒绝重复提交', async () => {
    let id = '',
      posts = 0,
      gets = 0
    const session = create(async (url, { method, body }) => {
      if (method === 'POST') {
        posts++
        id = JSON.parse(String((body as FormData).get('request'))).jobId
        throw new Error('断网')
      }
      if (url === path) return list()
      expect(url).toBe(`${path}/${id}`)
      if (++gets === 1) return response({}, 404)
      return response({
        job: {
          ...summary,
          jobId: id,
          status: 'timed_out',
          billing: 'released',
          errorCode: 'AUDIO_TIMEOUT',
          finishedAt: now
        },
        quota
      })
    })
    await pick(session)
    await session.submit(true)
    await vi.waitFor(() => expect(gets).toBe(1))
    expect(await session.submit(true)).toBe(false)
    session.retry()
    await vi.waitFor(() => expect(session.snapshot().status).toBe('failed'))
    expect(posts).toBe(1)
  })
  it('取消时发布先赢，409 后只读取原谱；关闭渠道也可取件，删除不影响副本', async () => {
    const result = await fixture()
    let published = false
    const deletes: string[] = []
    const session = create(async (url, { method }) => {
      if (method === 'DELETE') {
        deletes.push(url)
        published = true
        return deletes.length === 1
          ? response({}, 409)
          : new Response(null, { status: 204 })
      }
      if (url === path)
        return response({
          jobs: published ? [] : [summary],
          quota,
          policy: { ...policy, canSubmit: false },
          nextCursor: null
        })
      if (url.endsWith('/events'))
        return new Response(new ReadableStream(), {
          headers: { 'Content-Type': 'text/event-stream' }
        })
      return response({
        job: published ? { ...success, result } : summary,
        quota
      })
    })
    await session.refresh()
    expect(await session.remove('test', 'active')).toBe(false)
    await vi.waitFor(() => expect(session.snapshot().status).toBe('ready'))
    expect(deletes).toEqual([`${path}/test?ifState=active`])
    const copy = session.getFile()!
    await session.remove('test', 'finished')
    expect(session.getFile()).toBeUndefined()
    expect(copy.document.score.tracks).toHaveLength(1)
  })
  it('同一连接丢弃重复序号，跳号和截断停止消费', async () => {
    const snapshot = { ...summary, seq: 1 }
    const api = new AudioApi(async () =>
      stream(
        ['snapshot', snapshot],
        ['snapshot', snapshot],
        ['stage', { ...snapshot, seq: 3 }]
      )
    )
    const update = vi.fn()
    await expect(
      api.watch(summary, new AbortController().signal, update)
    ).rejects.toThrow(/不连续/)
    expect(update).toHaveBeenCalledTimes(1)
    const broken = new AudioApi(
      async () =>
        new Response('event: snapshot\ndata: {', {
          headers: { 'Content-Type': 'text/event-stream' }
        })
    )
    await expect(
      broken.watch(summary, new AbortController().signal, update)
    ).rejects.toThrow(/中断/)
  })
  it('登录回调变化保留当前草稿，401 只通知最新回调并清理文件', async () => {
    let expired = false
    const expire = vi.fn()
    const session = create(
      async () => (expired ? response({}, 401) : list()),
      expire
    )
    await pick(session)
    const previous = session.snapshot()
    const latest = vi.fn()
    session.setExpireHandler(latest)
    expect(session.snapshot()).toBe(previous)
    expired = true
    await session.refresh()
    expect(expire).not.toHaveBeenCalled()
    expect(latest).toHaveBeenCalledOnce()
    expect(session.snapshot().file).toBeUndefined()
    expect(session.snapshot().status).toBe('guest')
  })
})
