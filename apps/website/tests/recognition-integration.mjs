// 与认证联调共用真实官网、登录投递替身和临时数据库。识谱只替换逐页模型。
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { decodeScoreFile } from '@liuxianmao/lxm-editor'
import { createArtifactStore } from '../../server/src/image-to-lxmscore/artifacts/index.ts'
import { createRecognitionQuota } from '../../server/src/image-to-lxmscore/quota.ts'

export const recognitionPath = '/api/score-recognition'
const fingerprintHeader = 'x-recognition-fingerprint'
const panel = (page) => page.locator('[data-recognition-panel]')
const button = (page, name) =>
  panel(page).getByRole('button', { name, exact: true })
const rows = (page) => panel(page).locator('ol > li')

// Chrome 生成不同颜色的小 PNG。模型按收到的原图字节决定品位，能发现漏传、
// 换图未生效或顺序不对。0 代表无法辨认的图片，处理它时暂缓返回以观察 SSE。
async function images(page) {
  const encoded = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 8
    const context = canvas.getContext('2d')
    return Array.from({ length: 6 }, (_, index) => {
      context.fillStyle = `rgb(${index * 40}, 0, 0)`
      context.fillRect(0, 0, 8, 8)
      return canvas.toDataURL().split(',')[1]
    })
  })
  return encoded.map((data, index) => ({
    name: `page-${index}.png`,
    mimeType: 'image/png',
    buffer: Buffer.from(data, 'base64')
  }))
}

async function checkGate(page, action) {
  await button(page, action).waitFor()
  assert.equal(await panel(page).locator('input[type=file]').count(), 0)
  assert.equal(await rows(page).count(), 0)
}

// 访客和缺指纹时主动探测接口，正常查额、提交、重试均由官网发起。
async function checkDenied(page, api, status, code) {
  const results = await page.evaluate(async (url) => {
    const body = new FormData()
    const canvas = document.createElement('canvas')
    const png = await new Promise((resolve) => canvas.toBlob(resolve))
    body.append('images', png, 'page.png')
    // 同时检查 HTTP 状态和字符串业务码，确保查额和上传在开流前采用相同的错误格式。
    const result = []
    for (const response of [
      await fetch(`${url}/quota`, { credentials: 'include' }),
      await fetch(url, { method: 'POST', credentials: 'include', body })
    ])
      result.push([response.status, (await response.json()).data.errorCode])
    return result
  }, api)
  assert.deepEqual(results, [
    [status, code],
    [status, code]
  ])
}

async function download(page, api, frets) {
  const [response, file] = await Promise.all([
    page.waitForResponse(
      (r) =>
        r.request().method() === 'GET' && r.url().startsWith(`${api}/files/`)
    ),
    page.waitForEvent('download'),
    button(page, '下载整谱').click()
  ])
  assert.equal(response.status(), 200)
  assert.ok(!(await response.request().headerValue(fingerprintHeader)))
  assert.match(file.suggestedFilename(), /\.lxm$/)
  const bytes = await readFile(await file.path())
  assert.deepEqual(bytes, await response.body())
  const result = decodeScoreFile(bytes)
  assert.ok(result.ok, '实际下载的整谱应能导入编辑器')
  // 下载后按编辑器的真实导入路径检查，防止服务端生成正确但取件环节拿到旧版或缺层文件。
  const score = result.document.score
  assert.equal(score.arranger, '六线猫 AI')
  const { measures, techniques } = score.tracks[0]
  assert.equal(techniques.length, frets.length)
  for (const [index, bar] of measures.entries()) {
    assert.equal(
      bar.chordSymbols[0].chord.diagram.strings[0].fret,
      frets[index]
    )
    assert.equal(
      bar.numberedVoice.events[0].items[0].token,
      String(frets[index])
    )
    assert.equal(bar.lyrics[0].eventId, bar.numberedVoice.events[0].id)
    assert.equal(bar.lyrics[0].text, '音')
    assert.equal(techniques[index].beatId, bar.beats[0].id)
  }
  assert.deepEqual(
    measures.map((measure) => measure.beats[0].notes[0].fret),
    frets
  )
  return { url: response.url(), bytes }
}

export async function createRecognitionFixture(dir, { db, sqlite }, logger) {
  const artifacts = await createArtifactStore(dir, db, logger)
  const quota = createRecognitionQuota(sqlite, randomBytes(32).toString('hex'))
  const release = Promise.withResolvers()
  const calls = []
  let files
  async function model({ data }) {
    const fret = files.findIndex((image) => image.buffer.equals(data))
    calls.push(fret)
    if (fret === 0) {
      await release.promise
      return { kind: 'unreadable', reason: '图片模糊。' }
    }
    // 将同一个图像标识写到三个独立位置，验证页内图号可复用且合谱后音符、歌词与技巧没有串页。
    const rhythm = { base: 'whole', dots: 0 }
    const visible = { state: 'present', count: 1 }
    return {
      kind: 'tab',
      title: '测试六线谱',
      systems: [
        {
          first: 1,
          last: 1,
          diagrams: visible,
          numbered: visible,
          lyrics: visible,
          techniques: visible
        }
      ],
      diagrams: [
        {
          id: 1,
          visibility: 'clear',
          order: '6-1',
          startFret: 1,
          frets: ['x', 'x', 'x', 'x', 'x', fret],
          fingers: Array(6).fill(null),
          barres: []
        }
      ],
      measures: [
        {
          beats: [
            { rhythm, notes: [{ string: 1, fret }], chord: 'C', diagramRef: 1 }
          ],
          numberedEvents: [
            {
              kind: 'notes',
              rhythm,
              tokens: [String(fret)],
              lyrics: [{ verse: 1, text: '音' }]
            }
          ],
          techniques: [{ type: 'pickStroke', beat: 1, stroke: 'down' }]
        }
      ]
    }
  }

  const ledger = sqlite.prepare(
    `SELECT user_id, page_count, status FROM recognition_requests ORDER BY rowid`
  )
  const products = sqlite
    .prepare('SELECT count(*) FROM img_to_lxm_artifacts')
    .pluck()
  const settled = []
  function checkDatabase(pending) {
    assert.deepEqual(ledger.all(), pending ? [...settled, pending] : settled)
    assert.equal(products.get(), settled.length)
  }

  async function verify(page, { apiOrigin, login, switchAccount, logout }) {
    const api = apiOrigin + recognitionPath
    let fingerprint
    function checkFingerprint(response) {
      const id = response.request().headers()[fingerprintHeader]
      assert.ok(/^[a-f0-9]{32}$/.test(id), '查额或上传缺少有效环境指纹')
      fingerprint ??= id
      assert.ok(fingerprint === id, '同一浏览器换号后应继续使用同一环境指纹')
    }
    async function withQuota(tab, remaining, action) {
      const [response, value] = await Promise.all([
        // 首次启用还需等待验证码登录和 Next 按需编译指纹模块。
        tab.waitForResponse(
          (r) => r.url() === `${api}/quota` && r.request().method() === 'GET',
          { timeout: 30000 }
        ),
        action()
      ])
      assert.equal(response.status(), 200)
      assert.equal(response.headers()['cache-control'], 'no-store')
      checkFingerprint(response)
      // 浏览器绕过官网的兼容解析器读取实际响应，再将 data 中的余额与面板显示逐一核对。
      const { code, data } = await response.json()
      assert.equal(code, 0)
      assert.equal(data.limit, 30)
      assert.equal(data.remaining, remaining)
      assert.match(data.resetAt, /T16:00:00\.000Z$/)
      await panel(tab)
        .getByText(`今日剩余 ${remaining} / 30 张`, { exact: true })
        .waitFor()
      return value
    }
    const select = (tab, ids) =>
      panel(tab)
        .getByLabel('选择谱页图片')
        .setInputFiles(ids.map((id) => files[id]))
    async function submit(tab, user, ids, remaining, outcome = 'completed') {
      const count = ids.length
      const before = calls.length
      const label =
        outcome === 'repair'
          ? `重新提交完整 ${count} 页`
          : `提交 ${count} 页识谱`
      const batch = { user_id: user, page_count: count, status: 'pending' }
      await withQuota(tab, remaining, async () => {
        try {
          const [response] = await Promise.all([
            tab.waitForResponse(
              (r) => r.url() === api && r.request().method() === 'POST'
            ),
            button(tab, label).click()
          ])
          checkFingerprint(response)
          const headers = response.request().headers()
          assert.equal(headers.accept, 'text/event-stream')
          assert.match(
            headers['content-type'],
            /^multipart\/form-data; boundary=/
          )
          if (outcome === 'insufficient') {
            // 预占拒绝发生在建立 SSE 之前，需核对 429 的具体业务原因，避免误把限频当作额度用尽。
            assert.equal(response.status(), 429)
            assert.equal(
              (await response.json()).data.errorCode,
              'QUOTA_INSUFFICIENT'
            )
            return
          }
          assert.equal(response.status(), 200)
          assert.match(
            response.headers()['content-type'],
            /^text\/event-stream/
          )
          if (outcome === 'failed') {
            // 第二页模型尚未返回，首行进度必须已通过代理到达浏览器。
            await rows(tab).first().getByText('已识别，待合谱').waitFor()
            await panel(tab).getByText('可用张数待更新').waitFor()
            // 第二页保持挂起直到定时心跳真正到达浏览器。仅在此处放宽等待时间，
            // 若代理缓冲至 HTTP 结束，或开流只发送一次心跳，用例都会超时。
            await tab.waitForFunction(
              () => window.recognitionHeartbeats.length >= 2,
              undefined,
              { timeout: 22_000 }
            )
            const [first, second] = await tab.evaluate(
              () => window.recognitionHeartbeats
            )
            assert.ok(second - first >= 13_000 && second - first < 22_000)
            assert.doesNotMatch(
              await panel(tab).innerText(),
              /排队|预计等待|heartbeat/
            )
            console.log(
              `浏览器收到首帧心跳及下一帧心跳，间隔 ${Math.round(second - first)} ms，第二页模型仍挂起`
            )
            checkDatabase(batch)
          }
        } finally {
          if (outcome === 'failed') release.resolve()
        }
      })
      assert.deepEqual(
        calls.slice(before),
        outcome === 'insufficient' ? [] : ids
      )
      if (outcome === 'completed' || outcome === 'repair') {
        await panel(tab)
          .getByText(count === 1 ? '识谱完成' : `${count} 页已合成整谱`)
          .waitFor()
        settled.push({ ...batch, status: 'succeeded' })
      } else {
        await panel(tab)
          .getByText(/本批未扣额度/)
          .waitFor()
      }
      checkDatabase()
    }

    const guest = button(page, '登录后体验')
    await checkGate(page, '登录后体验')
    const score = page.locator('[data-score-title]')
    const original = await score.textContent()
    await guest.click()
    await page.locator('dialog:modal').getByLabel('手机号或邮箱').waitFor()
    await page.keyboard.press('Escape')
    await guest.and(page.locator(':focus')).waitFor()
    assert.equal(await score.textContent(), original)
    assert.ok(
      !(await page.evaluate(
        (path) =>
          performance
            .getEntriesByType('resource')
            .some(
              ({ name }) => name.includes(path) || /fingerprintjs/i.test(name)
            ),
        recognitionPath
      )),
      '访客和取消登录不应查询额度或加载指纹模块'
    )
    files = await images(page)
    await checkDenied(page, api, 401, 'AUTH_REQUIRED')
    const phoneId = await withQuota(page, 30, () => login(guest))
    await checkDenied(page, api, 400, 'FINGERPRINT_REQUIRED')
    assert.deepEqual(calls, [])
    checkDatabase()

    await select(page, [1, 0])
    await panel(page).getByText('本批 2 张，成功后扣 2 张').waitFor()
    // 只观察接下来这一次实际上传的响应副本，原流仍由官网正常消费。不能用 response.body()
    // 等待整批结束，否则无法验证心跳和页进度是否在服务端发布终态之前穿过开发代理。
    await page.evaluate((url) => {
      const original = window.fetch
      window.recognitionHeartbeats = []
      window.fetch = async (...args) => {
        const response = await original(...args)
        if (response.url !== url || args[1]?.method !== 'POST') return response
        window.fetch = original
        const reader = response
          .clone()
          .body.pipeThrough(new TextDecoderStream())
          .getReader()
        void (async () => {
          let buffer = ''
          for (;;) {
            const { value, done } = await reader.read()
            if (done) break
            const frames = (buffer + value).split('\n\n')
            buffer = frames.pop()
            for (const frame of frames) {
              if (frame === ': heartbeat')
                window.recognitionHeartbeats.push(performance.now())
            }
          }
        })()
        return response
      }
    }, api)
    await submit(page, phoneId, [1, 0], 30, 'failed')
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      button(page, '替换图片，第 2 页').click()
    ])
    await chooser.setFiles(files[2])
    await submit(page, phoneId, [1, 2], 28, 'repair')
    const first = await download(page, api, [1, 2])
    checkDatabase()
    console.log(
      '访客限制、识谱入口登录、真实 SSE 进度、失败释放、换图合谱及 30 → 28 张通过'
    )

    // 另一标签退出再从顶栏登录邮箱。旧成品不应出现在新账号，浏览器已用的 2 张仍计入。
    const { tab, id } = await switchAccount()
    assert.notEqual(id, phoneId)
    for (const current of [page, tab]) {
      await checkGate(current, '开始 AI 识谱')
      await withQuota(current, 28, () =>
        button(current, '开始 AI 识谱').click()
      )
      assert.equal(await rows(current).count(), 0)
    }
    // 两页都看到 28 张。用原页真实转换 26 张，保留另一页的旧余额，触发服务端整批拒绝。
    await select(tab, [3, 1, 2])
    let remaining = 28
    for (const count of [5, 5, 5, 5, 5, 1]) {
      const ids = Array.from({ length: count }, (_, i) => i + 1)
      await select(page, ids)
      remaining -= count
      await submit(page, id, ids, remaining)
      await button(page, '新转换任务').click()
    }
    await submit(tab, id, [3, 1, 2], 2, 'insufficient')
    await button(tab, '返回调整谱页').click()
    await panel(tab)
      .getByText(/本批需要 3 张，当前还可转换 2 张/)
      .waitFor()
    assert.ok(await button(tab, '提交 3 页识谱').isDisabled())
    for (const [index, n] of [3, 1, 2].entries())
      await rows(tab).nth(index).getByText(files[n].name).waitFor()
    await button(tab, '移除，第 2 页').click()
    await submit(tab, id, [3, 2], 0)
    const last = await download(tab, api, [3, 2])
    assert.equal(calls.length, 32)
    assert.equal(
      sqlite
        .prepare(
          'SELECT count(DISTINCT fingerprint_hash) FROM recognition_requests'
        )
        .pluck()
        .get(),
      1
    )
    console.log(
      '跨标签换号共享余额、余 2 交 3 返回 429 且不调用模型、保序调整及用尽后下载通过'
    )

    await logout(tab)
    await checkGate(tab, '登录后体验')
    for (const { url, bytes } of [first, last]) {
      const [response] = await Promise.all([
        page.waitForResponse(
          (r) => r.url() === url && r.request().method() === 'GET'
        ),
        page.evaluate(async (link) => {
          const response = await fetch(link, {
            credentials: 'omit',
            cache: 'no-store'
          })
          await response.arrayBuffer()
        }, url)
      ])
      assert.equal(response.status(), 200)
      assert.ok(!(await response.request().headerValue('cookie')))
      assert.ok(!(await response.request().headerValue(fingerprintHeader)))
      assert.deepEqual(await response.body(), bytes)
    }
    checkDatabase()
    console.log('退出后持两个账号的有效链接匿名取件，字节一致且未重复计量')
  }

  return { dependencies: { artifacts, quota, model }, verify }
}
