import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
const { chromium } = await import(
  process.env.LXM_PLAYWRIGHT_MODULE ?? 'playwright'
)
const browser = await chromium.launch({ headless: true, channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
page.setDefaultTimeout(20000)
const output = new URL(
  '../../../output/playwright/req031-039-product/',
  import.meta.url
)
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
page.on('console', (message) => {
  if (['error', 'warning'].includes(message.type())) errors.push(message.text())
})
await page.route('**/favicon.ico', (route) => route.fulfill({ status: 204 }))
const url = process.env.REQ_NEXT_URL ?? 'http://127.0.0.1:3001/editor'
const button = (root, name) =>
  root.getByRole('button', {
    name: /^\p{Script=Han}{2}$/u.test(name)
      ? new RegExp(`^${[...name].join('\\s*')}$`)
      : name,
    exact: true
  })
const library = page.getByRole('dialog', { name: /^和弦库/ })
const custom = page.getByRole('dialog', { name: /^自定义指法/ })
const sidebar = page.getByRole('complementary', { name: '编辑器属性' })
try {
  await mkdir(output, { recursive: true })
  await page.goto(url, { waitUntil: 'networkidle', timeout: 90000 })
  const score = page.getByRole('application', { name: '六线谱编辑器' })
  await score.getByText('C', { exact: true }).first().click()
  const popover = page.locator('[id$=chord-edit-popover]')
  await button(popover, '和弦库').click()
  await library.waitFor()
  const list = library.getByTestId('chord-library-scroll')
  await list.getByRole('button').first().waitFor()
  assert.equal(await list.getByRole('button').count(), 192)
  assert.equal(await list.locator('section').count(), 3)
  assert.equal(await library.getByText('其他和弦', { exact: true }).count(), 1)
  await list
    .getByRole('button')
    .filter({ has: page.getByText('C7', { exact: true }) })
    .click()
  await library.getByText(/C 大调 · 含调外音/).waitFor()
  await page.waitForFunction(
    () =>
      !document.querySelector(
        '.ant-zoom-appear,.ant-zoom-enter,.ant-zoom-leave'
      )
  )
  await library
    .getByRole('radio', { name: '我的指法', exact: true })
    .locator('..')
    .hover()
  await page.screenshot({
    path: new URL('next-library-192.png', output).pathname,
    animations: 'disabled'
  })
  await button(library, '取消').click()
  await library.waitFor({ state: 'hidden' })
  await button(sidebar, '编辑指法').click()
  await custom.waitFor()
  const name = custom.getByRole('textbox', {
    name: '自定义和弦名称',
    exact: true
  })
  const start = custom.getByRole('textbox', {
    name: '观察窗口起始品位',
    exact: true
  })
  await name.fill('实际页面暂存')
  await start.fill('abc')
  await name.evaluate((node) => {
    window.__customNode = node
  })
  await custom.getByRole('button', { name: /查看我的指法/ }).click()
  await library.waitFor()
  assert.equal(await button(library, '选用此指法').isDisabled(), true)
  assert.equal(await custom.isVisible(), true)
  assert.equal(
    await custom
      .locator('input[aria-label="自定义和弦名称"]')
      .evaluate(
        (node) => node === window.__customNode && !!node.closest('[inert]')
      ),
    true
  )
  await page.waitForFunction(
    () =>
      !document.querySelector(
        '.ant-zoom-appear,.ant-zoom-enter,.ant-zoom-leave'
      )
  )
  await page.screenshot({
    path: new URL('next-library-over-custom.png', output).pathname,
    animations: 'disabled'
  })
  await page.setViewportSize({ width: 1400, height: 720 })
  const returnBox = await button(library, '返回自定义').boundingBox()
  assert.ok(returnBox.y + returnBox.height <= 720)
  await page.screenshot({
    path: new URL('next-overlay-1400x720.png', output).pathname,
    animations: 'disabled'
  })
  await page.setViewportSize({ width: 1440, height: 1000 })
  await page.keyboard.press('Escape')
  await library.waitFor({ state: 'hidden' })
  assert.equal(await name.inputValue(), '实际页面暂存')
  assert.equal(await start.inputValue(), 'abc')
  await button(custom, '撤销').click()
  assert.notEqual(await start.inputValue(), 'abc')
  await button(custom, '取消').click()
  const discard = page.getByRole('dialog', {
    name: '放弃本次修改？',
    exact: true
  })
  await button(discard, '放弃修改').click()
  await custom.waitFor({ state: 'hidden' })
  // 删除当前示例和弦来检查实际空拍；浏览器本次编辑不会写入服务端文件。
  await button(sidebar, '删除').click()
  await sidebar.getByText('尚未配置和弦', { exact: true }).waitFor()
  await button(popover, '关闭快捷编辑').click()
  const preview = sidebar.getByRole('region', { name: '和弦预览', exact: true })
  assert.equal((await preview.innerText()).trim(), '尚未配置和弦')
  assert.equal(await preview.locator('svg').count(), 0)
  const background = await preview.evaluate(
    (el) => getComputedStyle(el).backgroundColor
  )
  assert.notEqual(background, 'rgba(0, 0, 0, 0)')
  await page.screenshot({
    path: new URL('next-empty-beat.png', output).pathname,
    animations: 'disabled'
  })
  assert.deepEqual(errors, [])
  const result = {
    passed: true,
    url,
    checks: [
      '实际 Next 页面192项旧分组与调外属性',
      'AntD默认页签hover',
      '库覆盖且保留同一自定义DOM',
      '无效输入保留与撤销',
      '真实空拍背景框及准确文案',
      '无页面错误或AntD弃用警告'
    ],
    errors
  }
  await writeFile(
    new URL('next-result.json', output),
    JSON.stringify(result, null, 2)
  )
  console.log(JSON.stringify(result, null, 2))
} catch (error) {
  await page
    .screenshot({ path: new URL('next-failure.png', output).pathname })
    .catch(() => {})
  console.error(errors)
  throw error
} finally {
  await browser.close()
}
