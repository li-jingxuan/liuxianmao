// 在已启动的本地官网上运行，LXM_WEBSITE_URL 指定回环地址。所有认证响应在
// Playwright 内生成，未匹配的接口直接拒绝，不能回退到本机代理或真实投递。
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
const context = await browser.newContext({
  serviceWorkers: 'block',
  viewport: { width: 1440, height: 900 }
})
const page = await context.newPage()
page.setDefaultTimeout(10000)
const errors = []
page.on('pageerror', (error) => errors.push(error.message))
context.on('console', (message) => {
  if (
    message.type() === 'error' &&
    !message.text().startsWith('Failed to load resource')
  )
    errors.push(message.text())
})
// 单独统计每个标签页发起的身份查询，保留原有写请求序列断言。按发起次数
// 计数，即使开发环境严格模式清理 effect 时取消了第一次请求，也不能漏算。
const trackMe = (tab) => {
  let count = 0
  tab.on('request', (request) => {
    if (
      request.method() === 'GET' &&
      new URL(request.url()).pathname === '/api/auth/me'
    )
      count++
  })
  return () => count
}
const meCount = trackMe(page)
// 从文档初始化开始观察导航入口，避免漏掉短暂闪现的重试按钮。弹窗也挂在
// header 下，限频时提交按钮会正常显示「秒后重试」，不能把它算成账号入口。
await context.addInitScript(() => {
  const observer = new MutationObserver(() => {
    const entry = document.querySelector('header button[aria-disabled]')
    if (
      entry &&
      !entry.hasAttribute('aria-expanded') &&
      /重试/.test(entry.textContent + (entry.getAttribute('aria-label') ?? ''))
    ) {
      observer.disconnect()
      console.error('账号入口出现重试按钮')
    }
  })
  observer.observe(document, {
    childList: true,
    subtree: true,
    characterData: true,
    attributeFilter: ['aria-label']
  })
})
const requests = []
let user = null
let failure
let pause
const phone = {
  id: 'phone',
  phone: '138****0000',
  email: null,
  username: null,
  hasPassword: false
}
const email = {
  id: 'email',
  phone: null,
  email: 'm***@example.com',
  username: null,
  hasPassword: false
}
const fault = (status, error, resendAfter = 0) => {
  failure = { status, json: { error, resendAfter } }
}
let challenge = 0
let lifetime = 300000
let cooldown = 60
let meFailure
await context.route('**/*', async (route) => {
  const request = route.request()
  const url = new URL(request.url())
  if (url.origin !== origin.origin) {
    errors.push('外部请求')
    return route.abort()
  }
  if (!url.pathname.startsWith('/api/')) return route.continue()
  const endpoint = url.pathname.replace(/^\/api\/auth\//, '')
  if (endpoint === 'me') {
    // 只中断身份查询，保留页面资源和其他模拟接口，确保断网场景仍可操作弹窗。
    if (meFailure === 'offline') return route.abort('internetdisconnected')
    if (meFailure)
      return route.fulfill({ status: meFailure, json: { error: '查询失败' } })
    return route.fulfill(
      user ? { json: user } : { status: 401, json: { error: '请先登录' } }
    )
  }
  const body = request.postDataJSON()
  requests.push([endpoint, body])
  if (pause) await pause
  if (failure) {
    const response = failure
    failure = undefined
    return route.fulfill(response)
  }
  switch (endpoint) {
    case 'send-code':
      return route.fulfill({
        status: 201,
        json: {
          requestId: `${body.kind}-${++challenge}`,
          expiresAt: Date.now() + lifetime,
          resendAfter: cooldown
        }
      })
    case 'login':
      user = body.requestId?.startsWith('email-')
        ? email
        : { ...phone, hasPassword: body.method === 'password' }
      break
    case 'set-username':
      user = { ...user, username: body.username }
      break
    case 'set-password':
    case 'change-password':
      user = { ...user, hasPassword: true }
      return route.fulfill({ json: { hasPassword: true } })
    case 'logout':
      user = null
      return route.fulfill({ status: 204 })
    default:
      errors.push(endpoint)
      return route.abort()
  }
  return route.fulfill({ json: user })
})

const header = page.getByRole('banner')
const dialog = page.getByRole('dialog')
const entry = header.locator('button[aria-disabled]')
const guest = header.getByRole('button', { name: '登录 / 注册', exact: true })
const button = (name) => header.getByRole('button', { name, exact: true })
const field = (label) => dialog.getByLabel(label, { exact: true })
const submit = dialog.locator('button[type=submit]')
const alert = (text) =>
  header.getByRole('alert').filter({ hasText: text }).waitFor()
const press = (key) => page.keyboard.press(key)
const menu = async (name) => {
  await entry.click()
  await button(name).click()
}
const shot = async (name) => {
  assert.ok(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth
    )
  )
  if (await dialog.isVisible())
    assert.ok(
      await dialog.evaluate(
        (el) =>
          el.offsetWidth === 440 &&
          el.scrollHeight === el.clientHeight &&
          el.scrollWidth === el.clientWidth
      )
    )
  if (process.env.LXM_SCREENSHOTS)
    await page.screenshot({
      path: join(process.env.LXM_SCREENSHOTS, name + '.png')
    })
  console.log(name)
}
const focused = (locator) =>
  locator.evaluate((el) => document.activeElement === el)
const target = field('手机号或邮箱')
const code = field('验证码')
const name = field('用户名')
const mobile = '13800000000'
const mail = 'Music@example.com'
const original = 'Guitar2026'
const changed = 'Valley2026'
// 以弹窗可交互作为访客页面已接管的信号，避免在首屏 HTML 到达时过早断言。
// 点击入口本身也不能变相重试 /me。
const checkGuest = async (expected, scenario) => {
  await guest.click()
  await target.waitFor()
  await press('Escape')
  await dialog.waitFor({ state: 'hidden' })
  assert.equal(meCount(), expected, scenario)
}
const reloadAccount = async (display) => {
  const before = meCount()
  await page.reload()
  await button(display).waitFor()
  assert.equal(meCount() - before, 1, '登录后刷新应且仅应查询一次 /me')
}
const loginByPassword = async () => {
  await guest.click()
  await dialog.getByRole('tab', { name: '密码登录' }).click()
  await target.fill(mobile)
  await field('密码').fill(changed)
  await submit.click()
  await button(phone.phone).waitFor()
}
try {
  await page.goto(origin.href, { timeout: 60000 })
  await checkGuest(0, '首次访问首页')
  await page.goto(origin.origin + '/download', { timeout: 60000 })
  await checkGuest(0, '首次访问下载页')
  await page.goto(origin.href)
  await guest.waitFor()
  await page.getByRole('link', { name: '下载桌面编辑器' }).waitFor()
  await shot('01-home')
  await guest.click()
  assert.ok(await focused(target))
  await shot('02-login')
  await target.fill('指尖小调')
  await button('获取验证码').click()
  await alert(/有效/)
  assert.equal(requests.length, 0)
  await target.fill(mobile)
  // 显式挂起投递并重复点击，验证没有产生第二个请求。
  const gate = Promise.withResolvers()
  pause = gate.promise
  await button('获取验证码').click()
  await button('发送中…').waitFor()
  assert.ok(await submit.isDisabled())
  await press('Enter')
  gate.resolve()
  pause = undefined
  await dialog.getByText(/已发送至/).waitFor()
  assert.deepEqual(requests, [
    ['send-code', { kind: 'phone', target: '+86' + mobile }]
  ])
  await shot('03-sent')
  await code.fill('123')
  await target.fill(mail)
  assert.equal(await code.inputValue(), '')
  await button('获取验证码').waitFor()
  await target.fill('86' + mobile)
  await dialog.getByText(/秒后重发/).waitFor()
  await press('Escape')
  await guest.waitFor()
  assert.ok(await focused(guest))
  await guest.click()
  await target.fill(mobile)
  await dialog.getByText(/秒后重发/).waitFor()
  await code.fill('012345')
  fault(502, '验证码核验暂不可用')
  await press('Enter')
  await alert(/原验证码/)
  assert.equal(await code.inputValue(), '012345')
  await press('Enter')
  await button(phone.phone).waitFor()
  assert.deepEqual(requests.at(-1), [
    'login',
    { method: 'code', requestId: 'phone-1', code: '012345' }
  ])
  assert.ok(await focused(entry))
  await press('ArrowDown')
  await header
    .locator('button:focus')
    .filter({ hasText: '修改用户名' })
    .waitFor()
  await shot('04-menu')
  await press('Enter')
  await name.waitFor()
  assert.ok(await focused(name))
  await name.fill('  ')
  await press('Enter')
  await alert(/空白/)
  await name.fill('🎸'.repeat(21))
  await press('Enter')
  await alert(/20/)
  await name.fill(' 指尖小调 ')
  fault(503, '请稍后再试')
  await submit.click()
  await alert(/稍后/)
  assert.equal(await name.inputValue(), ' 指尖小调 ')
  await submit.click()
  await button('指尖小调').waitFor()
  await shot('05-saved')
  await entry.click()
  await header.getByText(phone.phone, { exact: true }).waitFor()
  await shot('06-menu')
  await button('修改用户名').click()
  assert.equal(await name.inputValue(), '指尖小调')
  await shot('07-edit')
  await name.fill('草稿')
  await button('取消').click()
  await button('指尖小调').waitFor()
  await menu('设置密码')
  const beforeSet = requests.length
  const newPassword = field('新密码')
  const confirm = field('确认新密码')
  // 失焦即在对应字段下报错，不能等提交或向服务器发送草稿。按码点计数，粘贴不截断。
  const lengthError = dialog.getByText(/请输入 8 至 32 个字符/)
  for (const size of [7, 33]) {
    await newPassword.fill('🎵'.repeat(size))
    await confirm.focus()
    await lengthError.waitFor()
    assert.equal(await newPassword.inputValue(), '🎵'.repeat(size))
    assert.equal(await newPassword.getAttribute('aria-invalid'), 'true')
  }
  await newPassword.fill('🎵'.repeat(32))
  await confirm.focus()
  await lengthError.waitFor({ state: 'hidden' })
  await field('新密码').fill(original)
  await field('确认新密码').fill('123')
  await confirm.blur()
  await dialog.getByText(/不一致/).waitFor()
  await submit.click()
  await page.waitForFunction(() => document.activeElement?.name === 'confirm')
  assert.equal(requests.length, beforeSet)
  await field('确认新密码').fill(original)
  await confirm.blur()
  await dialog.getByText(/不一致/).waitFor({ state: 'hidden' })
  await shot('08-set')
  await submit.click()
  await dialog.waitFor({ state: 'hidden' })
  assert.deepEqual(requests.at(-1), ['set-password', { password: original }])
  await reloadAccount('指尖小调')
  await page.setViewportSize({ width: 1440, height: 768 })
  await menu('修改密码')
  await field('当前密码').fill(original)
  await field('新密码').fill(original)
  await confirm.focus()
  await dialog.getByText(/相同/).waitFor()
  await field('新密码').fill(changed)
  await field('确认新密码').fill(changed)
  fault(400, '当前密码不正确')
  await submit.click()
  await alert(/当前密码不正确/)
  assert.ok(await focused(field('当前密码')))
  await shot('09-change')
  await submit.click()
  await dialog.waitFor({ state: 'hidden' })
  assert.deepEqual(requests.at(-1), [
    'change-password',
    { currentPassword: original, newPassword: changed }
  ])
  await menu('修改用户名')
  const long = '山谷里的猫'.repeat(4)
  await name.fill(long)
  await submit.click()
  await button(long).click()
  assert.ok(
    await entry
      .locator('span')
      .evaluate(
        (el) =>
          el.scrollWidth > el.clientWidth &&
          getComputedStyle(el).textOverflow === 'ellipsis'
      )
  )
  await shot('10-long')
  await press('Escape')
  fault(503, '服务不可用')
  await menu('退出登录')
  await alert(/退出失败/)
  const beforeLogout = meCount()
  await menu('退出登录')
  await guest.waitFor()
  // 保留原来的站内跳转，再分别整页加载，避免共享导航未重新挂载导致误判。
  await page.reload()
  await checkGuest(beforeLogout, '确认退出后刷新首页')
  await header.getByRole('link', { name: '下载桌面版' }).click()
  await page.waitForURL(origin.origin + '/download', { timeout: 60000 })
  await page.reload()
  await checkGuest(beforeLogout, '确认退出后刷新下载页')
  await page.setViewportSize({ width: 1680, height: 1050 })
  assert.equal(await page.locator('a[download]').count(), 2)
  await guest.click()
  await target.fill(mail)
  await button('获取验证码').click()
  await dialog.getByText(/m\*\*\*@example.com/).waitFor()
  await code.fill('000012')
  await shot('11-email')
  await submit.click()
  await button(email.email).waitFor()
  assert.deepEqual(requests.at(-1), [
    'login',
    { method: 'code', requestId: 'email-2', code: '000012' }
  ])
  await menu('设置密码')
  await field('新密码').fill(original)
  await field('确认新密码').fill(original)
  fault(409, '已设置密码')
  await submit.click()
  await alert(/已设置密码/)
  await menu('修改密码')
  await press('Escape')
  await menu('修改用户名')
  assert.equal(await name.inputValue(), '')
  await name.fill('草稿')
  fault(401, '请先登录')
  await submit.click()
  await alert(/登录已过期/)
  await guest.click()
  const codeTab = dialog.getByRole('tab', { name: '验证码登录' })
  await codeTab.focus()
  await press('ArrowRight')
  await target.fill(mobile)
  await field('密码').fill(original)
  fault(401, '账号或密码错误')
  await submit.click()
  await alert(/账号或密码错误/)
  await shot('12-password')
  await field('密码').fill(changed)
  fault(429, '操作过于频繁', 1)
  await submit.click()
  await alert(/过于频繁/)
  assert.ok(await submit.isDisabled())
  await button('登录').click()
  await button(phone.phone).waitFor()
  await menu('退出登录')
  await guest.click()
  await target.fill(mobile)
  // 重发限频保留旧请求，投递失败则必须废弃；缩短测试期限，不改页面时钟。
  cooldown = 0
  await button('获取验证码').click()
  await button('重新获取').waitFor()
  fault(429, '限频', 1)
  await button('重新获取').click()
  await alert(/过于频繁/)
  await dialog.getByText(/已发送至/).waitFor()
  fault(502, '发送失败')
  await button('重新获取').click()
  await alert(/之前的验证码已失效/)
  await code.fill('012345')
  await press('Enter')
  await alert(/请先获取/)
  lifetime = 300
  await button('重新获取').click()
  await alert(/验证码已过期/)
  lifetime = 300000
  await button('重新获取').click()
  await dialog.getByText(/已发送至/).waitFor()
  for (let i = 1; i <= 5; i++) {
    fault(400, '验证码错误或已失效')
    await code.fill('999999')
    await submit.click()
    await alert(i === 5 ? /重新获取/ : /检查后重试/)
  }
  assert.equal(await code.inputValue(), '')
  await press('Escape')
  // 通过正常登录流程建立登录提示，不直接构造浏览器存储。三种故障共用同一
  // 会话，期间不重新登录，确保每次恢复都依赖刷新时自动读取当前身份。
  await loginByPassword()
  for (const failure of [403, 503, 'offline']) {
    const before = meCount()
    meFailure = failure
    await page.reload()
    await checkGuest(before + 1, `/me ${failure} 后应能直接打开登录弹窗`)
    meFailure = undefined
    await reloadAccount(phone.phone)
  }

  // 仅让模拟服务端会话失效，客户端必须通过本次 /me 的 401 得知退出。
  // 下一次刷新应直接进入访客状态，不能再次请求 /me。
  user = null
  const beforeExpired = meCount()
  await page.reload()
  await checkGuest(beforeExpired + 1, '会话过期返回 401')
  await page.reload()
  await checkGuest(beforeExpired + 1, '401 后刷新不再查询 /me')

  // 提交中关闭弹窗不能撤销已发出的请求。导航应暂时锁定，返回后同步更新，
  // 另一标签页必须重读自己的 /me，且切换身份时丢弃正在编辑的草稿。
  const peer = await context.newPage()
  const peerMeCount = trackMe(peer)
  await peer.goto(origin.href)
  const peerHeader = peer.getByRole('banner')
  await peerHeader.getByRole('button', { name: '登录 / 注册' }).waitFor()
  assert.equal(peerMeCount(), 0, '401 后新标签页也应直接显示访客入口')
  await loginByPassword()
  const peerAccount = peerHeader.getByRole('button', { name: phone.phone })
  await peerAccount.waitFor()
  assert.equal(peerMeCount(), 1, '另一标签页收到登录通知后应查询当前身份')
  // 保留已登录状态下独立加载首页的覆盖，再从该页打开编辑弹窗。
  await peer.reload()
  await peerAccount.click()
  assert.equal(peerMeCount(), 2, '另一标签页刷新应只查询一次 /me')
  await peerHeader.getByRole('button', { name: '修改用户名' }).click()
  await peer.getByLabel('用户名', { exact: true }).fill('另一页未保存')
  await menu('修改用户名')
  await name.fill('新用户名')
  const pending = Promise.withResolvers()
  pause = pending.promise
  await submit.click()
  await button('正在保存…').waitFor()
  await press('Escape')
  await button('处理中…').waitFor()
  assert.ok(await entry.isDisabled())
  pending.resolve()
  pause = undefined
  await button('新用户名').waitFor()
  await peerHeader.getByRole('button', { name: '新用户名' }).waitFor()
  assert.equal(peerMeCount(), 3, '另一标签页应重新查询更新后的资料')
  assert.equal(await peer.getByRole('dialog').count(), 0)
  await menu('退出登录')
  await peerHeader.getByRole('button', { name: '登录 / 注册' }).waitFor()
  await peer.close()
  console.log('会话恢复、过期、提交中关窗及跨标签页登录、资料同步和退出通过')
  assert.deepEqual(errors, [])
  console.log('官网认证浏览器用例通过，拦截写请求', requests.length)
} finally {
  await browser.close()
}
