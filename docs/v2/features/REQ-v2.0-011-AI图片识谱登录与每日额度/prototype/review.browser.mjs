import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { isAbsolute, join } from 'node:path'

// 只校验本地交互稿。选填截图目录，便于复核视口与固定操作区。
const runtime = process.env.LXM_PLAYWRIGHT_MODULE ?? 'playwright'
const { chromium } = await import(
  isAbsolute(runtime) ? pathToFileURL(runtime).href : runtime
)
const browser = await chromium.launch({ channel: 'chrome' })
const output = process.argv[2]
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('request', (req) => {
    if (!req.url().startsWith('file:')) errors.push(req.url())
  })
  page.on('requestfailed', (req) => errors.push(req.url()))
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  const scene = (key) => page.click(`[data-scene="${key}"]`)
  const balance = async (n) =>
    assert.equal(await page.textContent('#quota strong'), String(n))
  const capture = async (name, selector) => {
    if (!output) return
    const target = selector ? page.locator(selector) : page
    await target.screenshot({ path: join(output, `req011-${name}.png`) })
  }
  for (const [width, height] of [
    [1440, 900],
    [1440, 768],
    [1680, 1050]
  ]) {
    await page.setViewportSize({ width, height })
    await page.goto(new URL('index.html', import.meta.url).href)
    const keys = await page
      .locator('#scenes button')
      .evaluateAll((nodes) => nodes.map((node) => node.dataset.scene))
    for (const key of keys) {
      await scene(key)
      const layout = await page.evaluate(() => {
        const panel = document.querySelector('#panel')
        return [
          document.body.scrollWidth,
          panel.offsetWidth,
          panel.scrollWidth - panel.clientWidth,
          document.querySelector('#review').getBoundingClientRect().bottom
        ]
      })
      assert.deepEqual(layout, [width, 272, 0, height], key)
      if (['guest', 'expired', 'first', 'blocked'].includes(key))
        assert.equal(await page.isVisible('#pick'), false)
      if (height === 768) await capture(key, '#panel')
    }
    if (height === 900) {
      await scene('guest')
      await capture('workspace')
      await page.click('#entry')
      await capture('login', '#login')
      await page.keyboard.press('Escape')
      assert.equal(
        await page.evaluate(() => document.activeElement.id),
        'entry'
      )
    }
    console.log(`${width} × ${height}，${keys.length} 个场景布局通过`)
  }
  await scene('guest')
  await page.click('#entry')
  await page.click('#byPassword')
  await page.click('#signIn')
  assert.equal(await page.evaluate(() => document.activeElement.id), 'pick')
  await balance(8)
  await page.hover('#info')
  assert(await page.isVisible('#rule'))
  assert.match(await page.innerText('#rule'), /北京时间/)
  await page.keyboard.press('Escape')
  assert(await page.isHidden('#rule'))
  await page.focus('#info')
  assert(await page.isVisible('#rule'))
  for (let i = 0; i < 5; i++) await page.click('#pick')
  assert(await page.isDisabled('#pick'))
  await page.locator('.grip').first().press('ArrowDown')
  assert.equal(
    await page.locator('.filename').first().innerText(),
    '山谷-02.png'
  )
  await page.click('#send')
  await page.click('#send')
  await page.click('#refresh')
  await balance(8)
  assert.equal(await page.locator('#files li').count(), 5)
  await scene('bad')
  await balance(8)
  assert(await page.isDisabled('#send'))
  await page.getByText('替换图片', { exact: true }).click()
  assert(await page.isEnabled('#send'))
  await scene('failed')
  await balance(8)
  await page.click('#send')
  await page.waitForSelector('.resultActions')
  await balance(6)
  await scene('last')
  await page.click('#send')
  await page.waitForSelector('.resultActions')
  await balance(0)
  assert(await page.isDisabled('#send'))
  await page.getByText('下载全部', { exact: true }).click()
  await balance(0)
  await scene('full')
  assert.equal(
    await page.innerText('#notice'),
    '今日可用次数已用完，次日 0 点刷新'
  )
  assert(await page.isDisabled('#send'))
  await scene('reserved')
  await balance(1)
  assert(await page.isDisabled('#send'))
  await page.click('#refresh')
  await balance(3)
  await scene('pending')
  await page.click('#refresh')
  await balance(8)
  assert(await page.isHidden('.resultActions'))
  await scene('first')
  assert.equal(await page.innerText('#entry'), '开始 AI 识谱')
  await scene('expired')
  await page.click('#entry')
  await page.click('#signIn')
  assert.equal(await page.locator('#files li').count(), 2)
  await scene('blocked')
  await page.click('#entry')
  assert(await page.isEnabled('#pick'))
  assert.deepEqual(errors, [])
  console.log(
    '登录、提示、换序、取消、失败重试、最后一张、断线刷新、重新登录、环境异常和离线检查通过'
  )
} finally {
  await browser.close()
}
