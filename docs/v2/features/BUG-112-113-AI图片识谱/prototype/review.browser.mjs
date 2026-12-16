import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
import { join } from 'node:path'

// 只检验本地评审稿。可选参数指定截图目录，所有网络请求均视为失败。
const runtime = process.env.LXM_PLAYWRIGHT_MODULE
const { chromium } = await import(
  runtime ? pathToFileURL(runtime).href : 'playwright'
)
const browser = await chromium.launch({ channel: 'chrome' })
const output = process.argv[2]
try {
  const page = await browser.newPage({ deviceScaleFactor: 2 })
  const errors = []
  page.setDefaultTimeout(6000)
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('requestfailed', (request) => errors.push(request.url()))
  page.on('request', (request) => {
    if (!request.url().startsWith('file:')) errors.push(request.url())
  })
  const scene = async (key) => {
    await page.click(`[data-scene=${key}]`)
    await page.waitForSelector(`[data-scene=${key}][aria-pressed=true]`)
  }
  const action = (name) => page.locator(`[data-action=${name}]`).first()
  const show = (key) => page.locator(key).isVisible()
  await page.goto(new URL('index.html', import.meta.url).href)
  const keys = await page
    .locator('[data-scene]')
    .evaluateAll((nodes) => nodes.map((node) => node.dataset.scene))
  for (const [width, height] of [
    [1440, 768],
    [1440, 900],
    [1680, 1050]
  ]) {
    await page.setViewportSize({ width, height })
    await scene('guest')
    await page.click('#historyLauncher')
    assert.ok((await show('#historyPanel')) && !(await show('#panel')))
    assert.equal((await page.locator('#historyPanel').boundingBox()).width, 272)
    assert.equal(await page.locator('nav [aria-expanded=true]').count(), 1)
    // 防止图标和标签排在同一行，导致窄轨上的「历史」断成两行。
    assert.ok(
      await page.locator('nav button').evaluateAll((buttons) =>
        buttons.every((button) => {
          const label = button.querySelector('span').getBoundingClientRect()
          const icon = button.querySelector('svg').getBoundingClientRect()
          return (
            label.top >= icon.bottom &&
            label.height <= 14 &&
            label.width <= button.clientWidth
          )
        })
      )
    )
    assert.deepEqual(
      await page
        .locator('nav button')
        .evaluateAll((nodes) =>
          nodes.map((n) => [n.offsetWidth, n.offsetHeight])
        ),
      [
        [34, 44],
        [34, 44]
      ]
    )
    if (output && width === 1440 && height === 900) {
      await page.mouse.move(600, 400)
      await page.screenshot({
        path: join(output, 'history.png'),
        clip: { x: 0, y: 91, width: 312, height: 768 }
      })
    }
    await page.keyboard.press('Escape')
    assert.ok(await show('#historyLauncher:focus'))
    assert.equal(await page.locator('nav [aria-expanded=true]').count(), 0)
    for (const key of keys) {
      await scene(key)
      const fits = await page.evaluate(() => {
        const panel = document.querySelector('#panel')
        const body = document.querySelector('#content')
        return (
          panel.offsetWidth === 272 &&
          document.documentElement.scrollWidth === innerWidth &&
          body.scrollWidth === body.clientWidth &&
          body.scrollHeight <= body.clientHeight + 1 &&
          panel.getBoundingClientRect().bottom <= innerHeight
        )
      })
      assert.ok(fits, `${width} × ${height} / ${key}`)
      if (output && width === 1440 && height === 900) {
        await page.screenshot({
          path: join(output, `${key}.png`),
          clip: { x: 0, y: 91, width: 312, height: 768 }
        })
        if (key === 'guest' || key === 'review')
          await page.screenshot({
            path: join(output, `editor-${key}.png`),
            scale: 'css'
          })
      }
    }
  }
  await scene('guest')
  assert.equal(await action('pick').count(), 0)
  await action('start').click()
  await page.click('#confirm')
  await action('pick').click()
  await action('sort').press('ArrowDown')
  assert.match(await page.locator('li').first().innerText(), /02.jpg/)
  await page.click('#historyLauncher')
  await page.click('[data-step="2"]')
  assert.equal(await page.locator('#steps .undone').count(), 2)
  await page.click('#redoStep')
  assert.equal(await page.textContent('#steps [aria-current] b'), '输入歌词')
  await page.click('#undoStep')
  assert.equal(await page.textContent('#steps [aria-current] b'), '修改音符')
  await page.click('#launcher')
  assert.ok(!(await show('#historyPanel')))
  assert.match(await page.locator('#content li').first().innerText(), /02.jpg/)
  await page.click('#collapse')
  await page.click('#launcher')
  assert.match(await page.locator('li').first().innerText(), /02.jpg/)
  await page.hover('#helpButton')
  assert.ok(await show('#rule'))
  await page.keyboard.press('Escape')
  assert.ok(!(await show('#rule')) && (await show('#panel')))
  await action('submit').click()
  await action('preview').waitFor()
  assert.equal(await page.textContent('.meter b'), '28')
  assert.ok(!(await show('.reviews section:first-of-type')))
  await page.click('.reviews summary')
  await page.click('.originals summary')
  assert.equal(await page.locator('[data-action=lxm]').count(), 3)
  for (const name of ['zip', 'lxm']) {
    await action(name).click()
    assert.match(await page.textContent('#notice'), /模拟下载/)
  }
  await action('preview').click()
  await page.click('#cancel')
  await action('new').click()
  assert.equal(await page.textContent('.meter b'), '28')
  await scene('quota')
  assert.ok(await action('submit').isDisabled())
  await action('remove').click()
  assert.ok(await action('submit').isEnabled())
  await scene('repair')
  assert.ok(await action('submit').isDisabled())
  await action('replace').click()
  assert.ok(await action('submit').isEnabled())
  await action('submit').click()
  await action('stop').click()
  assert.match(await page.textContent('.alert'), /再次扣减/)
  assert.deepEqual(errors, [])
  console.log(`${keys.length} 个场景 × 3 种视口及识谱交互通过，未联网`)
} finally {
  await browser.close()
}
