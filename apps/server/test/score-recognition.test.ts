import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, it, type TestContext } from 'node:test'
import { decodeScoreFile } from '@liuxianmao/lxm-editor'
import { APICallError, NoOutputGeneratedError } from 'ai'
import sharp from 'sharp'
import { openDatabase } from '../dist/db/connection.js'
import { runMigrations } from '../dist/db/migrate.js'
import { createArtifactStore } from '../dist/image-to-lxmscore/artifacts.js'
import type { RecognitionModel } from '../src/image-to-lxmscore/types.ts'
import { createApp } from '../dist/server.js'

const path = '/api/score-recognition'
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
async function fixture(t: TestContext, model: RecognitionModel) {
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
  const artifacts = await createArtifactStore(root, database.db, logger)
  const app = createApp({
    checkDatabase: () => {},
    isAccepting: () => true,
    logger,
    recognition: { model, artifacts, shutdownSignal: shutdown.signal }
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
    database,
    logs,
    shutdown,
    artifacts,
    files: () => readdir(join(root, 'img-to-lxm', 'files')),
    download: (url: string) => request(url),
    upload: (count: number, accept = 'application/json', broken = false) => {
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
        headers: { Accept: accept },
        body
      })
    }
  }
}

describe('图片转六线谱', () => {
  it('JSON 交付可导入的文件，重复下载字节一致，过期后回收', async (t) => {
    const harness = await fixture(t, async () => modelPage(3))
    const response = await harness.upload(1)
    assert.equal(response.status, 200)
    const result = await response.json()
    assert.equal(result.pageCount, 1)
    assert.match(result.fileName, /^测试六线谱_\d{6}\.lxm$/)
    const download = await harness.download(result.downloadUrl)
    assert.equal(download.status, 200)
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
    const expired = await harness.download(result.downloadUrl)
    assert.equal(expired.status, 410)
    await expired.body?.cancel()
    await harness.artifacts.cleanupExpired()
    const removed = await harness.download(result.downloadUrl)
    assert.equal(removed.status, 404)
    await removed.body?.cancel()
    assert.deepEqual(await harness.files(), [])
  })

  it('五页 SSE 在识别完成前发送进度，按页序合谱且只有一个终态', async (t) => {
    const firstPage = Promise.withResolvers<void>()
    const called: number[] = []
    const harness = await fixture(t, async ({ pageNumber }) => {
      called.push(pageNumber)
      if (pageNumber === 1) await firstPage.promise
      return modelPage(pageNumber)
    })
    const limit = await harness.upload(6)
    assert.equal(limit.status, 400)
    assert.equal((await limit.json()).error.pages[0].pageNumber, 6)
    assert.deepEqual(called, [])

    const pending = harness.upload(5, 'text/event-stream')
    let response: Response
    try {
      response = await pending
      assert.match(
        response.headers.get('content-type') ?? '',
        /^text\/event-stream/
      )
      assert.deepEqual(called, [1])
    } finally {
      firstPage.resolve()
    }
    const stream = await response.text()
    assert.match(
      stream,
      /^event: page\ndata: \{"pageNumber":1,"stage":"recognizing"\}/
    )
    assert.equal(stream.match(/^event: (completed|failed)$/gm)?.length, 1)
    const terminal = stream.match(/^event: completed\ndata: (.+)$/m)
    assert.ok(terminal)
    const result = JSON.parse(terminal[1])
    const download = await harness.download(result.downloadUrl)
    const score = decodeScoreFile(await download.bytes())
    assert.ok(score.ok)
    assert.equal(result.pageCount, 5)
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
    const response = await harness.upload(2)
    assert.equal(response.status, 200)
    const result = await response.json()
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
    const response = await harness.upload(2)
    assert.equal(response.status, 422)
    const result = await response.json()
    assert.deepEqual(result.error.pages, [
      {
        pageNumber: 2,
        code: 'INVALID_SCORE',
        message: '第 1 小节的演奏技巧指向不存在的节拍。'
      }
    ])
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
    const response = await harness.upload(1)
    assert.equal(response.status, 200)
    const { downloadUrl } = await response.json()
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

  it('上传错误在 SSE 开始前返回，识别问题按页反馈且不发布文件', async (t) => {
    const called: number[] = []
    const harness = await fixture(t, async ({ pageNumber }) => {
      called.push(pageNumber)
      return pageNumber === 2
        ? { kind: 'unreadable', reason: '图片模糊。' }
        : modelPage(pageNumber)
    })
    const badImage = await harness.upload(2, 'text/event-stream', true)
    assert.equal(badImage.status, 415)
    assert.equal((await badImage.json()).error.pages[0].pageNumber, 2)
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
    assert.deepEqual(await harness.files(), [])
    const requestId = response.headers.get('X-Request-Id')
    assert.ok(
      harness.logs.some(
        (log) => log.requestId === requestId && log.code === failure.error.code
      )
    )
  })

  it('停机取消在途识别，SSE 返回失败且无成品', async (t) => {
    const harness = await fixture(t, async (_image, signal) => {
      await once(signal, 'abort')
      throw signal.reason
    })
    const response = await harness.upload(1, 'text/event-stream')
    harness.shutdown.abort()
    assert.match(
      await response.text(),
      /event: failed\ndata: .*"code":"SERVER_STOPPING"/
    )
    assert.deepEqual(await harness.files(), [])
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
    assert.equal(denied.status, 502)
    const deniedBody = await denied.text()
    assert.equal(JSON.parse(deniedBody).error.code, 'MODEL_UNAVAILABLE')
    assert.match(deniedBody, /识谱服务无法访问模型/)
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
