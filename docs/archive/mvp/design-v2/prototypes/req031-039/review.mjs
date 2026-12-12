import { chromium } from '/Users/nice02/.npm/_npx/31e32ef8478fbf80/node_modules/playwright/index.mjs'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
const base = new URL('./', import.meta.url).pathname
const output = `${base}screenshots`
await fs.mkdir(output, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const page = await browser.newPage({
  viewport: { width: 1600, height: 1000 },
  deviceScaleFactor: 1
})
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
page.on('console', (msg) => {
  if (msg.type() === 'error' || /deprecated/i.test(msg.text()))
    errors.push(msg.text())
})
const url =
  'http://127.0.0.1:4187/docs/archive/mvp/design-v2/prototypes/req031-039/'
async function settle() {
  await page.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve))
      )
  )
  await page.waitForFunction(
    () =>
      !document.querySelector(
        '.ant-zoom-appear, .ant-zoom-enter, .ant-zoom-leave'
      )
  )
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => {}))
    )
  )
}
async function shot(name) {
  await settle()
  await page.screenshot({ path: `${output}/${name}.png`, fullPage: true })
}
async function select(label, title) {
  await page.getByRole('combobox', { name: label, exact: true }).click()
  await page
    .locator('.ant-select-dropdown:visible .ant-select-item-option')
    .filter({ has: page.locator(`[title="${title}"]`) })
    .count()
  await page
    .locator(
      `.ant-select-dropdown:visible .ant-select-item-option[title="${title}"]`
    )
    .click()
}
await page.goto(url)
await page.locator('.library-modal').waitFor({ state: 'visible' })
await settle()
assert.equal(await page.locator('.library-list .chord-card').count(), 192)
assert.equal(await page.locator('.chord-group').count(), 12)
assert.equal(
  await page
    .locator('.library-list')
    .getByText('其他和弦', { exact: true })
    .count(),
  0
)
const grid = await page
  .locator('.chord-grid')
  .first()
  .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length)
assert.equal(grid, 5)
const firstBefore = await page
  .locator('.library-tabs .ant-segmented-item')
  .last()
  .boundingBox()
await page.getByText('我的指法', { exact: true }).first().hover()
const firstAfter = await page
  .locator('.library-tabs .ant-segmented-item')
  .last()
  .boundingBox()
assert.equal(firstBefore.x, firstAfter.x)
assert.equal(firstBefore.width, firstAfter.width)
await shot('01-library-default-hover')
await page
  .locator('.chord-card')
  .filter({ has: page.locator('b').filter({ hasText: /^C7$/ }) })
  .click()
assert.match(
  await page.getByTestId('library-detail').innerText(),
  /C 大调 · 含调外音/
)
const fixedBefore = await page.getByTestId('library-detail').boundingBox()
await page.getByTestId('library-scroll').evaluate((el) => (el.scrollTop = 500))
const fixedAfter = await page.getByTestId('library-detail').boundingBox()
assert.equal(fixedBefore.y, fixedAfter.y)
await page.getByLabel('搜索和弦', { exact: true }).fill('F#m7')
assert.equal(await page.locator('.library-list .chord-card').count(), 1)
assert.match(
  await page.locator('.group-heading').first().innerText(),
  /♯IV 级根音 F#/
)
await page.getByLabel('搜索和弦', { exact: true }).fill('')
await select('浏览主音', 'A')
await select('浏览大小调', '小调')
assert.equal(await page.locator('.library-list .chord-card').count(), 192)
await page.getByLabel('搜索和弦', { exact: true }).fill('G#dim7')
await page.locator('.library-list .chord-card').click()
assert.match(await page.getByTestId('library-detail').innerText(), /和声小调内/)
assert.match(
  await page.locator('.group-heading').first().innerText(),
  /♯VII 级根音 G#/
)
await shot('02-minor-classification')
await page.getByRole('button', { name: '033 · 弹窗覆盖', exact: true }).click()
await page.locator('.custom-modal').waitFor({ state: 'visible' })
await page.locator('#custom-name').fill('C 暂存编辑')
await page.getByLabel('起始品位', { exact: true }).fill('abc')
await page.getByRole('button', { name: '5弦2品', exact: true }).click()
await page.evaluate(() => {
  window.__customNode = document.querySelector('#custom-name')
})
await shot('03-custom-before-overlay')
await page.getByRole('button', { name: '查看我的指法 >', exact: true }).click()
await page.locator('.library-modal').waitFor({ state: 'visible' })
assert.equal(await page.locator('.custom-modal').count(), 1)
assert.equal(
  await page.evaluate(
    () => window.__customNode === document.querySelector('#custom-name')
  ),
  true
)
await shot('04-library-over-custom')
await page.keyboard.press('Escape')
await page.locator('.library-modal').waitFor({ state: 'hidden' })
assert.equal(await page.locator('#custom-name').inputValue(), 'C 暂存编辑')
assert.equal(
  await page.getByLabel('起始品位', { exact: true }).inputValue(),
  'abc'
)
assert.equal(
  await page.evaluate(
    () => window.__customNode === document.querySelector('#custom-name')
  ),
  true
)
await page.getByRole('button', { name: '查看我的指法 >', exact: true }).click()
await page.locator('.library-list .chord-card').last().click()
assert.equal(await page.locator('#custom-name').inputValue(), 'C 暂存编辑')
await page.getByRole('button', { name: '选用此指法', exact: true }).click()
await page.locator('.confirm-modal').waitFor({ state: 'visible' })
await shot('05-replace-confirmation')
await page.keyboard.press('Escape')
await page.locator('.confirm-modal').waitFor({ state: 'hidden' })
assert.equal(await page.locator('.library-modal').isVisible(), true)
await page.getByRole('button', { name: '选用此指法', exact: true }).click()
await page.getByRole('button', { name: '确认替换', exact: true }).click()
await page.locator('.library-modal').waitFor({ state: 'hidden' })
assert.equal(await page.locator('#custom-name').inputValue(), 'Am')
await page.getByRole('button', { name: '撤销指法修改', exact: true }).click()
assert.equal(await page.locator('#custom-name').inputValue(), 'C 暂存编辑')
assert.equal(
  await page.getByLabel('起始品位', { exact: true }).inputValue(),
  'abc'
)
await page.getByRole('button', { name: '039 · 空拍侧栏', exact: true }).click()
await page.locator('.custom-modal').waitFor({ state: 'hidden' })
assert.equal(
  (await page.getByTestId('chord-summary').innerText()).trim(),
  '尚未配置和弦'
)
const empty = await page.getByTestId('chord-summary').evaluate((el) => ({
  height: el.getBoundingClientRect().height,
  background: getComputedStyle(el).backgroundColor
}))
assert.ok(empty.height >= 88)
assert.equal(empty.background, 'rgb(244, 246, 249)')
assert.equal(
  await page.getByRole('button', { name: /^应\s*用$/ }).isDisabled(),
  true
)
await shot('06-empty-beat-sidebar')
await page.locator('.recommendations .ant-btn').first().click()
assert.equal(await page.locator('#draft-name').inputValue(), 'C')
assert.equal(
  await page.locator('.score-svg').getByText('C', { exact: true }).count(),
  1
)
await page.getByRole('button', { name: /^应\s*用$/ }).click()
assert.equal(
  await page.locator('.score-svg').getByText('C', { exact: true }).count(),
  2
)
await page.setViewportSize({ width: 1400, height: 720 })
await page
  .getByRole('button', { name: '031 / 038 · 和弦库', exact: true })
  .click()
await page.locator('.library-modal').waitFor({ state: 'visible' })
const footer = await page
  .getByRole('button', { name: '选用此指法', exact: true })
  .boundingBox()
assert.ok(footer.y + footer.height <= 720, '库底部操作在720高窗口内可见')
await shot('07-library-1400x720')
await page.setViewportSize({ width: 390, height: 844 })
await page.getByRole('button', { name: '039 · 空拍侧栏', exact: true }).click()
await page.locator('.library-modal').waitFor({ state: 'hidden' })
assert.ok(
  await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
)
await shot('08-sidebar-small')
await fs.writeFile(
  `${output}/review-result.json`,
  JSON.stringify(
    {
      result: 'passed',
      catalogItems: 192,
      groups: 12,
      columns: 5,
      empty,
      errors,
      checks: [
        'actual AntD hover without geometry shift',
        'complete major/minor grouping',
        'search retains relative-root grouping',
        'harmonic-minor relation',
        'fixed detail while list scrolls',
        'custom DOM node preserved under overlay',
        'invalid input retained after Escape',
        'select previews before replacement confirmation',
        'confirmation Escape closes one layer',
        'replacement undo restores buffer',
        'empty beat background retained',
        'draft then apply',
        '1400×720 actions visible',
        '390px sidebar no overflow'
      ]
    },
    null,
    2
  )
)
assert.deepEqual(errors, [])
console.log('REQ031–039 原型浏览器复核通过。')
await browser.close()
