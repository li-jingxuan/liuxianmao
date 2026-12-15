// Node 24.7+、OpenSSL、Chrome，沿用官网浏览器用例的 Playwright 模块路径。
// LXM_PLAYWRIGHT_MODULE=/.../playwright/index.mjs node apps/website/tests/auth-integration.browser.mjs
// 默认验证官网 HTTPS。--dev-proxy 验证 Next 开发代理，--dev-cors 验证本地跨端口直连。
// 任一模式加 --recognition 改跑 /editor 登录、识谱、计量和取件联调。
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { rmSync } from 'node:fs'
import { cp, mkdir, mkdtemp, readFile, symlink } from 'node:fs/promises'
import { createServer } from 'node:http'
import { createServer as createHttpsServer } from 'node:https'
import { tmpdir } from 'node:os'
import { isAbsolute, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createAuth } from '../../server/src/auth/service.ts'
import { openDatabase } from '../../server/src/db/connection.ts'
import { runMigrations } from '../../server/src/db/migrate.ts'
import { createApp } from '../../server/src/server.ts'
import {
  createRecognitionFixture,
  recognitionPath
} from './recognition-integration.mjs'

const runtime = process.env.LXM_PLAYWRIGHT_MODULE ?? 'playwright'
const { chromium } = await import(
  isAbsolute(runtime) ? pathToFileURL(runtime).href : runtime
)
const cors = process.argv.includes('--dev-cors')
const recognition = process.argv.includes('--recognition')
const development = cors || process.argv.includes('--dev-proxy')
const loopback = '127.0.0.1'
const host = cors ? 'localhost' : development ? loopback : 'www.liuxianmao.com'
let origin = `https://${host}`
let apiOrigin = origin
const preflights = new Set()
const phone = '13800000000'
const email = 'music@example.com'
const phoneMask = '138****0000'
const emailMask = 'm***@example.com'
const phoneName = '指尖小调'
const emailName = '弦上清风'
const initial = 'Guitar2026'
const changed = 'NewGuitar2026'

// 认证只将外部投递用内存代替。短信保留前导零并校验发送时的请求编号，邮件直接
// 使用服务生成的随机码。请求消费、账号、密码和会话均经真实路由和数据库。
const inbox = new Map()
let smsId
const channels = {
  sms: {
    async send(target, id) {
      assert.equal(target, '+86' + phone)
      smsId = id
      inbox.set(phone, '012345')
    },
    async check(target, id, code) {
      return (
        target === '+86' + phone && id === smsId && code === inbox.get(phone)
      )
    }
  },
  mail: {
    key: 'x'.repeat(32),
    async send(target, code) {
      assert.equal(target, email)
      inbox.set(email, code)
    }
  }
}

// Next 开发模式会写入 .next、next-env.d.ts 和 tsconfig。只复制站点源码和
// 配置，不复制 .env、已有产物和缓存，也不占用开发服务的目录或固定端口。
async function prepareWebsite(dir) {
  const source = fileURLToPath(new URL('../', import.meta.url))
  const site = join(dir, 'apps', 'website')
  await mkdir(site, { recursive: true })
  for (const name of [
    'app',
    'assets',
    'components',
    'data',
    'lib',
    'stores',
    'package.json',
    'next.config.ts',
    'postcss.config.mjs',
    'proxy.ts',
    'tailwind.config.ts',
    'tsconfig.json'
  ]) {
    await cp(join(source, name), join(site, name), { recursive: true })
  }
  for (const name of ['node_modules', 'public']) {
    await symlink(join(source, name), join(site, name), 'dir')
  }
  // 首页的「新建六线谱」按相对路径导入核心包的示例文件，保持工作区层级。
  await symlink(join(source, '../../packages'), join(dir, 'packages'), 'dir')
  process.chdir(site)
  process.env.NODE_ENV = 'development'
  process.env.NEXT_TELEMETRY_DISABLED = '1'
  process.env.LXM_WEBSITE_IDEAL_PREVIEW = '0'
  // Next 开发工具会尝试从 npm 查询版本。离线验收不允许它或站点代码访问外网。
  const localFetch = globalThis.fetch
  globalThis.fetch = (input, init) => {
    const url = new URL(input.url ?? input)
    if (url.hostname !== '127.0.0.1')
      return Promise.reject(new Error('仅允许回环请求'))
    return localFetch(input, init)
  }
  return (await import('next')).default
}

// 让内核直接分配并持有端口，避免先探测空闲端口再启动时被其他进程抢占。
async function listen(stack, server) {
  server.listen(0, loopback)
  await once(server, 'listening')
  stack.use(server)
  return server.address().port
}

async function startNext(stack, next, httpServer, port) {
  const site = next({
    dev: true,
    webpack: true,
    dir: process.cwd(),
    hostname: host,
    port,
    httpServer
  })
  stack.defer(() => site.close())
  await site.prepare()
  return site.getRequestHandler()
}

async function startDev(stack, dir, koa) {
  // 先绑定 Koa，再加载 Next 和临时站点配置，覆盖调用方环境中的开发端口。
  // 检查实际副本导出的规则，防止配置遗漏或回退到本机已有的 3100 服务。
  const service = createServer(koa)
  service.on('request', (req, res) => {
    if (req.method === 'OPTIONS')
      res.once('finish', () => {
        if (res.statusCode !== 204) return
        if (
          req.url === '/api/auth/send-code' ||
          req.headers['access-control-request-headers']
            ?.toLowerCase()
            .includes('x-recognition-fingerprint')
        )
          preflights.add(req.url)
      })
  })
  const backend = await listen(stack, service)
  process.env.LXM_DEV_SERVER_PORT = String(backend)
  // 两种方式都由本次临时服务处理。直连时与页面使用相同主机名、不同端口，
  // 由浏览器实际发起 OPTIONS，登录和刷新还需携带同站 Cookie。
  const direct = `http://${host}:${backend}`
  process.env.NEXT_PUBLIC_API_BASE_URL = cors ? direct : ''
  const next = await prepareWebsite(dir)
  const config = pathToFileURL(join(process.cwd(), 'next.config.ts'))
  const { default: settings } = await import(config.href)
  const rules = await settings.rewrites()
  const sources = ['/api/auth/:path*']
  if (recognition) sources.push(recognitionPath, `${recognitionPath}/quota`)
  for (const source of sources) {
    assert.equal(
      rules.find((rule) => rule.source === source)?.destination,
      `http://${loopback}:${backend}${source}`,
      `Next ${source} 代理必须指向本次测试的 Koa 监听端口`
    )
  }

  // 站点入口全部交给 Next，不在测试代码里分派认证路径。
  // Playwright 的 page.route 会直接应答 OPTIONS，掩盖实际的跨域预检。
  // 直连模式改用浏览器内容安全策略限制资源，只允许当前站点、热更新与模拟服务。
  const server = createServer()
  const port = await listen(stack, server)
  if (cors) {
    const allowed = [`${direct}/api/auth/`]
    if (recognition)
      allowed.push(
        `${direct}${recognitionPath}`,
        `${direct}${recognitionPath}/`
      )
    server.on('request', (_req, res) => {
      res.setHeader(
        'Content-Security-Policy',
        `default-src 'self' 'unsafe-inline' 'unsafe-eval' data: blob:; connect-src 'self' ws://${host}:${port} ${allowed.join(' ')}`
      )
    })
  }
  origin = `http://${host}:${port}`
  apiOrigin = cors ? direct : origin
  server.on('request', await startNext(stack, next, server, port))
}

async function startHttps(stack, dir, koa) {
  process.env.NEXT_PUBLIC_API_BASE_URL = ''
  const next = await prepareWebsite(dir)
  // 浏览器使用官网同源 URL，但所有连接都交给本地代理。仅接受指定域名的
  // CONNECT，直接把套接字交给进程内 TLS 服务，不解析域名、不向目标建连。
  // 这样浏览器原生发送 Origin 并处理 Secure Cookie，Koa 直接读取 TLS 状态。
  const key = join(dir, 'test.key')
  const cert = join(dir, 'test.pem')
  execFileSync(
    'openssl',
    [
      'req',
      '-x509',
      '-newkey',
      'rsa:2048',
      '-nodes',
      '-days',
      '1',
      '-subj',
      `/CN=${host}`,
      '-keyout',
      key,
      '-out',
      cert
    ],
    { stdio: 'ignore' }
  )
  const tls = createHttpsServer({
    key: await readFile(key),
    cert: await readFile(cert)
  })
  const proxy = createServer((req, res) => res.writeHead(403).end())
  proxy.on('connect', (req, socket, head) => {
    if (req.url !== `${host}:443`) return socket.destroy()
    socket.write('HTTP/1.1 200 Connection Established\r\n\r\n')
    if (head.length) socket.unshift(head)
    tls.emit('connection', socket)
  })
  const port = await listen(stack, proxy)
  const website = await startNext(stack, next, tls, port)
  tls.on('request', (req, res) => {
    if (req.headers.host !== host) return res.writeHead(403).end()
    if (req.url.startsWith('/api/auth/')) return koa(req, res)
    if (
      recognition &&
      (req.url === recognitionPath || req.url.startsWith(`${recognitionPath}/`))
    )
      return koa(req, res)
    if (req.url.startsWith('/api/')) return res.writeHead(404).end()
    return website(req, res)
  })
  return { server: `http://${loopback}:${port}` }
}

async function startBrowser(stack, dir, koa) {
  const proxy = development
    ? await startDev(stack, dir, koa)
    : await startHttps(stack, dir, koa)
  const browser = await chromium.launch({
    channel: process.env.LXM_BROWSER_CHANNEL ?? 'chrome',
    proxy,
    args: [
      ...(development ? ['--no-proxy-server'] : []),
      '--host-resolver-rules=MAP localhost 127.0.0.1, MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
      '--disable-quic'
    ]
  })
  stack.defer(() => browser.close())
  return browser
}

const errors = []
async function openPage(browser, path, sharedContext) {
  // 认证用例默认隔离设备。识谱换号用例显式共享浏览器上下文，验证跨标签同步。
  const context =
    sharedContext ??
    (await browser.newContext({
      viewport: { width: 1440, height: 900 },
      serviceWorkers: 'block',
      ignoreHTTPSErrors: true
    }))
  const page = await context.newPage()
  page.setDefaultTimeout(10000)
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('request', (request) => {
    if (!request.headers()['x-recognition-fingerprint']) return
    const url = request.url()
    if (
      url !== apiOrigin + recognitionPath &&
      url !== `${apiOrigin}${recognitionPath}/quota`
    )
      errors.push('查额和提交以外的请求携带了识谱指纹')
  })
  if (!cors) {
    await page.route('**/*', (route) => {
      if (new URL(route.request().url()).origin === origin)
        return route.continue()
      errors.push('页面尝试访问测试范围外的资源')
      return route.abort()
    })
  }
  const response = await page.goto(origin + path, { timeout: 60000 })
  assert.equal(response.status(), 200)
  if (path === '/editor')
    await page.locator('[data-recognition-panel]').waitFor()
  else await header(page).getByRole('link', { name: '编辑器下载' }).waitFor()
  return page
}

const header = (page) =>
  recognition
    ? page.locator('[data-editor-header-extra]')
    : page.getByRole('banner')
const entry = (page) =>
  header(page).getByRole('button', { name: /登录\s*\/\s*注册/ })
const account = (page, text) =>
  header(page).getByRole('button').filter({ hasText: text })
const dialog = (page) => page.getByRole('dialog')
const submit = (page) => dialog(page).locator('button[type=submit]')

// 同时断言交互结果和真实接口响应。先监听再点击，避免漏掉本机很快返回的请求。
async function request(page, name, status, action) {
  const [response] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.url() === `${apiOrigin}/api/auth/${name}` &&
        response.request().method() !== 'OPTIONS'
    ),
    action()
  ])
  assert.equal(
    response.status(),
    status,
    `${name} 返回 ${response.status()}，预期 ${status}`
  )
  assert.equal(response.headers()['cache-control'], 'no-store')
  if (cors) {
    assert.equal(response.headers()['access-control-allow-origin'], origin)
    assert.equal(response.headers()['access-control-allow-credentials'], 'true')
  }
  // 无路由拦截时，Chrome 会在网络层追加 Origin。等待完整请求头后再断言。
  if (cors || name !== 'me')
    assert.equal(await response.request().headerValue('origin'), origin)
  return response
}

// 首次访问和主动退出后都没有待恢复的账号。等导航按钮可点击后，检查本次
// 页面加载的网络记录，避免在测试中主动请求 /me 掩盖访客首屏的真实行为。
async function checkGuest(page) {
  await entry(page).waitFor()
  assert.ok(await entry(page).isEnabled())
  assert.equal(
    await page.evaluate(
      (url) => performance.getEntriesByName(url).length,
      `${apiOrigin}/api/auth/me`
    ),
    0
  )
}

// 另一设备改密时本地尚有恢复标记，需要查询一次才能确认会话已失效。
async function refresh(page, name) {
  const response = await request(page, 'me', name ? 200 : 401, () =>
    page.reload()
  )
  // 直接核对浏览器收到的原始 JSON，避免客户端兼容旧格式时掩盖服务端遗漏的 data 外层。
  if (name) assert.equal((await response.json()).data.username, name)
  await (name ? account(page, name) : entry(page)).waitFor()
}

async function menu(page, display, item) {
  await account(page, display).click()
  await header(page).getByText(item, { exact: true }).click()
}

// 同名 Cookie 按路径分别保存。只断言路径与属性，避免在失败输出中包含会话值。
async function checkCookie(page, signedIn) {
  const name = development ? 'lxm-dev' : '__Secure-lxm'
  const cookies = (await page.context().cookies()).filter(
    (item) => item.name === name
  )
  assert.deepEqual(
    cookies.map(({ path }) => path),
    signedIn ? ['/api'] : []
  )
  if (!signedIn) return
  const [cookie] = cookies
  assert.equal(cookie.httpOnly, true)
  assert.equal(cookie.secure, !development)
  assert.equal(cookie.sameSite, 'Lax')
  return cookie
}

async function verifyCookieMigration(page, name) {
  // 只在本次临时浏览器内还原旧版路径，再让官网刷新时通过 /me 完成迁移。
  const context = page.context()
  const original = await checkCookie(page, true)
  await context.clearCookies({ name: original.name, path: '/api' })
  await context.addCookies([{ ...original, path: '/api/auth' }])
  await refresh(page, name)
  const migrated = await checkCookie(page, true)
  // 浏览器按响应的 Date 校准到期时间，容许 HTTP 日期的秒级舍入误差。
  assert.ok(Math.abs(migrated.expires - original.expires) <= 1)
}

async function codeLogin(page, target, masked, trigger = entry(page)) {
  const url = page.url()
  await trigger.click()
  const form = dialog(page)
  await form.getByLabel('手机号或邮箱').fill(target)
  const sent = await request(page, 'send-code', 201, () =>
    form.getByRole('button', { name: '获取验证码' }).click()
  )
  // 将 201 响应中的业务请求编号与短信替身收到的编号对照，防止误用响应头中的访问日志编号。
  if (target === phone) assert.equal((await sent.json()).data.requestId, smsId)
  assert.match(inbox.get(target), /^\d{6}$/)
  await form.getByLabel('验证码', { exact: true }).fill(inbox.get(target))
  const login = await request(page, 'login', 200, () => submit(page).click())
  const { data: user } = await login.json()
  assert.equal(user.hasPassword, false)
  assert.equal(user.username, null)
  await account(page, masked).waitFor()
  await checkCookie(page, true)
  assert.equal(page.url(), url)
  return user.id
}

async function register(page, target, masked, name) {
  const id = await codeLogin(page, target, masked)
  const form = dialog(page)
  await menu(page, masked, '修改用户名')
  const username = form.getByLabel('用户名', { exact: true })
  assert.equal(await username.inputValue(), '')
  await username.fill(name)
  await request(page, 'set-username', 200, () => submit(page).click())
  await account(page, name).waitFor()
  if (target === phone) await verifyCookieMigration(page, name)
  else await refresh(page, name)
  console.log(`${masked} 验码注册、修改用户名、刷新恢复通过`)
  return id
}

async function passwordLogin(page, password, status = 200) {
  await entry(page).click()
  const form = dialog(page)
  await form.getByRole('tab', { name: '密码登录', exact: true }).click()
  await form.getByLabel('手机号或邮箱').fill(phone)
  await form.getByLabel('密码', { exact: true }).fill(password)
  await request(page, 'login', status, () => submit(page).click())
  if (status === 200) await account(page, phoneName).waitFor()
  else await form.getByText(/账号或密码错误/).waitFor()
}

async function passwordForm(page, currentPassword, newPassword) {
  await menu(page, phoneName, currentPassword ? '修改密码' : '设置密码')
  const form = dialog(page)
  if (currentPassword)
    await form.getByLabel('当前密码', { exact: true }).fill(currentPassword)
  await form.getByLabel('新密码', { exact: true }).fill(newPassword)
  await form.getByLabel('确认新密码', { exact: true }).fill(newPassword)
  await request(
    page,
    currentPassword ? 'change-password' : 'set-password',
    200,
    () => submit(page).click()
  )
  await form.waitFor({ state: 'hidden' })
}

async function signOut(page, name) {
  await request(page, 'logout', 204, () => menu(page, name, '退出登录'))
  await entry(page).waitFor()
  await checkCookie(page, false)
}

async function logout(page, name) {
  await signOut(page, name)
  await page.reload()
  await checkGuest(page)
}

async function verify(browser) {
  const main = await openPage(browser, '/')
  const first = await openPage(browser, '/download')
  await Promise.all([checkGuest(main), checkGuest(first)])
  console.log('官网首页、下载页均返回 200，访客首屏无 /me 请求')
  const phoneId = await register(main, phone, phoneMask, phoneName)
  await passwordForm(main, null, initial)
  await header(main).getByRole('link', { name: '编辑器下载' }).click()
  await main.waitForURL(origin + '/download', { timeout: 60000 })
  await account(main, phoneName).waitFor()
  await refresh(main, phoneName)
  await logout(main, phoneName)
  const emailId = await register(main, email, emailMask, emailName)
  assert.notEqual(phoneId, emailId)
  console.log('首页至下载页、首次设密、同一浏览器切换账号通过')

  // 三个独立浏览器上下文同时在线。仅同一手机号的另一会话应失效，改密
  // 设备和无关邮箱的会话都要继续可用，不能只判断当前设备的成功提示。
  await passwordLogin(first, initial)
  const second = await openPage(browser, '/')
  await passwordLogin(second, initial)
  await passwordForm(first, initial, changed)
  await refresh(first, phoneName)
  await refresh(second, null)
  await second.reload()
  await checkGuest(second)
  await refresh(main, emailName)
  await passwordLogin(second, initial, 401)
  await dialog(second).getByLabel('密码', { exact: true }).fill(changed)
  await request(second, 'login', 200, () => submit(second).click())
  await account(second, phoneName).waitFor()
  console.log(
    '密码登录、改密、当前及邮箱会话保留、其他会话失效、旧密码拒绝、新密码登录通过'
  )
  await logout(first, phoneName)
  await refresh(second, phoneName)
  await logout(second, phoneName)
  await logout(main, emailName)
  console.log('退出仅结束当前会话，全部账号退出通过')
}

async function verifyRecognition(browser, fixture) {
  const page = await openPage(browser, '/editor')
  await checkGuest(page)
  await fixture.verify(page, {
    apiOrigin,
    login: (trigger) => codeLogin(page, phone, phoneMask, trigger),
    async switchAccount() {
      const tab = await openPage(browser, '/editor', page.context())
      await account(tab, phoneMask).waitFor()
      await signOut(tab, phoneMask)
      await entry(page).waitFor()
      const id = await codeLogin(tab, email, emailMask)
      await account(page, emailMask).waitFor()
      return { tab, id }
    },
    async logout(tab) {
      await signOut(page, emailMask)
      await entry(tab).waitFor()
    }
  })
}

// 启动失败和断言失败也按逆序关浏览器、Next、代理与数据库。恢复原目录
// 后再删除临时站点，确保 SQLite WAL、证书和构建缓存一起回收。
const stack = new AsyncDisposableStack()
const dir = await mkdtemp(join(tmpdir(), 'lxm-auth-browser-'))
// Next 的开发文件监听器在 close 后仍可能响应目录删除并重建缓存。等所有
// 异步资源释放后，在进程的同步退出阶段删除，避免仍有监听器继续向目录写入。
process.on('exit', () => rmSync(dir, { recursive: true, force: true }))
try {
  const cwd = process.cwd()
  stack.defer(() => process.chdir(cwd))
  const db = openDatabase(dir)
  stack.defer(() => db.sqlite.close())
  runMigrations(db)
  const logger = { write() {} }
  const fixture = recognition
    ? await createRecognitionFixture(dir, db, logger)
    : undefined
  const app = createApp({
    ...(development ? { trustedProxy: loopback, localAuth: true } : {}),
    auth: createAuth(db.db, channels),
    recognition: fixture?.dependencies,
    logger,
    checkDatabase() {},
    isAccepting: () => true
  })
  const browser = await startBrowser(stack, dir, app.callback())
  if (fixture) await verifyRecognition(browser, fixture)
  else await verify(browser)
  if (cors) {
    assert.ok(
      preflights.has('/api/auth/send-code'),
      '发码前应收到 OPTIONS 预检'
    )
    if (recognition) {
      assert.ok(preflights.has(`${recognitionPath}/quota`), '查额应预检指纹头')
      assert.ok(preflights.has(recognitionPath), '上传应预检指纹头')
    }
  }
  assert.deepEqual(errors, [])
} catch (error) {
  console.error(error)
  process.exitCode = 1
} finally {
  await stack.disposeAsync().catch((error) => {
    console.error(error)
    process.exitCode = 1
  })
  process.exit(process.exitCode ?? 0)
}
