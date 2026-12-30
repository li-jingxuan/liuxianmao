import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdir } from 'node:fs/promises'
import { isAbsolute } from 'node:path'
import { pathToFileURL } from 'node:url'
import { compileAudioScore } from '@liuxianmao/lxm-editor'

const runtime = process.env.LXM_PLAYWRIGHT_MODULE ?? 'playwright'
const { chromium } = await import(
  isAbsolute(runtime) ? pathToFileURL(runtime).href : runtime
)
const editor = new URL(
  process.env.LXM_EDITOR_URL ?? 'http://127.0.0.1:3200/editor'
)
assert.equal(editor.hostname, '127.0.0.1')
const output = process.argv[2]
if (output) await mkdir(output, { recursive: true })
// 仅验证本机 UI：文件是三个占位字节，解码器只返回零值，结果用重复的单音标记测试布局和定位。
// 网络仅允许官网回环资源，账号、音频请求全部截获；禁止浏览器创建实时声音上下文。
const buffer = Buffer.from('ID3')
const seq = (length, fn) => Array.from({ length }, (_, i) => fn(i))
const rate = 44100
const frame = (i) => i * rate * 2
const source = {
  startFrame: 0,
  endFrame: frame(40),
  sampleRate: rate,
  validFrames: frame(40),
  fileSha256: createHash('sha256').update(buffer).digest('hex')
}
// 可选的单一和弦标记只验证指法图、简谱与 TAB 三层位置；不播放或生成音频。
const withChord = process.env.LXM_CHECK_CHORD === '1'
const analysis = {
  schemaVersion: 1,
  source,
  layers: {
    melody: 'available',
    chords: withChord ? 'available' : 'unavailable'
  },
  sections: seq(10, (i) => ({
    id: `s${i}`,
    label: `段落 ${i + 1}`,
    role: 'other',
    startFrame: frame(i * 4),
    endFrame: frame((i + 1) * 4)
  })),
  keyRegions: [
    {
      startFrame: 0,
      endFrame: frame(40),
      tonic: 'D',
      mode: 'major',
      oneMidi: 62
    }
  ],
  anchors: seq(41, (i) => ({
    frame: frame(i),
    quarter: i * 4,
    measure: i + 1,
    tick: 0,
    meter: [4, 4],
    bpm: 120
  })),
  melody: seq(40, (i) => ({
    noteId: `n${i}`,
    startFrame: frame(i) + rate,
    endFrame: frame(i + 1),
    voice: 'lead',
    soundingMidi: 69
  })),
  chords: withChord
    ? seq(40, (i) => ({
        startFrame: frame(i),
        endFrame: frame(i + 1),
        root: 'D',
        bass: 'D',
        quality: 'major'
      }))
    : []
}
const result = compileAudioScore(
  analysis,
  [5, 10].map((i) => ({
    ...analysis.melody[i],
    kind: 'pitch',
    id: `q${i}`,
    reason: '校对测试',
    candidates: [{ soundingMidi: 69 }, { soundingMidi: 71 }]
  }))
)
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    reducedMotion: 'reduce'
  })
  page.setDefaultTimeout(8000)
  const errors = []
  page.on('pageerror', (error) => {
    errors.push(error)
    console.error(error.message)
  })
  const shot = async (name) => {
    if (output) await page.screenshot({ path: `${output}/${name}.png` })
  }
  if (output) {
    const prototype = new URL(
      '../../../docs/v2/features/REQ-v2.0-017-AI听歌扒谱前端/prototype/index.html',
      import.meta.url
    )
    for (const scene of [
      'pick',
      'setup',
      'busy',
      'ready',
      'long',
      'arrange',
      'jobs'
    ]) {
      prototype.hash = scene
      await page.goto(prototype.href)
      await page.reload()
      await shot(`prototype-${scene}`)
    }
  }
  let remaining = 12,
    job,
    accepted,
    publish
  const upload = new Promise((resolve) => {
    accepted = resolve
  })
  const events = new Promise((resolve) => {
    publish = resolve
  })
  const policy = {
    canSubmit: true,
    maxAudioBytes: 31457280,
    maxDurationSeconds: 600,
    notice:
      '完整 MP3 将上传到六线猫，选区交给第三方 AI 分析。任务结束清理原音，记录保留 7 天，结果 24 小时内可取。'
  }
  const quota = () => ({
    limitSeconds: 600,
    remainingSeconds: remaining,
    usedSeconds: 600 - remaining,
    reservedSeconds: 0,
    resetAt: new Date(Date.now() + 3600000).toISOString()
  })
  await page.addInitScript(() => {
    localStorage.setItem('lxm-account:restore', '1')
    window.AudioContext = class {
      constructor() {
        throw new Error('测试环境已禁止播放')
      }
    }
    window.OfflineAudioContext = class {
      async decodeAudioData() {
        return new AudioBuffer({ length: 80 * 44100, sampleRate: 44100 })
      }
    }
  })
  await page.route('**/*', async (route) => {
    const req = route.request(),
      url = new URL(req.url()),
      path = url.pathname
    if (url.origin !== editor.origin) return route.abort()
    const json = (data, status = 200) =>
      route.fulfill({ status, json: { code: 0, data, msg: '' } })
    if (path === '/api/auth/me')
      return json({
        id: 'ui',
        username: '测试账号',
        email: 'ui@example.test',
        phone: null,
        hasPassword: false
      })
    if (!path.startsWith('/api/')) return route.continue()
    if (!path.startsWith('/api/audio-recognition/jobs')) return route.abort()
    if (req.method() === 'POST') {
      const payload = JSON.parse(req.postData().match(/\{"jobId".+\}/)[0])
      assert.equal(payload.maxSeconds, 80)
      assert.equal(payload.consent.accepted, true)
      await upload
      remaining -= 80
      job = {
        jobId: payload.jobId,
        status: 'running',
        stage: 'recognizing',
        createdAt: new Date().toISOString(),
        seconds: 80,
        range: { startMs: 0, endMs: 80000 },
        billing: 'reserved',
        stages: [
          '正在准备',
          '分析调性和节拍',
          '识别主旋律',
          '生成吉他谱',
          '校验谱面与试听'
        ].map((label, i) => ({
          id: ['queued', 'analyzing', 'recognizing', 'building', 'validating'][
            i
          ],
          label
        }))
      }
      return json({ job, quota: quota() }, 202)
    }
    if (path.endsWith('/events')) {
      await events
      job = {
        ...job,
        status: 'succeeded',
        billing: 'charged',
        finishedAt: new Date().toISOString(),
        expiresAt: new Date(Date.now() + 86400000).toISOString()
      }
      return route.fulfill({
        contentType: 'text/event-stream',
        body: `event: snapshot\ndata: ${JSON.stringify({ ...job, seq: 1 })}\n\n`
      })
    }
    if (path.endsWith('/jobs'))
      return json({
        jobs: job ? [job] : [],
        policy,
        quota: quota(),
        nextCursor: null
      })
    return json({ job: { ...job, result }, quota: quota() })
  })
  const click = (name) =>
    page.getByRole('button', { name, exact: true }).click()
  const visible = (selector) => page.locator(selector).waitFor()
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text().slice(-1500))
  })
  await page.goto(editor.href, { timeout: 40000 })
  // Next 的本地开发角标会遮住左下角交付按钮；只在测试页屏蔽工具层，不改产品样式。
  await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' })
  await click('听歌扒谱')
  await visible('.welcome .primary:enabled')
  await shot('pick')
  await page
    .locator('[data-audio] input[type=file]')
    .setInputFiles({ name: '无声测试.mp3', mimeType: 'audio/mpeg', buffer })
  await visible('.setup')
  await shot('low')
  await click('选取前 12 秒')
  assert.match(await page.locator('.quota').innerText(), /预占 12 秒/)
  remaining = 600
  await click('任务记录')
  await visible('dialog[open]')
  await page.keyboard.press('Escape')
  await click('设置')
  await shot('settings')
  await page.locator('dialog select').first().selectOption({ label: '整首' })
  await click('应用设置')
  await shot('setup')
  await click('开始扒谱')
  await visible('dialog[open] .primary:disabled')
  await shot('consent')
  await page.locator('dialog input').check()
  await click('确认并预占 80 秒')
  await visible('.uploadArt')
  await shot('upload')
  accepted()
  await visible('.recognitionArt')
  await shot('busy')
  await click('图片识谱')
  await click('听歌扒谱')
  await click('任务记录')
  await visible('dialog .record')
  await shot('jobs')
  publish()
  await page.getByText('已完成', { exact: true }).waitFor()
  await page.keyboard.press('Escape')
  await shot('ready')
  assert.equal(await page.locator('[data-audio] .preview').count(), 0)
  await click('预览与校对')
  await visible('.paper')
  // 缺少和弦仍可校对旋律，提示须在结果区域可见；无声样例每行四节，简谱含休止符也应位于 TAB 之上。
  if (withChord) await page.locator('.staff circle').first().waitFor()
  else
    await page
      .locator('[data-audio] .amber')
      .filter({ hasText: '无和弦素材' })
      .first()
      .waitFor()
  assert(
    await page.locator('.staff').evaluateAll(
      (rows) =>
        rows.length === 10 &&
        rows.every((row) => {
          const digits = [...row.querySelectorAll('[data-numbered-event]')]
          const strings = [...row.querySelectorAll('line')].filter(
            (line) => line.x2.baseVal.value - line.x1.baseVal.value > 80
          )
          return (
            row.querySelectorAll('button').length === 4 &&
            digits.length > 0 &&
            strings.length > 0 &&
            Math.max(...digits.map((n) => n.getBoundingClientRect().bottom)) <
              Math.min(...strings.map((l) => l.getBoundingClientRect().top))
          )
        })
    )
  )
  assert.equal(await page.locator('.staff button').count(), 40)
  assert.match(await page.locator('.position').innerText(), /第 6 小节/)
  for (const [width, height] of [
    [1440, 900],
    [1440, 768],
    [1680, 1050],
    [1920, 925]
  ]) {
    await page.setViewportSize({ width, height })
    await page.waitForFunction(
      () =>
        document.querySelector('.preview').clientWidth ===
        innerWidth -
          312 -
          Math.min(384, Math.max(352, Math.round(innerWidth * 0.24)))
    )
    const dims = await page.evaluate(() =>
      ['.player', '.edges', '.wave', '.transport button', '.actions'].map(
        (sel) => {
          const rect = document
            .querySelector(`[data-audio] ${sel}`)
            .getBoundingClientRect()
          return [rect.width, rect.height]
        }
      )
    )
    console.log(width, height, dims)
    await shot(`long-${width}x${height}`)
    assert.equal(dims[0][1], height === 768 ? 84 : 88)
    assert.equal(dims[1][0], 164)
    assert.equal(dims[4][1], 56)
  }
  await page.setViewportSize({ width: 1440, height: 900 })
  await click('末节')
  assert.match(await page.locator('.position').innerText(), /01:18 – 01:20/)
  await click('首节')
  await click('下一处')
  await page.locator('.choice button').last().click()
  assert(await page.getByRole('button', { name: '播放全谱' }).isDisabled())
  await click('改音并确认')
  assert.match(await page.locator('.position').innerText(), /第 11 小节/)
  await click('调整编配')
  await page.locator('.inspector select').first().selectOption('D')
  await shot('arrange')
  assert(await page.getByRole('button', { name: '添加到编辑器' }).isDisabled())
  await click('放弃预览')
  await click('调整编配')
  await page.locator('.inspector select').first().selectOption('D')
  await click('应用编配')
  assert(await page.getByRole('button', { name: '添加到编辑器' }).isEnabled())
  await click('返回原谱')
  await click('添加到编辑器')
  await click('保留当前谱')
  await click('下载 .lxm')
  const download = page.waitForEvent('download')
  await page.locator('dialog .primary').click()
  assert.match((await download).suggestedFilename(), /\.lxm$/)
  await click('添加到编辑器')
  await click('继续')
  await page.locator('[data-score-title]:focus').waitFor()
  await page
    .getByText(/待导出/)
    .first()
    .waitFor()
  await shot('added')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
