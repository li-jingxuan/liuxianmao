import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, it, type TestContext } from 'node:test'
import { setImmediate } from 'node:timers/promises'
import { crc32 } from 'node:zlib'
import { createPlaybackPlan, decodeScoreFile } from '@liuxianmao/lxm-editor'
import { APICallError, NoOutputGeneratedError } from 'ai'
import sharp from 'sharp'
import { createAuth } from '../dist/auth/service.js'
import { openDatabase } from '../dist/db/connection.js'
import { runMigrations } from '../dist/db/migrate.js'
import { createArtifactStore } from '../dist/image-to-lxmscore/artifacts/index.js'
import { createRecognitionQuota } from '../dist/image-to-lxmscore/quota.js'
import type {
  PageError,
  RecognitionModel
} from '../src/image-to-lxmscore/types.ts'
import { createApp } from '../dist/server.js'

const path = '/api/score-recognition'
const fingerprintHeader = 'X-Recognition-Fingerprint'
const fingerprint = '0123456789abcdef'.repeat(2)

// 只有查额和普通识谱成功时拆出 data。成品虽也声明为 JSON，仍需直接解码文件字节，
// 已经开始的 SSE 则按事件读取，避免误把两种独立的交付格式当成接口响应。
async function readSuccess(response: Response) {
  assert.equal(response.status, 200)
  assert.match(
    response.headers.get('content-type') ?? '',
    /^application\/json\b/
  )
  const body = await response.json()
  assert.deepEqual(body, { code: 0, data: body.data, msg: '' })
  return body.data
}

// 请求 SSE 但尚未开始推送时，失败仍走 JSON。整批错误码放在 data.errorCode，
// 每页保留原有 code 和 message，便于客户端区分整批提示和具体问题页。
async function assertJsonError(
  response: Response,
  status: number,
  errorCode: string,
  msg: string,
  pages?: PageError[]
) {
  assert.equal(response.status, status)
  assert.match(
    response.headers.get('content-type') ?? '',
    /^application\/json\b/
  )
  const text = await response.text()
  // 深比较整个响应，确保没有丢失出错页或额外泄漏模型诊断。无法定位到单页时，
  // data 中应省略 pages，从而与明确提供空数组的情况区分开。
  assert.deepEqual(JSON.parse(text), {
    code: status,
    data: pages ? { errorCode, pages } : { errorCode },
    msg
  })
  // 保留原文，让脱敏用例也能检查序列化后的完整响应。
  return text
}

// 合谱失败对整批给出固定提示，具体小节原因只随问题页返回。
function assertInvalidMeasure(
  response: Response,
  pageNumber: number,
  message: string
) {
  return assertJsonError(
    response,
    422,
    'INVALID_SCORE',
    '识别结果无法合成可导入的曲谱。',
    [{ pageNumber, code: 'INVALID_SCORE', message }]
  )
}

/** 只统计逐页事件，避免把整批失败终态中的问题清单也当成一次页进度。 */
function pagesAtStage(stream: string, stage: string): number[] {
  return Array.from(stream.matchAll(/^event: page\ndata: (.+)$/gm), (match) =>
    JSON.parse(match[1])
  )
    .filter((page) => page.stage === stage)
    .map((page) => page.pageNumber)
}

const modelPage = (fret: number) => ({
  kind: 'tab' as const,
  title: '测试六线谱',
  measures: [
    {
      beats: [
        {
          rhythm: { base: 'whole' as const, dots: 0 },
          notes: [{ string: 1, fret }]
        }
      ]
    }
  ]
})

/** HTTP、临时数据库和成品文件用真实实现，模型由测试控制，结果可复现。 */
async function fixture(
  t: TestContext,
  model: RecognitionModel,
  missing?: 'auth' | 'quota'
) {
  const root = await mkdtemp(join(tmpdir(), 'lxm-recognition-'))
  const database = openDatabase(root)
  const shutdown = new AbortController()
  const logs: Record<string, unknown>[] = []
  const logger = {
    write: (
      _level: string,
      event: string,
      fields?: Record<string, unknown>
    ) => {
      logs.push({ event, ...fields })
    }
  }
  const server = createServer()
  t.after(async () => {
    shutdown.abort()
    await new Promise<void>((resolve) => {
      server.close(() => resolve())
      server.closeAllConnections()
    })
    database.sqlite.close()
    await rm(root, { recursive: true, force: true })
  })
  runMigrations(database)
  const auth = createAuth(database.db, {
    sms: {
      async send() {},
      async check() {
        return true
      }
    }
  })
  const ip = '127.0.0.1'
  // 并发用例为每批建立独立登录态和指纹，所有人仍走同一应用、额度库和模型队列。
  async function login(index: number) {
    const { requestId } = await auth.send(
      { kind: 'phone', target: String(13800000000 + index) },
      ip
    )
    const { token, user } = await auth.login(
      { method: 'code', requestId, code: '012345' },
      ip
    )
    const headers = {
      Cookie: `lxm-dev=${token}`,
      [fingerprintHeader]: index
        ? index.toString(16).padStart(32, '0')
        : fingerprint
    }
    return { headers, user }
  }
  const { headers, user } = await login(0)
  const quota = createRecognitionQuota(database.sqlite, 'q'.repeat(32))
  const artifacts = await createArtifactStore(root, database.db, logger)
  const app = createApp({
    auth: missing === 'auth' ? undefined : auth,
    localAuth: true,
    checkDatabase: () => {},
    isAccepting: () => true,
    logger,
    recognition: {
      logger,
      model,
      artifacts,
      quota: missing === 'quota' ? undefined : quota,
      shutdownSignal: shutdown.signal
    }
  })
  server.on('request', app.callback())
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const origin = `http://127.0.0.1:${address.port}`
  const png = await sharp({
    create: { width: 1, height: 1, channels: 3, background: 'white' }
  })
    .png()
    .toBuffer()
  const request = (url: string, options?: RequestInit) =>
    fetch(`${origin}${url}`, {
      signal: AbortSignal.timeout(5_000),
      ...options
    })

  return {
    auth,
    login,
    server,
    png,
    quota,
    headers,
    request,
    remaining: () => quota.get(user.id, fingerprint).remaining,
    batches: () =>
      database.sqlite.prepare('SELECT * FROM recognition_requests').all(),
    database,
    logs,
    shutdown,
    artifacts,
    files: () => readdir(join(root, 'img-to-lxm', 'files')),
    temporaryFiles: () => readdir(join(root, 'img-to-lxm', 'tmp')),
    download: (url: string) => request(url),
    // 故意统一声明为 JPEG，验证服务器按文件内容确定格式，不能依赖文件名或 MIME。
    uploadBytes: (bytes: Buffer, accept = 'application/json') => {
      const body = new FormData()
      body.append(
        'images',
        new Blob([new Uint8Array(bytes)], { type: 'image/jpeg' }),
        'page.jpg'
      )
      return request(path, {
        method: 'POST',
        headers: { ...headers, Accept: accept },
        body
      })
    },
    upload: (
      count: number,
      accept = 'application/json',
      broken = false,
      session = headers
    ) => {
      const body = new FormData()
      for (let page = 1; page <= count; page += 1) {
        const bytes =
          broken && page === count ? '不是图片' : new Uint8Array(png)
        body.append(
          'images',
          new Blob([bytes], { type: 'image/png' }),
          `page-${page}.png`
        )
      }
      return request(path, {
        method: 'POST',
        headers: { ...session, Accept: accept },
        body
      })
    }
  }
}

describe('图片转六线谱', () => {
  const absent = { state: 'absent', count: 0 } as const
  const visible = { state: 'present', count: 1 } as const
  const line = {
    first: 1,
    last: 1,
    diagrams: absent,
    numbered: visible,
    lyrics: visible,
    techniques: absent
  }
  const event = {
    kind: 'notes',
    tokens: ['5'],
    rhythm: { base: 'whole', dots: 0 },
    lyrics: [{ verse: 1, text: '当' }]
  } as const

  it('BUG-114 整页简谱缺失时只复核一次，五页合谱按原页数结算，保留独立歌词和 AI 署名', async (t) => {
    let calls = 0
    const model: RecognitionModel = async ({ pageNumber }) => {
      calls++
      return {
        ...modelPage(2),
        arranger: `原编配者${pageNumber}`,
        systems: [line],
        measures: [
          {
            ...modelPage(2).measures[0],
            numberedEvents: pageNumber === 2 ? [] : [structuredClone(event)]
          }
        ]
      }
    }
    model.review = async (image, page, target) => {
      calls++
      assert.equal(image.pageNumber, 2)
      assert.deepEqual(page.measures[0].numberedEvents, [])
      assert.deepEqual(
        target.ranges.map((r) => r.field),
        ['numbered', 'lyrics']
      )
      return {
        pageNumber: 2,
        changes: [
          {
            field: 'numbered',
            measure: 1,
            events: [structuredClone(event)],
            marks: []
          }
        ]
      }
    }
    const h = await fixture(t, model)
    const response = await readSuccess(await h.upload(5))
    assert.equal(calls, 6)
    assert.equal(h.remaining(), 25)
    const summary = h.logs.find(
      (log) => log.event === 'score_recognition.coverage'
    )
    assert.equal(summary?.correctionAccepted, true)
    assert.equal(summary?.lyrics, 5)
    assert.equal(summary?.numbered, 5)
    assert.doesNotMatch(JSON.stringify(summary), /原编配者|测试六线谱|当/)
    assert.equal(response.reviews, undefined)
    const score = decodeScoreFile(
      await (await h.download(response.downloadUrl)).bytes()
    )
    assert.ok(score.ok)
    assert.equal(score.document.score.arranger, '六线猫 AI')
    const bars = score.document.score.tracks[0].measures
    assert.equal(bars.length, 5)
    for (const bar of bars)
      assert.equal(bar.lyrics[0].eventId, bar.numberedVoice.events[0].id)
    assert.equal(new Set(bars.map((bar) => bar.lyrics[0].eventId)).size, 5)
  })

  it('BUG-114 歌词占位不能冒充简谱，JSON 和 SSE 明确报漏层且不扣额', async (t) => {
    let attempts = 0
    const model: RecognitionModel = async () => ({
      ...modelPage(1),
      systems: [line],
      measures: [
        {
          ...modelPage(1).measures[0],
          numberedEvents: [{ ...event, kind: 'gap', tokens: [] }]
        }
      ]
    })
    model.review = async () => {
      attempts++
      throw new Error('复核响应不可用')
    }
    const h = await fixture(t, model)
    const code = 'INCOMPLETE_TRANSCRIPTION'
    const message = '第 1 页未完整识别简谱，请用原图重试。'
    await assertJsonError(await h.upload(1), 502, code, message, [
      { pageNumber: 1, code, message }
    ])
    assert.equal(attempts, 1)
    const stream = await (await h.upload(2, 'text/event-stream')).text()
    assert.deepEqual(pagesAtStage(stream, 'failed'), [1, 2])
    assert.deepEqual(pagesAtStage(stream, 'succeeded'), [])
    const failure = JSON.parse(
      stream.match(/^event: failed\ndata: (.+)$/m)![1]
    ).error
    assert.equal(failure.code, code)
    assert.deepEqual(
      failure.pages.map((item) => item.pageNumber),
      [1, 2]
    )
    assert.equal(attempts, 1, '多页独立漏层不浪费单页复核')
    assert.equal(h.remaining(), 30)
    assert.deepEqual(await h.files(), [])
  })

  it('BUG-114 漏行不可打补丁，禁止发布空谱或用休止填平缺失内容', async (t) => {
    const model: RecognitionModel = async () => ({
      ...modelPage(0),
      systems: [{ ...line, last: 2 }]
    })
    let attempts = 0
    model.review = async () => {
      attempts++
      return { pageNumber: 1, changes: [] }
    }
    const h = await fixture(t, model)
    const code = 'INCOMPLETE_TRANSCRIPTION'
    const message = '第 1 页谱行或小节不完整，请用原图重试。'
    await assertJsonError(await h.upload(1), 502, code, message, [
      { pageNumber: 1, code, message }
    ])
    assert.equal(attempts, 0)
    assert.equal(h.remaining(), 30)
    assert.deepEqual(await h.files(), [])
  })

  it('BUG-114 局部复核包含未授权的改动，整组放弃并保留首轮和用户提示', async (t) => {
    const model: RecognitionModel = async () => ({
      ...modelPage(3),
      systems: [
        { ...line, lyrics: absent, numbered: absent, techniques: visible }
      ]
    })
    let attempts = 0
    model.review = async () => {
      attempts++
      return {
        pageNumber: 1,
        changes: [
          {
            field: 'techniques',
            measure: 1,
            techniques: [{ type: 'vibrato', beat: 1, string: 1 }]
          },
          { field: 'numbered', measure: 1, events: [], marks: [] }
        ]
      }
    }
    const h = await fixture(t, model)
    const { reviews, downloadUrl } = await readSuccess(await h.upload(1))
    assert.equal(attempts, 1)
    assert.match(reviews[0].message, /演奏技巧/)
    const doc = decodeScoreFile(await (await h.download(downloadUrl)).bytes())
    assert.ok(doc.ok)
    assert.equal(doc.document.score.tracks[0].techniques.length, 0)
    assert.equal(h.remaining(), 29)
  })

  it('BUG-108 识谱前缀只作用于本组路由，主路由仍统一处理请求方法', async (t) => {
    const h = await fixture(t, async () => assert.fail('不能调用模型'))
    // 在同一应用检查其他入口，防止给主路由设置前缀时连带移动已注册的路由。
    for (const url of ['/healthz', '/readyz', '/api/test', '/api/auth/me']) {
      assert.equal(
        (await h.request(url, { headers: h.headers })).status,
        200,
        url
      )
    }
    for (const url of [
      '/quota',
      '/files/example.lxm',
      `${path}${path}/quota`
    ]) {
      assert.equal((await h.request(url, { method: 'PUT' })).status, 404, url)
    }

    // 子路由的根路径必须继续兼容带或不带尾斜杠的上传地址。用错误方法检查
    // 路由是否挂载及 Allow，避免把未匹配的 404 当成业务层的鉴权或文件错误。
    for (const [url, allowed] of [
      [path, ['POST']],
      [`${path}/`, ['POST']],
      [`${path}/quota`, ['GET', 'HEAD']],
      [`${path}/files/example.lxm`, ['GET', 'HEAD']]
    ] as const) {
      for (const method of ['PUT', 'OPTIONS']) {
        const response = await h.request(url, { method })
        assert.equal(response.status, method === 'PUT' ? 405 : 200, url)
        assert.deepEqual(
          response.headers.get('allow')?.split(/, */).sort(),
          allowed,
          url
        )
      }
    }
  })

  it('查额和上传先检查来源、登录及指纹，查额只读且不缓存', async (t) => {
    const h = await fixture(t, async () => assert.fail('不能调用模型'))
    for (const url of [`${path}/quota`, path]) {
      const call = (headers: Record<string, string>) =>
        h.request(url, {
          method: url === path ? 'POST' : 'GET',
          headers
        })
      const guest = await call({})
      await assertJsonError(guest, 401, 'AUTH_REQUIRED', '请先登录')
      await assertJsonError(
        await call({ ...h.headers, Origin: 'https://other.example' }),
        403,
        'INVALID_ORIGIN',
        '请求来源无效'
      )
      for (const value of ['', 'bad', 'x'.repeat(32), 'a'.repeat(33)]) {
        const response = await call({
          ...h.headers,
          [fingerprintHeader]: value
        })
        await assertJsonError(
          response,
          400,
          'FINGERPRINT_REQUIRED',
          '请重新检查浏览器环境。'
        )
      }
    }
    const response = await h.request(`${path}/quota`, { headers: h.headers })
    assert.equal(response.headers.get('cache-control'), 'no-store')
    const { resetAt, ...balance } = await readSuccess(response)
    assert.match(resetAt, /^\d{4}-\d\d-\d\dT16:00:00\.000Z$/)
    assert.deepEqual(balance, { limit: 30, remaining: 30 })
    assert.deepEqual(h.batches(), [])
    const logs = JSON.stringify(h.logs)
    assert.ok(
      !logs.includes(fingerprint) && !logs.includes(h.headers.Cookie.slice(8))
    )
  })

  it('鉴权或额度服务未配置时拒绝查额和上传，没有匿名回退', async (t) => {
    for (const missing of ['auth', 'quota'] as const) {
      const h = await fixture(
        t,
        async () => assert.fail('不能调用模型'),
        missing
      )
      for (const url of [`${path}/quota`, path]) {
        const method = url === path ? 'POST' : 'GET'
        const guest = await h.request(url, { method })
        await assertJsonError(guest, 401, 'AUTH_REQUIRED', '请先登录')
        const response = await h.request(url, { method, headers: h.headers })
        if (missing === 'auth') {
          await assertJsonError(response, 401, 'AUTH_REQUIRED', '请先登录')
        } else {
          await assertJsonError(
            response,
            503,
            'QUOTA_UNAVAILABLE',
            '图片识谱额度尚未配置。'
          )
        }
      }
      assert.deepEqual(h.batches(), [])
    }
  })

  it('首轮鉴权后退出，图片校验通过仍需复核会话', async (t) => {
    const h = await fixture(t, async () => assert.fail('不能调用模型'))
    const session = h.auth.session
    t.mock.method(h.auth, 'session', (token: string) => {
      const current = session(token)
      h.auth.logout(token)
      return current
    })
    const response = await h.upload(1, 'text/event-stream')
    await assertJsonError(response, 401, 'AUTH_REQUIRED', '请先登录')
    assert.deepEqual(h.batches(), [])
  })

  it('前两批 SSE 仍在识别时，第三批 JSON 可以独立完成并结算', async (t) => {
    const hold = Promise.withResolvers<void>()
    let calls = 0
    const h = await fixture(t, async () => {
      const batch = ++calls
      if (batch <= 2) await hold.promise
      return modelPage(batch)
    })
    // 首次心跳已写入流后 fetch 才返回。挂起前两次模型调用，避免用计时猜测是否并发。
    const streams = await Promise.all([
      h.upload(1, 'text/event-stream'),
      h.upload(1, 'text/event-stream')
    ])
    try {
      assert.equal(calls, 2)
      assert.equal(h.remaining(), 28)
      const result = await readSuccess(await h.upload(1))
      assert.equal(calls, 3)
      assert.equal(result.pageCount, 1)
      const score = decodeScoreFile(
        await (await h.download(result.downloadUrl)).bytes()
      )
      assert.ok(score.ok)
      assert.equal(
        score.document.score.tracks[0].measures[0].beats[0].notes[0].fret,
        3
      )
      assert.deepEqual(
        h
          .batches()
          .map((row) => row.status)
          .sort(),
        ['pending', 'pending', 'succeeded']
      )
      assert.equal(h.remaining(), 27)
    } finally {
      hold.resolve()
    }
    for (const stream of streams)
      assert.match(await stream.text(), /event: completed/)
    assert.deepEqual(
      h.batches().map((row) => row.status),
      ['succeeded', 'succeeded', 'succeeded']
    )
    assert.equal((await h.files()).length, 3)
    assert.equal(h.remaining(), 27)
  })

  it(
    '10 个账号各上传 5 页，JSON、SSE 和重新入队的复核合计最多 30 个在途',
    { timeout: 10_000 },
    async (t) => {
      const gates = Array.from({ length: 51 }, () =>
        Promise.withResolvers<void>()
      )
      const calls: (number | 'review')[] = []
      let active = 0
      let peak = 0
      async function wait(page: number | 'review') {
        const index = calls.push(page) - 1
        peak = Math.max(peak, ++active)
        await gates[index].promise
        active--
        return index
      }
      const model: RecognitionModel = async ({ pageNumber }) => {
        const index = await wait(pageNumber)
        // 唯独首批第一页缺层，整批首轮结束后须重新排在其他 20 张已入队的谱页之后。
        return index === 0 ? { ...modelPage(1), systems: [line] } : modelPage(1)
      }
      model.review = async () => {
        await wait('review')
        return {
          pageNumber: 1,
          changes: [
            {
              field: 'numbered',
              measure: 1,
              events: [structuredClone(event)],
              marks: []
            }
          ]
        }
      }
      const h = await fixture(t, model)
      const streams: Response[] = []
      const submitted = Promise.withResolvers<void>()
      const reserve = h.quota.reserve
      t.mock.method(h.quota, 'reserve', (batch) => {
        const deadline = reserve(batch)
        if (h.batches().length === 10) submitted.resolve()
        return deadline
      })
      for (let i = 0; i < 9; i++) {
        const headers = i ? (await h.login(i)).headers : h.headers
        streams.push(await h.upload(5, 'text/event-stream', false, headers))
      }
      const json = h.upload(
        5,
        'application/json',
        false,
        (await h.login(9)).headers
      )
      try {
        await submitted.promise
        const rows = h.batches()
        assert.equal(new Set(rows.map((row) => row.user_id)).size, 10)
        assert.equal(new Set(rows.map((row) => row.fingerprint_hash)).size, 10)
        assert.equal(active, 30)
        assert.equal(calls.length, 30)
        for (let i = 0; i < 21; i++) {
          gates[i].resolve()
          await setImmediate()
          assert.equal(calls.length, 31 + i)
          assert.equal(calls[30 + i], i === 20 ? 'review' : (i % 5) + 1)
        }
        assert.equal(peak, 30)
      } finally {
        for (const gate of gates) gate.resolve()
      }
      for (const stream of streams)
        assert.match(await stream.text(), /event: completed/)
      assert.equal((await readSuccess(await json)).pageCount, 5)
      assert.equal(active, 0)
      assert.equal(h.remaining(), 25)
      assert.equal(
        h.batches().filter((row) => row.status === 'succeeded').length,
        10
      )
    }
  )

  it('余 4 张时两批各 3 张只有一批进入模型，余量不足时不开始 SSE', async (t) => {
    const hold = Promise.withResolvers<void>()
    let paused = false
    let calls = 0
    const h = await fixture(t, async () => {
      calls++
      if (paused) await hold.promise
      return modelPage(2)
    })
    for (const count of [5, 5, 5, 5, 5, 1]) {
      const result = await readSuccess(await h.upload(count))
      assert.equal(result.pageCount, count)
    }
    assert.equal(h.remaining(), 4)
    paused = true
    let accepted: Response
    try {
      const responses = await Promise.all([
        h.upload(3, 'text/event-stream'),
        h.upload(3, 'text/event-stream')
      ])
      const [first, rejected] = responses.sort((a, b) => a.status - b.status)
      accepted = first
      assert.equal(accepted.status, 200)
      await assertJsonError(
        rejected,
        429,
        'QUOTA_INSUFFICIENT',
        '本批需要 3 张，当前还可转换 1 张。'
      )
      assert.equal(calls, 29)
      const pending = h.batches().find((row) => row.status === 'pending')
      assert.equal(pending.id, accepted.headers.get('X-Request-Id'))
      const response = await h.request(`${path}/quota`, { headers: h.headers })
      assert.equal((await readSuccess(response)).remaining, 1)
    } finally {
      hold.resolve()
    }
    assert.match(await accepted.text(), /event: completed/)
    assert.equal(h.remaining(), 1)
  })

  it('余 2 张时拒绝直传 3 张，成功 2 张后余量为零仍可凭链接取件', async (t) => {
    let calls = 0
    const h = await fixture(t, async () => {
      calls++
      return modelPage(2)
    })
    for (const count of [5, 5, 5, 5, 5, 3]) {
      const result = await readSuccess(await h.upload(count))
      assert.equal(result.pageCount, count)
    }
    const rejected = await h.upload(3)
    await assertJsonError(
      rejected,
      429,
      'QUOTA_INSUFFICIENT',
      '本批需要 3 张，当前还可转换 2 张。'
    )
    assert.equal(calls, 28)
    const result = await readSuccess(await h.upload(2))
    const response = await h.request(`${path}/quota`, { headers: h.headers })
    assert.equal((await readSuccess(response)).remaining, 0)
    assert.equal((await h.download(result.downloadUrl)).status, 200)
    assert.equal((await h.download(result.downloadUrl)).status, 200)
    assert.equal(calls, 30)
    assert.equal(h.remaining(), 0)
  })

  it('五页中一页失败释放整批，替换后整批成功只计五张', async (t) => {
    let bad = true
    const h = await fixture(t, async ({ pageNumber }) =>
      bad && pageNumber === 3
        ? { kind: 'unreadable', reason: '模糊' }
        : modelPage(1)
    )
    await assertJsonError(
      await h.upload(5),
      422,
      'UNRECOGNIZABLE_PAGES',
      '请替换以下谱页后重新提交。',
      [{ pageNumber: 3, code: 'UNREADABLE_TAB', message: '模糊' }]
    )
    assert.deepEqual(h.batches(), [])
    bad = false
    assert.equal((await readSuccess(await h.upload(5))).pageCount, 5)
    assert.equal(h.remaining(), 25)
  })

  it(
    '发布前客户端断开，即使上游忽略取消也会释放预占',
    { timeout: 5000 },
    async (t) => {
      const hold = Promise.withResolvers<void>()
      const released = Promise.withResolvers<void>()
      const h = await fixture(t, async () => {
        await hold.promise
        return modelPage(1)
      })
      const release = h.quota.release
      t.mock.method(h.quota, 'release', (id: string) => {
        release(id)
        released.resolve()
      })
      const response = await h.upload(2, 'text/event-stream')
      try {
        assert.equal(h.remaining(), 28)
        await response.body?.cancel()
        await released.promise
        assert.deepEqual(h.batches(), [])
      } finally {
        hold.resolve()
      }
      assert.deepEqual(await h.files(), [])
    }
  )

  it(
    '排队立即收到注释，每 15 秒保活，排队 45 分钟后仅剩 15 分钟且超时即停止心跳',
    { timeout: 10_000 },
    async (t) => {
      const first = Promise.withResolvers<void>()
      const delayed = Promise.withResolvers<void>()
      const signals: AbortSignal[] = []
      const h = await fixture(t, async (_, signal) => {
        const gate = signals.push(signal) <= 30 ? first : delayed
        await gate.promise
        return modelPage(1)
      })
      const second = await h.login(1)
      const now = Date.now()
      t.mock.timers.enable({ apis: ['Date', 'setInterval', 'setTimeout'], now })
      const clear = t.mock.method(globalThis, 'clearInterval')
      const streams = await Promise.all(
        Array.from({ length: 6 }, () => h.upload(5, 'text/event-stream'))
      )
      const response = await h.upload(
        1,
        'text/event-stream',
        false,
        second.headers
      )
      assert.equal(response.headers.get('x-accel-buffering'), 'no')
      const reader = response
        .body!.pipeThrough(new TextDecoderStream())
        .getReader()
      const firstChunk = (await reader.read()).value!
      assert.ok(firstChunk.startsWith(': heartbeat\n\n'))
      assert.equal(signals.length, 30)
      const rest = (async () => {
        let text = firstChunk
        while (true) {
          const { done, value } = await reader.read()
          if (done) return text
          text += value
        }
      })()
      try {
        t.mock.timers.tick(45 * 60_000)
        assert.equal(signals.length, 30)
        first.resolve()
        for (const stream of streams)
          assert.match(await stream.text(), /event: completed/)
        assert.equal(signals.length, 31)
        assert.equal(clear.mock.callCount(), 6)
        t.mock.timers.tick(15 * 60_000 - 1)
        assert.equal(signals[30].aborted, false)
        t.mock.timers.tick(1)
        const stream = await rest
        assert.equal(signals[30].aborted, true)
        assert.equal(clear.mock.callCount(), 7)
        // 整点定时器与最后一次心跳同刻到达，截止优先，合计首帧加 239 个周期。
        assert.equal(stream.match(/^: heartbeat$/gm)?.length, 240)
        assert.deepEqual(pagesAtStage(stream, 'recognizing'), [1])
        assert.match(stream, /event: failed\ndata: .*RECOGNITION_TIMEOUT/)
        assert.doesNotMatch(stream, /converting|succeeded|completed/)
      } finally {
        first.resolve()
        delayed.resolve()
      }
      await setImmediate()
      assert.equal(h.batches().length, 6)
      assert.equal((await h.files()).length, 6)
    }
  )

  it(
    '排队断线与停机清除等待、在途及心跳，上游迟到结束不补位或发布',
    { timeout: 10_000 },
    async (t) => {
      const hold = Promise.withResolvers<void>()
      const signals: AbortSignal[] = []
      const h = await fixture(t, async (_, signal) => {
        signals.push(signal)
        await hold.promise
        return modelPage(1)
      })
      const { headers } = await h.login(1)
      const released = Promise.withResolvers<void>()
      const release = h.quota.release
      t.mock.method(h.quota, 'release', (id) => {
        release(id)
        released.resolve()
      })
      const clear = t.mock.method(globalThis, 'clearInterval')
      const streams = await Promise.all(
        Array.from({ length: 6 }, () => h.upload(5, 'text/event-stream'))
      )
      streams.push(await h.upload(2, 'text/event-stream', false, headers))
      const disconnected = await h.upload(
        3,
        'text/event-stream',
        false,
        headers
      )
      try {
        await disconnected.body!.cancel()
        await released.promise
        assert.equal(h.batches().length, 7)
        assert.equal(clear.mock.callCount(), 1)
        h.shutdown.abort()
        for (const stream of streams)
          assert.match(await stream.text(), /SERVER_STOPPING/)
        assert.equal(clear.mock.callCount(), 8)
        assert.ok(signals.every((signal) => signal.aborted))
        assert.deepEqual(h.batches(), [])
      } finally {
        hold.resolve()
      }
      await setImmediate()
      assert.equal(signals.length, 30)
      assert.deepEqual(await h.files(), [])
    }
  )

  it('全程排队到期时立即结束，其他批次临近截止仍可正常发布', async (t) => {
    const hold = Promise.withResolvers<void>()
    const model = t.mock.fn(async () => {
      await hold.promise
      return modelPage(1)
    })
    const h = await fixture(t, model)
    const { headers } = await h.login(1)
    const now = Date.now()
    t.mock.timers.enable({ apis: ['Date', 'setInterval', 'setTimeout'], now })
    const streams = await Promise.all(
      Array.from({ length: 6 }, () => h.upload(5, 'text/event-stream'))
    )
    // 只让等待批次的路由定时器提前 1 秒到期，确保能在其他六批仍占满名额时观察超时清理。
    const reserve = h.quota.reserve
    t.mock.method(h.quota, 'reserve', (batch) => reserve(batch) - 1000)
    try {
      const queued = await h.upload(5, 'text/event-stream', false, headers)
      t.mock.timers.tick(3_599_000)
      assert.match(
        await queued.text(),
        /event: failed\ndata: .*RECOGNITION_TIMEOUT/
      )
      assert.equal(h.batches().length, 6)
      assert.equal(model.mock.callCount(), 30)
    } finally {
      hold.resolve()
    }
    for (const stream of streams)
      assert.match(await stream.text(), /event: completed/)
    assert.equal(model.mock.callCount(), 30)
    assert.equal((await h.files()).length, 6)
  })

  it('整批倒计时结束后 SSE 只报告超时，迟到模型结果不能再发布', async (t) => {
    const hold = Promise.withResolvers<void>()
    const h = await fixture(t, async () => {
      await hold.promise
      return modelPage(1)
    })
    // 真实插入预占，只缩短返回给路由的倒计时，数据库的 60 分钟边界另有定时测试。
    const reserve = h.quota.reserve
    t.mock.method(
      h.quota,
      'reserve',
      (batch: Parameters<typeof reserve>[0]) => {
        reserve(batch)
        return Date.now() + 10
      }
    )
    try {
      const stream = await (await h.upload(2, 'text/event-stream')).text()
      assert.match(
        stream,
        /event: failed\ndata: .*"code":"RECOGNITION_TIMEOUT"/
      )
      assert.doesNotMatch(stream, /completed|succeeded/)
      assert.deepEqual(h.batches(), [])
    } finally {
      hold.resolve()
    }
    assert.deepEqual(await h.files(), [])
  })

  it('同步合谱或复核跨过整批截止点，即使定时器还未运行也禁止继续发布', async (t) => {
    let now = Date.now()
    t.mock.method(Date, 'now', () => now)
    for (const stage of ['merge', 'review']) {
      const model: RecognitionModel = async () => ({
        ...modelPage(1),
        systems: [line],
        // 标题只在合谱时读取，模拟同步工作占用事件循环，定时器没有机会先取消。
        get title() {
          if (stage === 'merge') now += 3_600_000
          return '测试六线谱'
        }
      })
      const review = t.mock.fn(async () => {
        now += 3_600_000
        return { pageNumber: 1, changes: [] }
      })
      model.review = review
      const h = await fixture(t, model)
      const publish = t.mock.method(h.artifacts, 'publish')
      await assertJsonError(
        await h.upload(1),
        504,
        'RECOGNITION_TIMEOUT',
        '识谱超时，请稍后重试。'
      )
      assert.equal(review.mock.callCount(), stage === 'merge' ? 0 : 1)
      assert.equal(publish.mock.callCount(), 0)
      assert.deepEqual(h.batches(), [])
    }
  })

  it('条件结算后、提交前恰好到期，撤销成品与额度且清理写出的文件', async (t) => {
    const h = await fixture(t, async () => modelPage(1))
    let now = Date.now()
    t.mock.method(Date, 'now', () => now)
    const { sqlite } = h.database
    // 在 UPDATE 成功之后推进时钟，确保覆盖了 SQL 条件检查和 COMMIT 之间的边界。
    sqlite.function('expire_batch', () => {
      now += 3_600_000
    })
    sqlite.exec(`CREATE TRIGGER expire AFTER UPDATE OF status ON recognition_requests BEGIN
      SELECT expire_batch();
    END`)
    await assertJsonError(
      await h.upload(1),
      504,
      'RECOGNITION_TIMEOUT',
      '识谱超时，请稍后重试。'
    )
    assert.deepEqual(h.batches(), [])
    assert.deepEqual(
      sqlite.prepare('SELECT * FROM img_to_lxm_artifacts').all(),
      []
    )
    assert.deepEqual(await h.files(), [])
    assert.deepEqual(await h.temporaryFiles(), [])
  })

  it('成功事务之后丢失响应，保留额度记录和可用成品', async (t) => {
    const h = await fixture(t, async () => modelPage(1))
    let url = ''
    // 文件和事务使用真实实现，在返回给路由的瞬间切断连接，模拟客户端没有收到链接。
    const publish = h.artifacts.publish
    t.mock.method(
      h.artifacts,
      'publish',
      async (...args: Parameters<typeof publish>) => {
        const result = await publish(...args)
        url = result.downloadUrl
        h.server.closeAllConnections()
        return result
      }
    )
    await assert.rejects(h.upload(3), /fetch failed/)
    assert.equal(h.remaining(), 27)
    assert.deepEqual(
      h.batches().map((row) => row.status),
      ['succeeded']
    )
    assert.equal((await h.download(url)).status, 200)
  })

  it('登记成品失败或预占到期时回滚两张表并撤销已写文件', async (t) => {
    for (const expired of [false, true]) {
      const h = await fixture(t, async () => modelPage(1))
      const { sqlite } = h.database
      // 让发布事务中的 INSERT 失败，或在 INSERT 后将当前预占模拟为已过期。
      sqlite.exec(
        expired
          ? `CREATE TRIGGER expire AFTER INSERT ON img_to_lxm_artifacts BEGIN
             UPDATE recognition_requests SET created_at = 1, deadline_at = 2;
           END`
          : `CREATE TRIGGER reject BEFORE INSERT ON img_to_lxm_artifacts BEGIN
             SELECT RAISE(ABORT, '登记失败');
           END`
      )
      const response = await h.upload(2)
      await assertJsonError(
        response,
        expired ? 504 : 500,
        expired ? 'RECOGNITION_TIMEOUT' : 'INTERNAL_ERROR',
        expired ? '识谱超时，请稍后重试。' : '服务内部错误。'
      )
      assert.deepEqual(h.batches(), [])
      assert.deepEqual(
        sqlite.prepare('SELECT id FROM img_to_lxm_artifacts').all(),
        []
      )
      assert.deepEqual(await h.files(), [])
      assert.deepEqual(await h.temporaryFiles(), [])
    }
  })

  it('JSON 交付可导入的文件，重复下载字节一致，过期后回收', async (t) => {
    const harness = await fixture(t, async () => modelPage(3))
    const result = await readSuccess(await harness.upload(1))
    assert.equal(result.pageCount, 1)
    assert.equal(result.reviews, undefined)
    assert.match(result.fileName, /^测试六线谱_\d{6}\.lxm$/)
    assert.match(
      result.downloadUrl,
      /^\/api\/score-recognition\/files\/[a-f0-9]{32}\.lxm$/
    )
    const download = await harness.download(result.downloadUrl)
    assert.equal(download.status, 200)
    assert.match(
      download.headers.get('content-disposition') ?? '',
      /^attachment/
    )
    const bytes = await download.bytes()
    assert.equal(decodeScoreFile(bytes).ok, true)
    assert.deepEqual(
      await (await harness.download(result.downloadUrl)).bytes(),
      bytes
    )
    const downloadLogs = harness.logs.filter((log) => log.method === 'GET')
    assert.ok(downloadLogs.length > 0)
    assert.ok(downloadLogs.every((log) => log.route === `${path}/files/:file`))

    harness.database.sqlite.exec(
      'UPDATE img_to_lxm_artifacts SET created_at = 0, expires_at = 1'
    )
    // 同一链接失效后返回普通 JSON 错误，清理前后应分别提示过期和不存在。
    const expired = await harness.download(result.downloadUrl)
    await assertJsonError(expired, 410, 'ARTIFACT_EXPIRED', '下载文件已过期。')
    await harness.artifacts.cleanupExpired()
    const removed = await harness.download(result.downloadUrl)
    await assertJsonError(
      removed,
      404,
      'ARTIFACT_NOT_FOUND',
      '下载文件不存在。'
    )
    assert.deepEqual(await harness.files(), [])
    assert.equal(harness.remaining(), 29)
  })

  it('五页并行识别，SSE 实时反馈，乱序返回仍按上传顺序合谱且只有一个终态', async (t) => {
    // 挂起首页直到收到 SSE 响应，验证其余各页无需等待首页，也无需依赖计时判断并发。
    const firstPage = Promise.withResolvers<void>()
    const called: number[] = []
    const harness = await fixture(t, async ({ pageNumber }) => {
      called.push(pageNumber)
      if (pageNumber === 1) await firstPage.promise
      return modelPage(pageNumber)
    })
    const limit = await harness.upload(6)
    const msg = '一次最多上传 5 张谱图。'
    await assertJsonError(limit, 400, 'TOO_MANY_IMAGES', msg, [
      { pageNumber: 6, code: 'TOO_MANY_IMAGES', message: msg }
    ])
    assert.deepEqual(called, [])

    const pending = harness.upload(5, 'text/event-stream')
    let response: Response
    try {
      response = await pending
      assert.match(
        response.headers.get('content-type') ?? '',
        /^text\/event-stream/
      )
      assert.deepEqual(called, [1, 2, 3, 4, 5])
      assert.deepEqual(await harness.files(), [])
    } finally {
      firstPage.resolve()
    }
    const stream = await response.text()
    assert.match(
      stream,
      /^: heartbeat\n\nevent: page\ndata: \{"pageNumber":1,"stage":"recognizing"\}/
    )
    assert.deepEqual(pagesAtStage(stream, 'recognizing'), called)
    assert.deepEqual(pagesAtStage(stream, 'converting'), [2, 3, 4, 5, 1])
    assert.deepEqual(pagesAtStage(stream, 'succeeded'), called)
    assert.equal(stream.match(/^event: (completed|failed)$/gm)?.length, 1)
    const terminal = stream.match(/^event: completed\ndata: (.+)$/m)
    assert.ok(terminal)
    const result = JSON.parse(terminal[1])
    const download = await harness.download(result.downloadUrl)
    const score = decodeScoreFile(await download.bytes())
    assert.ok(score.ok)
    assert.equal(result.pageCount, 5)
    assert.equal(harness.remaining(), 25)
    assert.deepEqual(called, [1, 2, 3, 4, 5])
    assert.deepEqual(
      score.document.score.tracks[0].measures.map(
        (measure) => measure.beats[0].notes[0].fret
      ),
      called
    )
  })

  it('两页合谱保留击弦、琶音、延音和第二页的反复边界', async (t) => {
    const quarter = { base: 'quarter', dots: 0 } as const
    // 击弦的开始音在上一页。第二页的琶音发生在第 2 拍，随后两拍沿用原谱的延音短横。
    const harness = await fixture(t, async ({ pageNumber }) =>
      pageNumber === 1
        ? modelPage(0)
        : {
            kind: 'tab',
            startsRepeat: true,
            measures: [
              {
                barline: 'repeatEnd',
                beats: [
                  { rhythm: quarter, notes: [{ string: 1, fret: 2 }] },
                  {
                    rhythm: quarter,
                    notes: [
                      { string: 1, fret: 0 },
                      { string: 2, fret: 1 }
                    ],
                    chord: 'C'
                  },
                  { rhythm: quarter, notes: [{ string: 3, fret: '-' }] },
                  { rhythm: quarter, notes: [{ string: 3, fret: '-' }] }
                ],
                techniques: [
                  { type: 'hammerOn', beat: 1, string: 1 },
                  {
                    type: 'arpeggio',
                    beat: 2,
                    minString: 1,
                    maxString: 2,
                    direction: 'ascending'
                  }
                ]
              }
            ]
          }
    )
    const result = await readSuccess(await harness.upload(2))
    const download = await harness.download(result.downloadUrl)
    const score = decodeScoreFile(await download.bytes())
    assert.ok(score.ok)
    const [track] = score.document.score.tracks
    const [first, second] = track.measures
    assert.deepEqual(
      [first.barline, second.barline],
      ['repeatStart', 'repeatEnd']
    )
    const [hammerOn, arpeggio] = track.techniques
    assert.ok(hammerOn.type === 'hammerOn' && arpeggio.type === 'arpeggio')
    assert.equal(hammerOn.fromNoteId, first.beats[0].notes[0].id)
    assert.equal(hammerOn.toNoteId, second.beats[0].notes[0].id)
    assert.equal(arpeggio.beatId, second.beats[1].id)
    assert.deepEqual(
      second.beats.slice(2).map(({ notes }) => notes[0].fret),
      ['-', '-']
    )
  })

  it('BUG-104：两页 6/8 谱只写琶音箭头时补全起音，按整谱位置提示复核', async (t) => {
    // 对应参考图第一行七小节，以及第八小节的两个附点四分音符。第二页还会出现同样的箭头。
    const rhythm = { base: 'quarter', dots: 1 } as const
    const arpeggio = {
      type: 'arpeggio',
      minString: 1,
      maxString: 5,
      direction: 'ascending'
    } as const
    const harness = await fixture(t, async ({ pageNumber }) => ({
      kind: 'tab',
      measures: [
        ...Array.from({ length: pageNumber === 1 ? 7 : 0 }, () => ({
          timeSignature: { numerator: 6, denominator: 8 },
          beats: [
            {
              rhythm: { base: 'half' as const, dots: 1 },
              chord: 'C',
              notes: [{ string: 1, fret: 'x' as const }]
            }
          ]
        })),
        {
          beats: [
            { rhythm, notes: [] },
            {
              rhythm,
              notes: [
                { string: 6, fret: 3 },
                { string: 2, fret: '-' }
              ]
            }
          ],
          techniques: [
            { ...arpeggio, beat: 1 },
            { ...arpeggio, beat: 2 }
          ]
        }
      ]
    }))
    const stream = await (await harness.upload(2, 'text/event-stream')).text()
    assert.doesNotMatch(stream, /failed|INVALID_SCORE/)
    const terminal = stream.match(/^event: completed\ndata: (.+)$/m)
    assert.ok(terminal)
    const { reviews, downloadUrl } = JSON.parse(terminal[1])
    // 前七小节只印 C 名称，新增的推导图提示也要逐次定位，不能掩盖原有的四处琶音补音。
    const inferred = reviews.filter((item) =>
      item.message.includes('推导和弦指法')
    )
    assert.deepEqual(
      inferred.map((item) => item.measureNumber),
      [1, 2, 3, 4, 5, 6, 7]
    )
    const repaired = reviews.filter((item) => !inferred.includes(item))
    assert.deepEqual(
      repaired.map(({ pageNumber, measureNumber, beatNumber }) => [
        pageNumber,
        measureNumber,
        beatNumber
      ]),
      [
        [1, 8, 1],
        [1, 8, 2],
        [2, 9, 1],
        [2, 9, 2]
      ]
    )
    assert.match(repaired[0].message, /琶音.*x/)
    assert.equal(harness.remaining(), 28)
    const score = decodeScoreFile(
      await (await harness.download(downloadUrl)).bytes()
    )
    assert.ok(score.ok)
    const [track] = score.document.score.tracks
    assert.equal(track.techniques.length, 4)
    const [first, second] = track.measures[7].beats
    assert.equal(first.kind, 'notes')
    assert.deepEqual(first.rhythm, rhythm)
    assert.deepEqual(
      first.notes.map(({ string, fret }) => [string, fret]),
      [1, 2, 3, 4, 5].map((string) => [string, 'x'])
    )
    assert.deepEqual(
      second.notes.map(({ string, fret }) => [string, fret]).sort(),
      [
        [1, 'x'],
        [2, '-'],
        [3, 'x'],
        [4, 'x'],
        [5, 'x'],
        [6, 3]
      ]
    )
    assert.equal(track.techniques[0].beatId, first.id)
    assert.equal(track.techniques[0].direction, 'ascending')

    // 用上一小节的 C 和弦指法试听，确认补入的 x 会实际产生分散起音，且不会修改原来的弦外音。
    const strings = [0, 1, 0, 2, 3].map((fret, index) => ({
      string: index + 1,
      fret
    }))
    const plan = createPlaybackPlan(track, {
      chordCatalog: {
        tuningId: 'guitar-standard',
        items: [
          {
            rootPc: 0,
            quality: 'major',
            defaultVoicingId: 'C',
            voicings: [{ id: 'C', diagram: { strings } }]
          }
        ]
      }
    })
    const sounds = plan.sounds.filter((sound) => sound.beatId === first.id)
    assert.equal(sounds.length, 5)
    assert.ok(sounds.every((sound) => sound.techniques.includes('arpeggio')))
    assert.equal(new Set(sounds.map((sound) => sound.startTick)).size, 5)
  })

  it('BUG-104：已有起音不扩弦，区间被延音占满时保留延音并提示核对', async (t) => {
    const rhythm = { base: 'half', dots: 0 } as const
    const arpeggio = {
      type: 'arpeggio',
      minString: 1,
      maxString: 2,
      direction: 'descending'
    } as const
    const harness = await fixture(t, async () => ({
      kind: 'tab',
      measures: [
        {
          beats: [
            { rhythm, notes: [{ string: 1, fret: 0 }] },
            {
              rhythm,
              notes: [
                { string: 1, fret: '-' },
                { string: 2, fret: '-' }
              ]
            }
          ],
          techniques: [
            { ...arpeggio, beat: 1 },
            { ...arpeggio, beat: 2 }
          ]
        }
      ]
    }))
    const { reviews, downloadUrl } = await readSuccess(await harness.upload(1))
    assert.equal(reviews.length, 1)
    assert.equal(reviews[0].beatNumber, 2)
    assert.match(reviews[0].message, /延音/)
    const score = decodeScoreFile(
      await (await harness.download(downloadUrl)).bytes()
    )
    assert.ok(score.ok)
    const { beats } = score.document.score.tracks[0].measures[0]
    assert.deepEqual(
      beats.map((beat) => beat.notes.map((note) => note.fret)),
      [[0], ['-', '-']]
    )
  })

  it('局部品位和重复项按最终结果提示，普通小节缺拍补休止且保留首尾弱起和短尾', async (t) => {
    const quarter = { base: 'quarter', dots: 0 } as const
    const short = { rhythm: quarter, notes: [{ string: 1, fret: 0 }] }
    const harness = await fixture(t, async () => ({
      kind: 'tab',
      measures: [
        { partial: 'pickup', beats: [short] },
        {
          beats: [
            {
              rhythm: quarter,
              notes: [
                { string: 1, fret: null },
                { string: 1, fret: 3 },
                { string: 2, fret: 99 },
                { string: 3, fret: null }
              ]
            }
          ],
          techniques: [
            {
              type: 'arpeggio',
              beat: 1,
              minString: 3,
              maxString: 1,
              direction: 'ascending'
            },
            {
              type: 'arpeggio',
              beat: 1,
              minString: 1,
              maxString: 3,
              direction: 'ascending'
            }
          ]
        },
        {
          partial: 'closing',
          beats: [
            {
              rhythm: { base: 'half', dots: 1 },
              notes: [{ string: 1, fret: 5 }]
            }
          ],
          techniques: [{ type: 'hammerOn', beat: 1, string: 1 }]
        }
      ]
    }))
    const { reviews, downloadUrl } = await readSuccess(await harness.upload(1))
    const score = decodeScoreFile(
      await (await harness.download(downloadUrl)).bytes()
    )
    assert.ok(score.ok)
    const [track] = score.document.score.tracks
    const [first, second, last] = track.measures
    assert.deepEqual(
      [first.actualDurationTicks, last.actualDurationTicks],
      [960, 2880]
    )
    assert.deepEqual(
      second.beats[0].notes.map((note) => note.fret),
      [3, 'x', 'x']
    )
    assert.equal(second.beats.length, 4)
    assert.ok(second.beats.slice(1).every((beat) => beat.kind === 'rest'))
    assert.equal(track.techniques.length, 1)
    assert.deepEqual(
      [track.techniques[0].minString, track.techniques[0].maxString],
      [1, 3]
    )
    assert.equal(
      reviews.filter((item) => item.message.includes('品位不明')).length,
      2
    )
    assert.ok(
      reviews.some(
        (item) =>
          item.measureNumber === 2 &&
          item.beatNumber === 2 &&
          item.message.includes('补休止')
      )
    )
    assert.ok(
      reviews.some(
        (item) => item.measureNumber === 3 && item.message.includes('击弦')
      )
    )
    assert.ok(reviews.every((item) => item.measureNumber !== 1))
  })

  it('局部已补全但小节超拍时不截断音符，也不发布不完整的成品', async (t) => {
    const harness = await fixture(t, async () => ({
      kind: 'tab',
      measures: [
        {
          beats: [{ rhythm: { base: 'whole', dots: 1 }, notes: [] }],
          techniques: [
            {
              type: 'arpeggio',
              beat: 1,
              minString: 1,
              maxString: 5,
              direction: 'ascending'
            }
          ]
        }
      ]
    }))
    await assertInvalidMeasure(
      await harness.upload(1),
      1,
      '第 1 小节的节拍与拍号或弱起、短尾标记不符。'
    )
    assert.deepEqual(await harness.files(), [])
  })

  it('技巧弦号越界时不猜测弦位，也不按越界范围补音', async (t) => {
    for (const technique of [
      { type: 'hammerOn', beat: 1, string: 0 },
      {
        type: 'arpeggio',
        beat: 1,
        minString: 7,
        maxString: 1,
        direction: 'descending'
      }
    ] as const) {
      const harness = await fixture(t, async () => ({
        kind: 'tab',
        measures: [{ ...modelPage(3).measures[0], techniques: [technique] }]
      }))
      const message =
        technique.type === 'hammerOn'
          ? '第 1 小节的击弦弦号无效。'
          : '第 1 小节的琶音弦区间无效。'
      await assertInvalidMeasure(await harness.upload(1), 1, message)
      assert.deepEqual(await harness.files(), [])
    }
  })

  it('小节技巧引用无效时返回可定位的 422 且不发布文件', async (t) => {
    const harness = await fixture(t, async ({ pageNumber }) => {
      const page = modelPage(3)
      return pageNumber === 1
        ? page
        : {
            ...page,
            measures: [
              {
                ...page.measures[0],
                techniques: [{ type: 'hammerOn', beat: 2, string: 1 }]
              }
            ]
          }
    })
    await assertInvalidMeasure(
      await harness.upload(2),
      2,
      '第 1 小节的演奏技巧指向不存在的节拍。'
    )
    assert.deepEqual(await harness.files(), [])
  })

  it('保留谱中明确的两拍小节，并在下一小节恢复四拍', async (t) => {
    const page = modelPage(3)
    const harness = await fixture(t, async () => ({
      ...page,
      measures: [
        ...page.measures,
        {
          timeSignature: { numerator: 2, denominator: 4 },
          beats: [
            {
              rhythm: { base: 'quarter', dots: 0 },
              notes: [{ string: 1, fret: 3 }]
            },
            {
              rhythm: { base: 'quarter', dots: 0 },
              notes: [{ string: 3, fret: '-' }]
            }
          ]
        },
        {
          ...page.measures[0],
          timeSignature: { numerator: 4, denominator: 4 }
        }
      ]
    }))
    const { downloadUrl } = await readSuccess(await harness.upload(1))
    const score = decodeScoreFile(
      await (await harness.download(downloadUrl)).bytes()
    )
    assert.ok(score.ok)
    assert.deepEqual(
      score.document.score.tracks[0].measures.map(
        ({ timeSignature }) => timeSignature
      ),
      [
        { numerator: 4, denominator: 4 },
        { numerator: 2, denominator: 4 },
        { numerator: 4, denominator: 4 }
      ]
    )
  })

  it('像素数据截断但元数据可读时，将原始字节和真实格式交给模型', async (t) => {
    const received: Parameters<RecognitionModel>[0][] = []
    const h = await fixture(t, async (image) => {
      received.push(image)
      return modelPage(1)
    })
    // 仅保留首个 IDAT 的一个字节。先确认样本可读取元数据且确实无法展开像素。
    const truncated = h.png.subarray(0, h.png.indexOf('IDAT') + 5)
    assert.equal((await sharp(truncated).metadata()).format, 'png')
    await assert.rejects(sharp(truncated).png().toBuffer())
    const result = await readSuccess(await h.uploadBytes(truncated))
    assert.deepEqual(received, [
      { pageNumber: 1, mediaType: 'image/png', data: truncated }
    ])
    assert.equal(result.pageCount, 1)
    assert.equal((await h.download(result.downloadUrl)).status, 200)
    assert.equal(h.remaining(), 29)
  })

  it('按元数据限制 2500 万像素，超限、动图和无效文件在入流和预占前拒绝', async (t) => {
    let calls = 0
    const h = await fixture(t, async () => {
      calls++
      return modelPage(1)
    })
    const reserve = t.mock.method(h.quota, 'reserve')
    // 仅改写 PNG 的 IHDR 宽高和校验值，避免为了验证上限而创建数千万个像素。
    function sizedPng(width: number) {
      const bytes = Buffer.from(h.png)
      bytes.writeUInt32BE(width, 16)
      bytes.writeUInt32BE(5000, 20)
      bytes.writeUInt32BE(crc32(bytes.subarray(12, 29)), 29)
      return bytes
    }
    const animated = await sharp(Buffer.from([255, 0, 0, 0, 0, 255]), {
      raw: { width: 1, height: 2, channels: 3, pageHeight: 1 }
    })
      .webp()
      .toBuffer()
    // 只保留首帧并更新 RIFF 长度，验证 pages 为 1 时仍检查 VP8X 动画标志。
    const singleFrame = Buffer.from(
      animated.subarray(0, animated.lastIndexOf('ANMF'))
    )
    singleFrame.writeUInt32LE(singleFrame.length - 8, 4)
    assert.equal((await sharp(singleFrame).metadata()).pages, 1)
    // 在 PNG 的 IHDR 后插入声明一帧的 acTL 块，覆盖 Sharp 只报告静态元数据的情况。
    const apng = Buffer.concat([
      h.png.subarray(0, 33),
      Buffer.from('000000086163544c0000000100000000b42de9a0', 'hex'),
      h.png.subarray(33)
    ])
    const invalid = '第 1 页无法读取图片信息，或超过 2500 万像素。'
    for (const [bytes, status, code, message] of [
      [sizedPng(5001), 415, 'INVALID_IMAGE', invalid],
      [h.png.subarray(0, 8), 415, 'INVALID_IMAGE', invalid],
      [animated, 415, 'ANIMATED_IMAGE', '第 1 页必须是静态图片。'],
      [singleFrame, 415, 'ANIMATED_IMAGE', '第 1 页必须是静态图片。'],
      [apng, 415, 'ANIMATED_IMAGE', '第 1 页必须是静态图片。'],
      [
        Buffer.alloc(10 * 1024 * 1024 + 1),
        413,
        'IMAGE_TOO_LARGE',
        '第 1 页不能超过 10 MiB。'
      ]
    ] as const) {
      await assertJsonError(
        await h.uploadBytes(bytes, 'text/event-stream'),
        status,
        code,
        message,
        [{ pageNumber: 1, code, message }]
      )
    }
    assert.equal(reserve.mock.callCount(), 0)
    assert.equal(calls, 0)
    assert.deepEqual(h.batches(), [])
    assert.deepEqual(await h.files(), [])
    assert.equal(h.remaining(), 30)
    await readSuccess(await h.uploadBytes(sizedPng(5000)))
    assert.equal(reserve.mock.callCount(), 1)
    assert.equal(calls, 1)
    assert.equal(h.remaining(), 29)
  })

  it('上传错误在 SSE 开始前返回，识别问题按页反馈且不发布文件', async (t) => {
    const called: number[] = []
    const harness = await fixture(t, async ({ pageNumber }) => {
      called.push(pageNumber)
      return pageNumber === 2
        ? { kind: 'unreadable', reason: '图片模糊。' }
        : modelPage(pageNumber)
    })
    const badImage = await harness.upload(2, 'text/event-stream', true)
    const msg = '第 2 页仅支持 PNG、JPEG 或 WebP。'
    await assertJsonError(badImage, 415, 'UNSUPPORTED_IMAGE_TYPE', msg, [
      { pageNumber: 2, code: 'UNSUPPORTED_IMAGE_TYPE', message: msg }
    ])
    assert.deepEqual(harness.batches(), [])
    assert.deepEqual(called, [])

    const response = await harness.upload(3, 'text/event-stream')
    const stream = await response.text()
    assert.equal(stream.match(/^event: (completed|failed)$/gm)?.length, 1)
    const terminal = stream.match(/^event: failed\ndata: (.+)$/m)
    assert.ok(terminal)
    const failure = JSON.parse(terminal[1])
    assert.equal(failure.error.code, 'UNRECOGNIZABLE_PAGES')
    assert.equal(failure.error.pages[0].pageNumber, 2)
    assert.deepEqual(called, [1, 2, 3])
    assert.deepEqual(harness.batches(), [])
    assert.deepEqual(await harness.files(), [])
    const requestId = response.headers.get('X-Request-Id')
    assert.ok(
      harness.logs.some(
        (log) => log.requestId === requestId && log.code === failure.error.code
      )
    )
  })

  it('问题页按完成顺序反馈，终态按上传顺序列出且保留 INVALID_SCORE 优先级', async (t) => {
    const firstPage = Promise.withResolvers<void>()
    const harness = await fixture(t, async ({ pageNumber }) => {
      if (pageNumber === 1) {
        await firstPage.promise
        return { kind: 'not_tab', reason: '不是六线谱。' }
      }
      if (pageNumber === 3)
        return { ...modelPage(3), unsupportedReason: '跨页截断。' }
      return modelPage(pageNumber)
    })
    const response = await harness.upload(3, 'text/event-stream')
    firstPage.resolve()
    const stream = await response.text()
    assert.deepEqual(pagesAtStage(stream, 'failed'), [3, 1])
    const terminal = stream.match(/^event: failed\ndata: (.+)$/m)
    assert.ok(terminal)
    const { error } = JSON.parse(terminal[1])
    assert.equal(error.code, 'INVALID_SCORE')
    assert.deepEqual(error.pages, [
      { pageNumber: 1, code: 'NOT_TAB', message: '不是六线谱。' },
      { pageNumber: 3, code: 'INVALID_SCORE', message: '跨页截断。' }
    ])
    assert.deepEqual(await harness.files(), [])
  })

  it('首个模型故障取消其他页，并发异常和迟到结果不再发送进度', async (t) => {
    const cancelled: number[] = []
    const harness = await fixture(t, async ({ pageNumber }, signal) => {
      if (pageNumber === 2 || pageNumber === 3) throw new Error('模型故障')
      await once(signal, 'abort')
      cancelled.push(pageNumber)
      // 模拟模型已收到取消但仍交付了结果，不能让迟到的回调再报告待合谱。
      return modelPage(pageNumber)
    })
    const response = await harness.upload(4, 'text/event-stream')
    const stream = await response.text()
    assert.deepEqual(cancelled, [1, 4])
    assert.deepEqual(harness.batches(), [])
    assert.deepEqual(pagesAtStage(stream, 'failed'), [2])
    assert.doesNotMatch(stream, /converting|succeeded|completed/)
    assert.equal(stream.match(/^event: failed$/gm)?.length, 1)
    assert.match(
      stream,
      /event: failed\ndata: .*"pageNumber":2,"code":"MODEL_UNAVAILABLE"/
    )
    assert.deepEqual(await harness.files(), [])
  })

  it('停机取消在途识别，SSE 返回失败且无成品', async (t) => {
    const harness = await fixture(t, async (_image, signal) => {
      await once(signal, 'abort')
      throw signal.reason
    })
    const response = await harness.upload(3, 'text/event-stream')
    harness.shutdown.abort()
    assert.match(
      await response.text(),
      /event: failed\ndata: .*"code":"SERVER_STOPPING"/
    )
    assert.deepEqual(await harness.files(), [])
    assert.deepEqual(harness.batches(), [])
  })

  it('区分上游拒绝与无效输出，日志和响应不包含供应商原文', async (t) => {
    // 上游错误可能回显请求参数或响应内容，测试用标记串验证它不会出现在响应和日志中。
    const privateContent = '测试用上游私有内容'
    const failures = [
      new APICallError({
        message: privateContent,
        url: 'https://example.test/responses',
        requestBodyValues: { image: privateContent },
        responseBody: privateContent,
        statusCode: 403
      }),
      new NoOutputGeneratedError({ message: privateContent })
    ]
    const harness = await fixture(t, async () => {
      throw failures.shift()
    })

    const denied = await harness.upload(1)
    const msg = '识谱服务无法访问模型，请联系服务管理员。'
    const deniedBody = await assertJsonError(
      denied,
      502,
      'MODEL_UNAVAILABLE',
      msg,
      [{ pageNumber: 1, code: 'MODEL_UNAVAILABLE', message: msg }]
    )
    assert.ok(!deniedBody.includes(privateContent))
    assert.ok(
      harness.logs.some(
        (log) =>
          log.requestId === denied.headers.get('X-Request-Id') &&
          log.stage === 'model_request' &&
          log.upstreamStatus === 403
      )
    )

    const invalid = await harness.upload(1, 'text/event-stream')
    const stream = await invalid.text()
    assert.match(stream, /event: failed\ndata: .*"code":"MODEL_UNAVAILABLE"/)
    assert.ok(!stream.includes(privateContent))
    assert.ok(
      harness.logs.some(
        (log) =>
          log.requestId === invalid.headers.get('X-Request-Id') &&
          log.stage === 'model_output' &&
          log.upstreamStatus === undefined
      )
    )
    assert.ok(!JSON.stringify(harness.logs).includes(privateContent))
    assert.deepEqual(await harness.files(), [])
  })
})
