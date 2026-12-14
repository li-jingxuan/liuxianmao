// 只访问本机 Next。两页共享同一份模拟账号，身份变化须经应用自己的广播和 /me 恢复。
import assert from 'node:assert/strict'
import { join } from 'node:path'

const { chromium } = await import(
  process.env.LXM_PLAYWRIGHT_MODULE ?? 'playwright'
)
const origin = new URL(process.env.LXM_WEBSITE_URL ?? 'http://127.0.0.1:3000')
assert.ok(['localhost', '127.0.0.1'].includes(origin.hostname))
const browser = await chromium.launch({
  channel: process.env.LXM_BROWSER_CHANNEL ?? 'chrome'
})
try {
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    serviceWorkers: 'block'
  })
  context.setDefaultTimeout(10000)
  const errors = []
  context.on('weberror', (e) => errors.push(e.error().message))
  let user = null
  let queries = 0
  await context.route('**/*', (route) => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin !== origin.origin) return route.abort()
    if (!url.pathname.startsWith('/api/')) return route.continue()
    switch (url.pathname) {
      case '/api/auth/me':
        queries++
        return route.fulfill(
          user ? { json: user } : { status: 401, json: { error: '请先登录' } }
        )
      case '/api/auth/login':
        user = {
          id: 'demo',
          phone: '138****0000',
          email: null,
          username: null,
          hasPassword: true
        }
        return route.fulfill({ json: user })
      case '/api/auth/set-username':
        user = { ...user, username: request.postDataJSON().username }
        return route.fulfill({ json: user })
      case '/api/auth/logout':
        user = null
        return route.fulfill({ status: 204 })
      default:
        errors.push(url.pathname)
        return route.abort()
    }
  })
  const page = await context.newPage()
  const account = page.locator('[data-editor-header-extra]')
  const button = (name) => account.getByRole('button', { name, exact: true })
  const guest = button('登录 / 注册')
  const dialog = account.locator('dialog')
  const submit = dialog.locator('button[type=submit]')
  const capture = async (name) => {
    if (process.env.LXM_SCREENSHOTS)
      await page.screenshot({
        path: join(process.env.LXM_SCREENSHOTS, name + '.png')
      })
  }
  await page.goto(new URL('/editor', origin).href)
  await guest.waitFor()
  const exportButton = page.getByRole('button', { name: '导出', exact: true })
  const position = await exportButton.boundingBox()
  const score = page.locator('svg[aria-label="六线谱编辑器"]')
  const music = score.locator(
    '[data-layer="score-music"] [data-system-index="0"]'
  )
  // 示例曲的和弦指法图也有品位数字，选择 TAB 闷音可避开指法图的点击区域。
  await music.getByText('x', { exact: true }).first().click()
  await score.press('7')
  await page.locator('[data-file-status="pending"]').waitFor()
  const edited = await music.textContent()
  await page.getByRole('tab', { name: '歌曲', exact: true }).click()
  const title = page.getByRole('textbox', { name: '歌曲名称', exact: true })
  const original = await title.inputValue()
  await title.fill('未应用的标题')
  await capture('guest')
  await guest.click()
  await dialog.getByLabel('手机号或邮箱').waitFor()
  await page.keyboard.press('Escape')
  await dialog.waitFor({ state: 'hidden' })
  assert.ok(
    await guest.evaluate((el) => el === document.activeElement),
    '原生登录框取消后应还焦'
  )
  assert.equal(queries, 0)
  await guest.click()
  await dialog.getByRole('tab', { name: '密码登录' }).click()
  await dialog.getByLabel('手机号或邮箱').fill('13800000000')
  await dialog.getByLabel('密码', { exact: true }).fill('Example2026')
  await submit.click()
  await button('138****0000').press('ArrowDown')
  await button('修改用户名').click()
  const longName = '在海边弹吉他的橘子同学'
  await dialog.getByLabel('用户名', { exact: true }).fill(longName)
  await submit.click()
  const signed = button(longName)
  await signed.waitFor()
  assert.ok(
    await signed
      .locator('span')
      .evaluate((el) => el.scrollWidth > el.clientWidth)
  )
  assert.deepEqual(await exportButton.boundingBox(), position)
  await signed.click()
  await account.locator('strong').filter({ hasText: longName }).waitFor()
  await capture('signed')
  const undo = process.platform === 'darwin' ? 'Meta+z' : 'Control+z'
  await page.keyboard.press(undo)
  await page.keyboard.press('Escape')
  await button('退出登录').waitFor({ state: 'hidden' })

  // 已登录时直接打开编辑器应恢复同一账号。另一页退出不得让编辑页换谱，
  // 检查歌曲草稿后还原输入，再通过一次真实撤销检查原有历史仍可使用。
  const home = await context.newPage()
  await home.goto(new URL('/editor', origin).href)
  await home.getByRole('button', { name: longName }).waitFor()
  assert.equal(queries, 1)
  await home.goto(origin.href)
  await home.getByRole('button', { name: longName }).click()
  await home.getByRole('button', { name: '退出登录' }).click()
  await guest.waitFor()
  assert.equal(queries, 2)
  assert.equal(await title.inputValue(), '未应用的标题')
  await title.fill(original)
  assert.equal(await music.textContent(), edited)
  assert.deepEqual(await exportButton.boundingBox(), position)
  await score.press(undo)
  await page.locator('[data-file-status="example"]').waitFor()
  assert.notEqual(await music.textContent(), edited)
  assert.deepEqual(errors, [])
  console.log('BUG-105 顶栏、登录、改名、跨页退出和撤销通过')
} finally {
  await browser.close()
}
