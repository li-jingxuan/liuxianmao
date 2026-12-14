import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { isAbsolute } from 'node:path'
import { pathToFileURL } from 'node:url'
import { unzipSync } from 'fflate'

const runtime = process.env.LXM_PLAYWRIGHT_MODULE ?? 'playwright'
const { chromium } = await import(
  isAbsolute(runtime) ? pathToFileURL(runtime).href : runtime
)
// 此脚本模拟同源账号、查额、上传和取件。默认用回环 IP 访问 Next，避免开发页走
// localhost 跨端口直连，跨域预检由 auth-integration.browser.mjs 单独验证。
const editor = new URL(
  process.env.LXM_EDITOR_URL ?? 'http://127.0.0.1:3000/editor'
)
assert.ok(
  ['localhost', '127.0.0.1', '[::1]'].includes(editor.hostname),
  '仅允许本地官网'
)
const prototype = new URL(
  '../../../docs/v2/features/REQ-v2.0-002-支持传入图片六线谱，翻译成 .lxm 曲谱/prototype/',
  import.meta.url
)
const buffer = await readFile(new URL('tab.png', prototype))
const image = (name) => ({ name, mimeType: 'image/png', buffer })
const sample = await readFile(new URL('sample.lxm', prototype))
const { score } = JSON.parse(sample)
const fileName = 'sample.lxm'
const api = '/api/score-recognition'
const issues = [
  {
    pageNumber: 1,
    code: 'UNREADABLE_TAB',
    message: '谱线模糊，无法辨认品位。'
  },
  { pageNumber: 2, code: 'NOT_TAB', message: '图片中没有六线谱。' }
]

// 同批并行启动，模拟第二页先完成，整批成功后才发布一份合并成品。
function stream(downloadUrl, pages = [], reviews) {
  const event = (name, data) =>
    `event: ${name}\ndata: ${JSON.stringify(data)}\n\n`
  let body = ''
  for (const pageNumber of [1, 2])
    body += event('page', { pageNumber, stage: 'recognizing' })
  for (const pageNumber of [2, 1]) {
    const issue = pages[pageNumber - 1]
    body += event(
      'page',
      issue
        ? { ...issue, stage: 'failed' }
        : { pageNumber, stage: 'converting' }
    )
  }
  if (pages.length) {
    const error = {
      code: 'UNRECOGNIZABLE_PAGES',
      message: '请替换以下谱页后重新提交。',
      pages
    }
    return body + event('failed', { error })
  }
  for (const pageNumber of [1, 2])
    body += event('page', { pageNumber, stage: 'succeeded' })
  return (
    body +
    event('completed', {
      fileName,
      downloadUrl,
      pageCount: 2,
      reviews,
      expiresAt: new Date(Date.now() + 30 * 60_000).toISOString()
    })
  )
}

const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
    serviceWorkers: 'block'
  })
  page.setDefaultTimeout(10_000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  const uploads = []
  let quotaReads = 0
  let environment
  let remaining = 30
  await page.addInitScript(() =>
    localStorage.setItem('lxm-account:restore', '1')
  )
  const first = Promise.withResolvers()
  let artifact
  const expired = new Set()
  // 只放行官网自身的静态资源和页面，任何识谱请求都不能穿透到真实服务。
  await page.route('**/*', async (route, request) => {
    const { origin, pathname } = new URL(request.url())
    if (origin !== editor.origin) return route.abort()
    if (pathname === '/api/auth/me' || pathname === '/api/auth/login')
      return route.fulfill({
        json: {
          id: 'demo',
          username: null,
          email: null,
          phone: '138****0000',
          hasPassword: true
        }
      })
    if (pathname === `${api}/quota`) {
      quotaReads++
      const id = request.headers()['x-recognition-fingerprint']
      assert.match(id, /^[a-f0-9]{32}$/)
      environment ??= id
      assert.equal(id, environment)
      return route.fulfill({
        json: {
          limit: 30,
          remaining,
          resetAt: new Date(Date.now() + 3600000).toISOString()
        }
      })
    }
    if (pathname === api && request.method() === 'POST') {
      assert.equal(request.headers()['x-recognition-fingerprint'], environment)
      const attempt = uploads.push(request)
      if (attempt === 7)
        return route.fulfill({
          status: 401,
          json: { error: { code: 'AUTH_REQUIRED', message: '请先登录' } }
        })
      if (attempt === 6)
        return route.fulfill({
          status: 429,
          json: { error: { code: 'QUOTA_INSUFFICIENT', message: '额度不足' } }
        })
      if (attempt === 5) {
        const problem = { code: 'INVALID_IMAGE', message: '第 1 页图片损坏。' }
        return route.fulfill({
          status: 415,
          json: {
            error: { ...problem, pages: [{ ...problem, pageNumber: 1 }] }
          }
        })
      }
      artifact = `${api}/files/${String(attempt).padStart(32, '0')}.lxm`
      // 换图重提后模拟连续的三个琶音补全，后续批次恢复无复核项的普通结果。
      const reviews =
        attempt === 3
          ? [1, 2, 3].map((beatNumber) => ({
              pageNumber: 1,
              measureNumber: 8,
              beatNumber,
              message: '琶音缺少起音，已在第 1、2、3 弦补入 x，请核对和弦指法。'
            }))
          : undefined
      const body = stream(artifact, attempt === 2 ? issues : [], reviews)
      if (attempt === 1) await first.promise
      return route.fulfill({
        contentType: 'text/event-stream; charset=utf-8',
        body
      })
    }
    if (pathname === artifact && request.method() === 'GET') {
      if (expired.has(pathname))
        return route.fulfill({
          status: 410,
          json: {
            error: { code: 'ARTIFACT_EXPIRED', message: '下载文件已过期。' }
          }
        })
      return route.fulfill({ contentType: 'application/json', body: sample })
    }
    if (pathname.startsWith('/api/') || request.method() !== 'GET')
      return route.abort()
    return route.continue()
  })
  await page.goto(editor.href, { timeout: 60_000 })
  const panel = page.locator('[data-recognition-panel]')
  const rows = panel.locator('ol > li')
  const button = (name) => panel.getByRole('button', { name, exact: true })
  const rowDownload = (n) => button(`下载，第 ${n} 页入口，保存 2 页合并曲谱`)
  const add = button('添加到编辑器')
  const submit = button('提交 2 页识谱')
  const resubmit = button('重新提交完整 2 页')
  async function download(trigger, extension) {
    const [file] = await Promise.all([
      page.waitForEvent('download'),
      trigger.click()
    ])
    assert.ok(file.suggestedFilename().endsWith(extension))
    return readFile(await file.path())
  }

  // 即使已恢复账号，主动点击之前也不应采集指纹或挂载选图控件。
  await panel.waitFor()
  await button('开始 AI 识谱').waitFor()
  assert.equal(await panel.locator('input[type=file]').count(), 0)
  assert.equal(quotaReads, 0)
  await button('开始 AI 识谱').click()
  await page.waitForFunction(() => {
    const input = document.querySelector(
      '[data-recognition-panel] input[multiple]'
    )
    return (
      input && Object.keys(input).some((key) => key.startsWith('__reactProps$'))
    )
  })
  const input = panel.locator('input[multiple]')
  assert.equal(quotaReads, 1)
  await panel.getByRole('button', { name: /额度说明|次数说明/ }).hover()
  await page.getByRole('tooltip').filter({ hasText: '北京时间' }).waitFor()
  const launcher = page.getByRole('button', {
    name: 'AI 图片识谱',
    exact: true
  })
  assert.equal((await panel.boundingBox()).width, 272)
  assert.equal(
    (await page.locator('[data-history-rail]').boundingBox()).width,
    40
  )
  await page.waitForFunction(() => {
    const area = document.querySelector('[data-score-viewport]')
    return area && area.scrollWidth <= area.clientWidth
  })
  await button('添加图片').press('Escape')
  await launcher.and(page.locator(':focus')).waitFor()
  // 面板收起后，键盘回焦和鼠标悬停都能看到图标的用途，移出时提示消失。
  const tip = (text) => page.getByRole('tooltip').filter({ hasText: text })
  const imageTip = tip('上传图片识别六线谱')
  await imageTip.waitFor()
  await launcher.blur()
  const historyButton = page.getByRole('button', {
    name: '操作历史',
    exact: true
  })
  await historyButton.hover()
  await tip('操作历史').waitFor()
  await imageTip.waitFor({ state: 'hidden' })
  await launcher.hover()
  await imageTip.waitFor()
  assert.equal(await launcher.getAttribute('title'), null)
  await page.locator('[data-score-zoom="125"]').waitFor()
  await launcher.click()
  await page.getByRole('button', { name: '放大谱面' }).click()
  await page.locator('[data-score-zoom="100"]').waitFor()
  await launcher.click()
  await page.locator('[data-score-zoom="100"]').waitFor()
  await launcher.click()
  await page.getByRole('button', { name: /^谱面缩放：/ }).click()
  await page.getByRole('menuitem', { name: '适应宽度' }).click()
  await input.setInputFiles([image('a.png'), image('b.png')])
  await button('调整第 2 页顺序').press('ArrowUp')
  await rows.first().getByText('b.png').waitFor()
  await button('调整第 1 页顺序').and(page.locator(':focus')).waitFor()

  // 让首批停在请求中，切换历史后仍能取消并按原页序提交。
  await Promise.all([page.waitForRequest(editor.origin + api), submit.click()])
  await page.getByRole('button', { name: '操作历史', exact: true }).click()
  await page.locator('[data-history-panel]').waitFor()
  assert.ok(await panel.isHidden())
  await page.getByRole('button', { name: 'AI 图片识谱', exact: true }).click()
  await button('取消转换').click()
  first.resolve()
  await button('重新转换').click()

  // 第 1 页自动展开后直接点击相邻行换图。手动点击原因会固定展开，掩盖失焦导致的按钮移位。
  await button('查看第 1 页失败原因').and(page.locator(':focus')).waitFor()
  await rows.first().getByText(issues[0].message).waitFor()
  assert.ok(await add.isHidden())
  assert.ok(await rowDownload(1).isHidden())
  for (const n of [2, 1]) {
    assert.ok(await resubmit.isDisabled())
    const [chooser] = await Promise.all([
      page.waitForEvent('filechooser'),
      button(`替换图片，第 ${n} 页`).click()
    ])
    await chooser.setFiles(image(`fixed-${n}.png`))
    await rows
      .nth(n - 1)
      .getByText('已替换，待重试')
      .waitFor()
  }
  await resubmit.click()
  const summary = panel.getByText('已自动处理 3 项，请对照原图复核')
  const position = panel.getByText('第 1 页 · 整谱第 8 小节 第 2 拍')
  await summary.waitFor()
  assert.ok(await position.isHidden())
  await summary.click()
  await position.waitFor()
  assert.deepEqual(await download(rowDownload(1), '.lxm'), sample)
  assert.ok(await position.isVisible())
  const zip = unzipSync(await download(button('下载全部'), '.zip'))
  assert.deepEqual(Object.keys(zip), [fileName])
  assert.deepEqual(Buffer.from(zip[fileName]), sample)

  const preview = page.getByRole('dialog', { name: '打开曲谱预览' })
  await add.click()
  for (const text of [
    fileName,
    score.title,
    score.tracks[0].name,
    `${score.tempoBpm} BPM`
  ]) {
    await preview.getByText(text, { exact: true }).waitFor()
  }
  await page.keyboard.press('Escape')
  await add.and(page.locator(':focus')).waitFor()
  await add.click()
  await preview.getByRole('button', { name: '确认打开' }).click()
  await page.locator('header').getByText(score.title, { exact: true }).waitFor()
  const pending = page
    .locator('[data-file-status="pending"]')
    .filter({ hasText: '待导出' })
  await pending.waitFor()
  await page.locator('[data-score-title]:focus').waitFor()
  const unloadProtected = () =>
    page.evaluate(
      () =>
        !window.dispatchEvent(new Event('beforeunload', { cancelable: true }))
    )
  assert.ok(await unloadProtected())
  assert.deepEqual(await download(rowDownload(2), '.lxm'), sample)
  await add.click()
  await preview.getByRole('button', { name: '确认打开' }).click()
  const replace = page.getByRole('dialog', { name: '换谱前导出当前曲谱？' })
  await replace.getByRole('button', { name: '继续编辑' }).click()
  await add.and(page.locator(':focus')).waitFor()
  assert.ok(await pending.isVisible())

  // 成品过期只让本次链接失效，保留换图后的页序，重提后应能取到新成品。
  expired.add(artifact)
  const [gone] = await Promise.all([
    page.waitForResponse(editor.origin + artifact),
    rowDownload(1).click()
  ])
  assert.equal(gone.status(), 410)
  await button('重新提交图片').click()
  assert.deepEqual(await download(rowDownload(1), '.lxm'), sample)
  assert.ok(await summary.isHidden())
  await button('＋ 新转换任务').click()
  await rows.first().waitFor({ state: 'detached' })
  assert.ok(await pending.isVisible())

  // 超限提示固定在提交区。确认放弃只清空图片，不能清除待导出标记。
  const extra = Array.from({ length: 6 }, (_, i) =>
    image(`连续图片-${'长文件名'.repeat(8)}-${i}.png`)
  )
  await input.setInputFiles(extra)
  const skipped = panel.locator('details')
  await skipped.locator('summary').click()
  assert.equal(await rows.count(), 5)
  assert.ok((await skipped.innerText()).includes(extra[5].name))
  const bounds = await skipped.boundingBox()
  assert.ok(
    bounds.y + bounds.height <= (await button('提交 5 页识谱').boundingBox()).y
  )
  await rows.last().dragTo(rows.first())
  await rows.first().getByText(extra[4].name).waitFor()
  await button('提交 5 页识谱').click()
  await button('返回调整谱页').click()
  await button('移除，第 1 页').click()
  await button('放弃本批').click()
  const abandon = page.getByRole('dialog', { name: '放弃本批识谱？' })
  await abandon.waitFor()
  await page.keyboard.press('Escape')
  await button('放弃本批').and(page.locator(':focus')).waitFor()
  assert.equal(await rows.count(), 4)
  await button('放弃本批').click()
  await abandon.getByRole('button', { name: '确认放弃' }).click()
  await button('添加图片').and(page.locator(':focus')).waitFor()
  assert.equal(await rows.count(), 0)
  assert.ok(await pending.isVisible())

  // 识谱面板清空后，主动导出应等到确认下载才允许离开。取消后再次下载仍需确认。
  const confirmation = page.getByRole('dialog', { name: '确认曲谱已下载' })
  for (const name of ['继续编辑', '已下载']) {
    await page.getByRole('button', { name: '导出', exact: true }).click()
    const bytes = await download(
      page.getByRole('menuitem', { name: /\.lxm/ }),
      '.lxm'
    )
    assert.equal(JSON.parse(bytes).score.title, score.title)
    await confirmation.waitFor()
    assert.ok(await pending.isVisible())
    assert.ok(await unloadProtected())
    await confirmation.getByRole('button', { name, exact: true }).click()
    await confirmation.waitFor({ state: 'hidden' })
    assert.equal(await unloadProtected(), name === '继续编辑')
  }
  await page.locator('[data-file-status="exported"]').waitFor()

  // 服务端余量可能已被另一个标签页用尽。刷新后保留当前批次并禁止提交。
  remaining = 0
  await input.setInputFiles(image('last.png'))
  await button('提交 1 页识谱').click()
  await panel
    .getByText('今日可用次数已用完，次日 0 点刷新', { exact: true })
    .waitFor()
  assert.ok(await button('今日次数已用完').isDisabled())
  remaining = 1
  await button('刷新额度').click()
  await button('重试转换').waitFor()
  assert.equal(await rows.count(), 1)

  // 登录在提交时失效，隐藏文件控件。原账号重新登录只恢复余量和已选图，不自动重传。
  await button('重试转换').click()
  await button('重新登录').waitFor()
  assert.equal(await panel.locator('input[type=file]').count(), 0)
  await button('重新登录').click()
  const login = page.locator('dialog:modal')
  await login.getByRole('tab', { name: '密码登录' }).click()
  await login.getByLabel('手机号或邮箱').fill('13800000000')
  await login.getByLabel('密码', { exact: true }).fill('Example2026')
  await login.locator('button[type=submit]').click()
  await panel.getByText('今日剩余 1 / 30 张', { exact: true }).waitFor()
  await rows.first().getByText('last.png').waitFor()
  assert.ok(await button('重试转换').isEnabled())
  assert.equal(await panel.getByText(/登录已失效/).count(), 0)

  const batches = []
  for (const request of uploads) {
    const headers = request.headers()
    assert.equal(headers.accept, 'text/event-stream')
    const form = await new Response(request.postDataBuffer(), {
      headers: { 'Content-Type': headers['content-type'] }
    }).formData()
    batches.push(form.getAll('images').map((file) => file.name))
  }
  const sorted = ['b.png', 'a.png']
  const fixed = ['fixed-1.png', 'fixed-2.png']
  assert.deepEqual(batches, [
    sorted,
    sorted,
    fixed,
    fixed,
    [4, 0, 1, 2, 3].map((i) => extra[i].name),
    ['last.png'],
    ['last.png']
  ])
  assert.deepEqual(errors, [])
  console.log(
    '官网识谱布局、排序、历史切换、取消、换图重提、下载、换谱保护、过期恢复和首次导出确认通过。'
  )
} finally {
  await browser.close()
}
