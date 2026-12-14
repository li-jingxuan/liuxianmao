import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { isAbsolute } from 'node:path'
import { pathToFileURL } from 'node:url'

const runtime = process.env.LXM_PLAYWRIGHT_MODULE ?? 'playwright'
const { chromium } = await import(
  isAbsolute(runtime) ? pathToFileURL(runtime).href : runtime
)
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage({
    offline: true,
    viewport: { width: 1440, height: 900 }
  })
  page.setDefaultTimeout(10_000)
  await page.clock.install()
  await page.goto(new URL('./index.html', import.meta.url).href)
  const $ = (selector) => page.locator(selector)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  const rows = $('#files li')
  const row = (number) => rows.nth(number - 1)
  const names = () => rows.locator('.filename').allTextContents()
  const downloads = $('#files a[download]')
  const discard = $('dialog#discardDialog')
  async function submit(result) {
    await $('#send').click()
    await result.waitFor()
  }
  async function loadMixed() {
    await $('#scenario').selectOption('mixed')
    await $('#load').click()
    assert.equal(await rows.count(), 5)
  }

  // 异常应跟随图片移动。展开第 3 页原因时，第 2 页替换按钮仍可点击。
  await $('#review summary').click()
  await loadMixed()
  const [a, b, c, d, e] = await names()
  await row(4).locator('.grip').press('ArrowUp')
  assert.deepEqual(await names(), [a, b, d, c, e])
  await submit(row(3).locator('.issue'))
  assert.equal(await $('#files .issue').count(), 2)
  // 第 2 页自动聚焦后直接点下一页。必须一次就打开选择器，试点击无法发现失焦时的位移。
  const [chooser] = await Promise.all([
    page.waitForEvent('filechooser'),
    row(3).locator('.replace').click()
  ])
  await chooser.setFiles([])
  await row(3).locator('.issue').press('Enter')
  const reason = row(3).locator('.reason')
  await reason.waitFor()
  const third = await row(3).boundingBox()
  const box = await reason.boundingBox()
  assert.ok(box.y >= third.y && box.y + box.height <= third.y + third.height)
  await row(2).locator('.replace').click({ trial: true })
  assert.ok(await reason.isVisible(), '检查替换按钮时原因应保持展开')

  // 返回调整后恢复排序和移除。Esc 保留批次，确认才清空。
  await $('#adjust').click()
  await row(3).locator('.grip').press('ArrowDown')
  assert.deepEqual(await names(), [a, b, c, d, e])
  await row(5).getByRole('button', { name: /移除/ }).click()
  assert.deepEqual(await names(), [a, b, c, d])
  await $('#discard').click()
  await discard.waitFor()
  await page.keyboard.press('Escape')
  await discard.waitFor({ state: 'hidden' })
  assert.deepEqual(await names(), [a, b, c, d])
  await $('#discard').click()
  await $('#confirmDiscard').click()
  await discard.waitFor({ state: 'hidden' })
  assert.equal(await rows.count(), 0)

  // 替换后选项会缩减，第 2、4 页依次成为首个异常页。
  await loadMixed()
  await submit(row(4).locator('.issue'))
  const replaced = '已替换，待重试'
  const ready = '已识别，待合谱'
  for (const number of [2, 4]) {
    await $('#reviewPage').selectOption({ index: 0 })
    await $('#demoReplace').click()
    await row(number).getByText(replaced, { exact: true }).waitFor()
  }
  assert.deepEqual(await rows.locator('.state').allTextContents(), [
    ready,
    replaced,
    ready,
    replaced,
    ready
  ])
  await submit(downloads.first())
  assert.equal(await downloads.count(), 5)

  // 用真实图片撑长列表，跳过提示应始终留在左侧提交区。
  await page.reload()
  if (!(await $('#scenario').isVisible())) await $('#review summary').click()
  await $('#scenario').selectOption('expired')
  const buffer = await readFile(new URL('./tab.png', import.meta.url))
  const files = Array.from({ length: 6 }, (_, i) => ({
    name: `${i + 1}-${'连续六线谱练习曲'.repeat(8)}.png`,
    mimeType: 'image/png',
    buffer
  }))
  await $('#input').setInputFiles(files)
  assert.equal(await rows.count(), 5)
  const skipped = $('.compose #skipped')
  await skipped.waitFor()
  const hint = await skipped.boundingBox()
  assert.ok(hint.x >= 0 && hint.x + hint.width <= 720)
  assert.ok(hint.y >= 0 && hint.y + hint.height <= 900)
  await skipped.locator('summary').click()
  assert.ok((await skipped.locator('li').textContent()).includes(files[5].name))
  assert.ok(
    (await skipped.boundingBox()).y + (await skipped.boundingBox()).height <=
      (await $('#send').boundingBox()).y
  )

  // 过期后重提，核对原图和手动调整过的顺序。
  await row(2).locator('.grip').press('ArrowUp')
  const order = [1, 0, 2, 3, 4].map((i) => files[i].name)
  const images = () =>
    rows.locator('img').evaluateAll((list) => list.map((img) => img.src))
  const originals = await images()
  assert.equal(new Set(originals).size, 5)
  assert.deepEqual(await names(), order)
  const retry = page.getByRole('button', { name: '重新提交图片', exact: true })
  await submit(retry)
  await retry.click()
  await downloads.first().waitFor()
  assert.equal(await downloads.count(), 5)
  assert.deepEqual(await names(), order)
  assert.deepEqual(await images(), originals)
  assert.ok(await $('#send.secondary').isVisible())
  const zip = $('.resultActions a')
  const open = $('.resultActions button')
  assert.equal((await zip.boundingBox()).y, (await open.boundingBox()).y)
  const saveState = $('#saveState')
  const guard = $('#exportGuard')
  const sample = await readFile(new URL('./sample.lxm', import.meta.url))
  // 下载触发与用户确认是两步。保存文件的内容必须与预览使用的样件一致。
  async function saveCopy(button) {
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      button.click()
    ])
    assert.deepEqual(await readFile(await download.path()), sample)
  }
  async function openResult() {
    await open.click()
    await $('#confirmOpen').click()
  }
  await open.click()
  await page.keyboard.press('Escape')
  assert.ok(await open.evaluate((node) => node === document.activeElement))
  assert.ok(await saveState.isHidden())
  await openResult()
  assert.equal(await saveState.textContent(), '待导出')
  await saveCopy(downloads.first())
  assert.equal(await saveState.textContent(), '待导出')
  await openResult()
  await guard.waitFor()
  assert.match(await $('#guardHeading').textContent(), /换谱/)
  await $('#stay').click()
  assert.ok(await open.evaluate((node) => node === document.activeElement))
  await openResult()
  await saveCopy($('#downloadScore'))
  assert.equal(await saveState.textContent(), '待导出')
  await $('#confirmSaved').click()
  assert.equal(await saveState.textContent(), '待导出', '新谱要单独确认导出')

  // 清空识谱批次不能丢掉已打开的谱。浏览器刷新应弹出系统确认，取消可继续操作。
  await $('#send').click()
  assert.equal(await rows.count(), 0)
  await $('#scenario').selectOption('error')
  await $('#load').click()
  await submit($('#feed [data-state="failed"]'))
  assert.equal(await downloads.count(), 0)
  await $('#discard').click()
  await $('#confirmDiscard').click()
  assert.equal(await saveState.textContent(), '待导出')
  await $('#leaveEditor').click()
  await guard.waitFor()
  await page.keyboard.press('Escape')
  assert.equal(await saveState.textContent(), '待导出')
  const dialog = page.waitForEvent('dialog')
  const reload = page.reload().catch(() => null)
  const warning = await dialog
  assert.equal(warning.type(), 'beforeunload')
  await warning.dismiss()
  await reload
  await saveCopy($('#exportScore'))
  await $('#stay').click()
  assert.equal(await saveState.textContent(), '待导出')
  await saveCopy($('#exportScore'))
  await $('#confirmSaved').click()
  assert.equal(await saveState.textContent(), '已导出')
  await $('#leaveEditor').click()
  assert.ok(await saveState.isHidden())
  assert.ok(await guard.isHidden())

  // 不合格的换图只能在重提后被发现。模拟取消后立即重新提交，旧计时器不能影响新批次。
  await $('#scenario').selectOption('other')
  await $('#load').click()
  await $('#send').click()
  await $('#send').click()
  assert.equal(await rows.count(), 1)
  await submit($('.issue'))
  await $('#replacementResult').selectOption('invalid')
  await $('#demoReplace').click()
  assert.equal(await $('.state').textContent(), replaced)
  await submit($('.issue'))
  assert.equal(await downloads.count(), 0)
  await $('#replacementResult').selectOption('valid')
  await $('#demoReplace').click()
  await submit(downloads.first())
  await openResult()
  await $('#leaveEditor').click()
  await $('#skipExport').click()
  assert.ok(await saveState.isHidden())
  await $('#scenario').selectOption('error')
  await $('#load').click()
  await submit($('#feed [data-state="failed"]'))
  await submit(downloads.first())
  assert.equal(await downloads.count(), 1)
  await open.click()
  await page.clock.fastForward('31:00')
  assert.equal(await downloads.count(), 0)
  assert.ok(await retry.isVisible())
  await $('#confirmOpen').click()
  assert.equal(await saveState.textContent(), '待导出')
  assert.deepEqual(errors, [])
  console.log(
    '图片识谱排序、行内原因、调整与放弃、整批重提、超限、过期、换谱和导出保护通过。'
  )
} finally {
  await browser.close()
}
