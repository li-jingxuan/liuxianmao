import assert from 'node:assert/strict'
import { readFile, mkdir } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { decodeScoreFile } from '../../../../../packages/lxm-editor/dist/public.js'

// 与图片识谱原型共用 Playwright 的本地加载方式。截图只写入调用方指定的目录。
const runtime = process.env.LXM_PLAYWRIGHT_MODULE
const { chromium } = await import(
  runtime ? pathToFileURL(runtime).href : 'playwright'
)
const browser = await chromium.launch({ channel: 'chrome' })
const output = process.argv[2]
if (output) await mkdir(output, { recursive: true })
try {
  const page = await browser.newPage()
  const errors = []
  page.setDefaultTimeout(4500)
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('request', (r) => {
    if (!r.url().startsWith('file:')) errors.push(r.url())
  })
  page.on('requestfailed', (r) => errors.push(r.url()))
  const action = (key) => page.locator(`[data-do="${key}"]`).first()
  const click = (key) => action(key).click()
  const scene = (key) => click('scene:' + key)
  const field = (name) => page.locator(`[data-key="${name}"]`)
  await page.goto(new URL('index.html', import.meta.url).href)
  const scenes = await page
    .locator('#scenes button')
    .evaluateAll((buttons) => buttons.map((b) => b.dataset.do.split(':')[1]))
  for (const [width, height] of [
    [1440, 768],
    [1440, 900],
    [1680, 1050]
  ]) {
    await page.setViewportSize({ width, height })
    for (const id of scenes) {
      await scene(id)
      assert.equal(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth &&
            document.documentElement.scrollHeight <= innerHeight
        ),
        true,
        `${width}×${height} ${id}`
      )
      if (output && width === 1440 && height === 900)
        await page.screenshot({ path: `${output}/${id}.png` })
    }
  }
  await scene('review')
  await click('source')
  await click('tabSound')
  await click('loop')
  await click('tabSound')
  await click('pitch:6')
  assert(await action('download').isDisabled())
  await click('accept')
  assert.match(await page.locator('#player').innerText(), /第 11 小节/)
  await click('accept')
  await click('arrange')
  await field('key').selectOption('D')
  await click('apply')
  await field('key').selectOption('C')
  await field('capo').selectOption('0')
  assert(await action('apply').isDisabled())
  await field('keep').uncheck()
  await click('apply')
  await click('cancel')
  await click('discard')
  const download = page.waitForEvent('download')
  await click('download')
  const decoded = decodeScoreFile(await readFile(await (await download).path()))
  assert(decoded.ok, decoded.errors?.join('\n'))
  const track = decoded.document.score.tracks[0]
  assert.equal(track.capo, 0)
  assert.equal(track.measures[5].numberedVoice.events[3].items[0].token, '6')
  await click('versions')
  await click('version:0')
  await click('add')
  await click('ok')
  await click('cancel')
  assert.equal(await page.locator('#title').innerText(), '理想')
  await click('add')
  await click('ok')
  await click('ok')
  await click('ok')
  assert.match(await page.locator('#title').innerText(), /待导出/)
  await scene('guest')
  await click('login')
  await click('ok')
  await click('pick')
  await click('ok')
  await page.locator('#advanced summary').click()
  await field('range').selectOption('选取片段')
  await field('start').selectOption('00:04')
  await click('consent')
  assert(await action('ok').isDisabled())
  await page.check('#authorize')
  await click('ok')
  await click('history')
  await click('ai')
  await action('jobs').waitFor()
  await click('jobs')
  await click('back')
  await action('review').waitFor({ timeout: 13000 })
  await click('review')
  assert.equal(await page.locator('.staff button').count(), 4)
  await click('new')
  await click('ok')
  await click('jobs')
  await page.getByText('刚刚 · 晴天以后').click()
  await click('review')
  assert.equal(await page.locator('.staff button').count(), 4)
  assert.match(await page.locator('#player').innerText(), /00:04 – 00:12/)
  assert(await action('relink').isVisible())
  await click('delete')
  await click('ok')
  await click('jobs')
  assert.equal(await page.getByText('刚刚 · 晴天以后').count(), 0)
  await scene('low')
  assert(await action('consent').isDisabled())
  await click('clip')
  assert(await action('consent').isEnabled())
  await scene('offline')
  await click('resume')
  await click('abort')
  await click('ok')
  assert.match(await page.locator('#content').innerText(), /未扣额/)
  await scene('jobs')
  await click('record:restore')
  await click('review')
  await click('relink')
  await click('ok')
  assert(await action('source').isVisible())
  const samples = await page.evaluate(() =>
    ['C', 'G', 'D'].flatMap((key) =>
      Array.from({ length: 13 }, (_, capo) =>
        scoreFile(0, 16, { ...defaults(), key, capo, keep: false })
      )
    )
  )
  for (const sample of samples) {
    const result = decodeScoreFile(Buffer.from(sample))
    assert(result.ok, result.errors?.join('\n'))
  }
  assert.deepEqual(errors, [])
  console.log(
    `${scenes.length} scenes × 3 viewports, review, download, import, task recovery, quota and ${samples.length} score variants passed`
  )
} finally {
  await browser.close()
}
