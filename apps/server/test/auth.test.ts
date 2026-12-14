import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { openDatabase } from '../dist/db/connection.js'
import { runMigrations } from '../dist/db/migrate.js'
import { createApp } from '../dist/server.js'
import { createAuth } from '../dist/auth/service.js'
import { passwordHash } from '../dist/auth/password.js'
import { proxyAddress } from '../dist/auth/routes.js'
import { aliyunChannels } from '../dist/auth/channels.js'
import sms from '@alicloud/dypnsapi20170525'
import mail from '@alicloud/dm20151123'

const phone = { kind: 'phone', target: '13800000000' }
const email = { kind: 'email', target: ' Me@Example.com ' }
const ip = '192.0.2.1'
const password = 'ExamplePass2026'
const credentials = { ...phone, method: 'password', password }
const change = { currentPassword: password, newPassword: '  🎵 新密码2026  ' }
const login = (requestId: string, code = '012345') => ({
  method: 'code',
  requestId,
  code
})

// 使用实际迁移和独立 SQLite 文件，只替换时间与外部通道，不需要云端账户或真实收件人。
function setup(t: TestContext, daily = 100) {
  const dir = mkdtempSync(join(tmpdir(), 'lxm-auth-'))
  const connection = openDatabase(dir)
  t.after(() => {
    connection.sqlite.close()
    rmSync(dir, { recursive: true, force: true })
  })
  runMigrations(connection)
  const state = {
    time: Date.now(),
    code: '',
    checks: 0,
    sends: 0,
    timeout: false,
    fail: false
  }
  const channels = {
    sms: {
      async send() {
        state.sends++
        if (state.fail) throw new Error('failed')
      },
      async check(_target: string, _id: string, code: string) {
        state.checks++
        if (state.timeout) throw new Error('timeout')
        return code === '012345'
      }
    },
    mail: {
      key: 'x'.repeat(32),
      async send(target: string, code: string) {
        assert.equal(target, 'me@example.com')
        state.code = code
      }
    }
  }
  const auth = createAuth(connection.db, channels, daily, () => state.time)
  const rows = (table: string) =>
    connection.sqlite.prepare(`SELECT * FROM auth_${table}`).all()
  return { auth, rows, state, connection, channels }
}

async function setupHttp(t: TestContext, localAuth = false) {
  const fixture = setup(t)
  const logs: string[] = []
  const app = createApp({
    auth: fixture.auth,
    localAuth,
    trustedProxy: '127.0.0.1',
    logger: {
      write(...args: unknown[]) {
        logs.push(JSON.stringify(args))
      }
    },
    checkDatabase() {},
    isAccepting: () => true
  })
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server.close())
  const url = `http://127.0.0.1:${server.address().port}/api/auth/`
  const call = async (
    path: string,
    body?: unknown,
    cookie = '',
    origin = 'https://www.liuxianmao.com',
    proto = 'https'
  ) => {
    const res = await fetch(url + path, {
      method: path === 'me' ? 'GET' : 'POST',
      headers: {
        origin,
        cookie,
        'content-type': 'application/json',
        'x-forwarded-proto': proto,
        'x-forwarded-for': ip
      },
      body: JSON.stringify(body)
    })
    assert.equal(res.headers.get('cache-control'), 'no-store')
    return {
      status: res.status,
      cookie: res.headers.get('set-cookie') ?? '',
      data: res.status === 204 ? null : await res.json()
    }
  }
  return { ...fixture, call, logs, url }
}

test('开发官网跨端口发码、登录、查询和退出均允许携带 Cookie', async (t) => {
  const { url, state } = await setupHttp(t, true)
  const origin = 'http://localhost:3000'
  const send = async (path: string, body: object, cookie = '') =>
    fetch(url + path, {
      method: 'POST',
      headers: { origin, cookie, 'content-type': 'application/json' },
      body: JSON.stringify(body)
    })
  const checkCors = (response: Response) => {
    assert.equal(response.headers.get('access-control-allow-origin'), origin)
    assert.equal(
      response.headers.get('access-control-allow-credentials'),
      'true'
    )
    assert.match(response.headers.get('vary') ?? '', /origin/i)
  }
  // JSON 请求需要预检，预检自身不能占用冷却时间或触发投递。
  const preflight = await fetch(url + 'send-code', {
    method: 'OPTIONS',
    headers: {
      origin,
      'access-control-request-method': 'POST',
      'access-control-request-headers': 'content-type'
    }
  })
  assert.equal(preflight.status, 204)
  checkCors(preflight)
  assert.match(
    preflight.headers.get('access-control-allow-methods') ?? '',
    /POST/
  )
  assert.match(
    preflight.headers.get('access-control-allow-headers') ?? '',
    /content-type/i
  )
  assert.equal(state.sends, 0)
  const sent = await send('send-code', phone)
  assert.equal(sent.status, 201)
  checkCors(sent)
  assert.equal(state.sends, 1)
  const loggedIn = await send('login', login((await sent.json()).requestId))
  assert.equal(loggedIn.status, 200)
  checkCors(loggedIn)
  const setCookie = loggedIn.headers.get('set-cookie') ?? ''
  assert.match(setCookie, /^lxm-dev=/)
  assert.match(setCookie, /httponly/i)
  const cookie = setCookie.split(';')[0]
  const me = await fetch(url + 'me', { headers: { origin, cookie } })
  assert.equal(me.status, 200)
  checkCors(me)
  const out = await send('logout', {}, cookie)
  assert.equal(out.status, 204)
  checkCors(out)
  const guest = await fetch(url + 'me', { headers: { origin } })
  assert.equal(guest.status, 401)
  checkCors(guest)
})

test('官网 HTTPS 和本地开发分别使用各自的跨域来源，探针保持原样', async (t) => {
  const site = 'https://www.liuxianmao.com'
  const local = 'http://127.0.0.1:3001'
  for (const dev of [true, false]) {
    const { url } = await setupHttp(t, dev)
    const origin = dev ? local : site
    const headers = { origin, 'x-forwarded-proto': dev ? 'http' : 'https' }
    const api = await fetch(new URL('/api/test', url), { headers })
    assert.equal(api.headers.get('access-control-allow-origin'), origin)
    const probe = await fetch(new URL('/readyz', url), { headers })
    assert.equal(probe.headers.get('access-control-allow-origin'), null)
    const guest = await fetch(url + 'me', { headers })
    assert.equal(guest.status, 401)
    assert.equal(guest.headers.get('access-control-allow-origin'), origin)
    const foreign = await fetch(url + 'logout', {
      method: 'POST',
      headers: { ...headers, origin: dev ? 'https://example.com' : local }
    })
    assert.equal(foreign.headers.get('access-control-allow-origin'), null)
    assert.equal(foreign.status, 403)
  }
})

test('官网 HTTPS 鉴权、密码首次设置、独立会话和日志脱敏', async (t) => {
  const { call, rows, logs } = await setupHttp(t)
  assert.equal(
    (await call('send-code', phone, '', 'https://example.com')).status,
    403
  )
  assert.equal(
    (await call('send-code', phone, '', undefined, 'http')).status,
    403
  )
  assert.equal((await call('me')).status, 401)
  assert.equal((await call('set-password', { password })).status, 401)
  assert.equal((await call('login', {})).status, 400)
  const missing = await call('login', credentials)
  assert.deepEqual(missing, {
    status: 401,
    cookie: '',
    data: { error: '账号或密码错误' }
  })
  const sent = await call('send-code', phone)
  assert.equal(sent.status, 201)
  assert.equal(rows('users').length, 0)
  const first = await call('login', login(sent.data.requestId))
  assert.equal(first.status, 200)
  assert.deepEqual(first.data, {
    id: first.data.id,
    username: null,
    phone: '138****0000',
    email: null,
    hasPassword: false
  })
  for (const flag of [
    'secure',
    'httponly',
    'samesite=lax',
    'path=/api/auth',
    'expires='
  ])
    assert.ok(first.cookie.toLowerCase().includes(flag))
  const cookie = first.cookie.split(';')[0]
  assert.deepEqual((await call('me', undefined, cookie)).data, first.data)
  assert.deepEqual(await call('login', credentials), missing)
  assert.equal(
    (await call('set-password', { password: '        ' }, cookie)).status,
    400
  )
  const set = () => call('set-password', { password }, cookie)
  assert.deepEqual(
    (await Promise.all([set(), set()])).map((r) => r.status).sort(),
    [200, 409]
  )
  assert.match(rows('users')[0].password_hash, /^\$argon2id\$/)
  assert.deepEqual(
    await call('login', { ...credentials, password: 'wrong-pass' }),
    missing
  )
  const second = await call('login', credentials)
  assert.deepEqual(second.data, { ...first.data, hasPassword: true })
  assert.equal(rows('sessions').length, 2)
  for (let i = 0; i < 2; i++) {
    const out = await call('logout', undefined, cookie)
    assert.equal(out.status, 204)
    assert.match(out.cookie, /path=\/api\/auth/i)
  }
  assert.equal((await call('me', undefined, cookie)).status, 401)
  assert.equal(
    (await call('me', undefined, second.cookie.split(';')[0])).status,
    200
  )
  for (const value of [
    phone.target,
    password,
    '012345',
    cookie,
    rows('users')[0].password_hash
  ])
    assert.ok(!logs.join('').includes(value))
})

test('用户名仅用于展示，按码点计数，两种登录及会话返回相同的脱敏资料', async (t) => {
  const { call, state, rows, logs } = await setupHttp(t)
  const register = async (contact: typeof phone) => {
    const sent = await call('send-code', contact)
    return call(
      'login',
      login(
        sent.data.requestId,
        contact.kind === 'email' ? state.code : '012345'
      )
    )
  }
  const first = await register(phone)
  const other = await register(email)
  const cookie = first.cookie.split(';')[0]
  const otherCookie = other.cookie.split(';')[0]
  const name = '🎵'.repeat(20)
  const save = (username: unknown) =>
    call(
      'set-username',
      { username, id: other.data.id, email: email.target },
      cookie
    )
  assert.equal((await call('set-username', {})).status, 401)
  assert.equal(
    (await call('set-username', {}, cookie, 'https://example.com')).status,
    403
  )
  for (const invalid of [undefined, null, 1, {}, '\u3000 \t', name + 'a'])
    assert.equal((await save(invalid)).status, 400)
  assert.deepEqual((await call('me', undefined, cookie)).data, first.data)
  assert.equal((await save('名')).data.username, '名')
  const named = { ...first.data, username: name }
  assert.deepEqual(await save(` \t${name}\u3000`), {
    status: 200,
    cookie: '',
    data: named
  })
  assert.deepEqual((await call('me', undefined, cookie)).data, named)
  assert.deepEqual((await call('me', undefined, otherCookie)).data, other.data)
  assert.deepEqual(
    (await call('set-username', { username: name }, otherCookie)).data,
    { ...other.data, username: name }
  )
  state.time += 60000
  assert.deepEqual((await register(phone)).data, named)
  await call('set-password', { password }, cookie)
  assert.deepEqual((await call('login', credentials)).data, {
    ...named,
    hasPassword: true
  })
  assert.equal(rows('sessions').length, 4)
  assert.ok(!logs.join('').includes(name))
})

test('修改密码校验与会话隔离，当前会话不续期，其他账号不受影响', async (t) => {
  const { call, rows, state, logs, auth } = await setupHttp(t)
  const first = await auth.login(
    login((await auth.send(phone, ip)).requestId),
    ip
  )
  const cookie = `__Secure-lxm=${first.token}`
  const modify = (body: unknown) => call('change-password', body, cookie)
  assert.equal((await call('change-password', change)).status, 401)
  assert.equal(
    (await call('change-password', change, cookie, 'https://example.com'))
      .status,
    403
  )
  assert.equal((await modify(change)).status, 409)
  await auth.setPassword(first.token, password)
  const second = await auth.login(credentials, ip)
  const other = await auth.login(
    login((await auth.send(email, ip)).requestId, state.code),
    ip
  )
  const sessions = rows('sessions')
  const oldHash = rows('users')[0].password_hash
  assert.deepEqual(await modify({ ...change, currentPassword: 'incorrect' }), {
    status: 400,
    cookie: '',
    data: { error: '当前密码不正确' }
  })
  for (const newPassword of [
    undefined,
    123,
    '1234567',
    '        ',
    '🎵'.repeat(129),
    password
  ])
    assert.equal((await modify({ ...change, newPassword })).status, 400)
  assert.deepEqual(rows('sessions'), sessions)
  assert.equal(rows('users')[0].password_hash, oldHash)
  state.time += 60000
  assert.deepEqual(await modify(change), {
    status: 200,
    cookie: '',
    data: { hasPassword: true }
  })
  assert.deepEqual(rows('sessions'), [sessions[0], sessions[2]])
  assert.deepEqual(auth.me(other.token), other.user)
  assert.throws(() => auth.me(second.token), { status: 401 })
  assert.equal((await call('set-password', { password }, cookie)).status, 409)
  assert.equal((await call('login', credentials)).status, 401)
  const updated = await call('login', {
    ...credentials,
    password: change.newPassword
  })
  assert.equal(updated.status, 200)
  assert.deepEqual(updated.data, (await call('me', undefined, cookie)).data)
  state.time = first.expiresAt
  assert.equal((await modify(change)).status, 401)
  assert.equal(
    (await call('set-username', { username: '过期' }, cookie)).status,
    401
  )
  for (const value of [
    password,
    change.newPassword,
    first.token,
    oldHash,
    rows('users')[0].password_hash
  ])
    assert.ok(!logs.join('').includes(value))
})

test('并发改密只提交一次，改名保留；其他设备被撤销后不能再写', async (t) => {
  const { auth, rows } = setup(t)
  const { token } = await auth.login(
    login((await auth.send(phone, ip)).requestId),
    ip
  )
  await auth.setPassword(token, password)
  const other = await auth.login(credentials, ip)
  const pending = [change, { ...change, newPassword: '🎵'.repeat(8) }].map(
    (body) => auth.changePassword(token, body, ip)
  )
  auth.setUsername(other.token, '并发 改名', ip)
  const results = await Promise.allSettled(pending)
  assert.deepEqual(
    results
      .map((r) => (r.status === 'fulfilled' ? 200 : r.reason.status))
      .sort(),
    [200, 400]
  )
  assert.equal(rows('sessions').length, 1)
  assert.equal(auth.me(token).username, '并发 改名')
  assert.throws(() => auth.setUsername(other.token, '旧会话', ip), {
    status: 401
  })

  const currentPassword =
    results[0].status === 'fulfilled' ? change.newPassword : '🎵'.repeat(8)
  const second = await auth.login(
    { ...credentials, password: currentPassword },
    ip
  )
  const next = { currentPassword, newPassword: '🎵'.repeat(128) }
  const race = await Promise.allSettled(
    [token, second.token].map((session) =>
      auth.changePassword(session, next, ip)
    )
  )
  assert.deepEqual(
    race.map((r) => (r.status === 'fulfilled' ? 200 : r.reason.status)).sort(),
    [200, 401]
  )
  assert.equal(rows('sessions').length, 1)
  assert.equal(
    (await auth.login({ ...credentials, password: next.newPassword }, ip)).user
      .username,
    '并发 改名'
  )
})

test('改密派生期间退出或过期不能写入，撤销其他会话失败则整体回滚', async (t) => {
  const { auth, rows, state, connection } = setup(t)
  const first = await auth.login(
    login((await auth.send(phone, ip)).requestId),
    ip
  )
  await auth.setPassword(first.token, password)
  const other = await auth.login(credentials, ip)
  const before = rows('users')
  const sessions = rows('sessions')
  connection.sqlite.exec(
    "CREATE TRIGGER fail BEFORE DELETE ON auth_sessions BEGIN SELECT RAISE(ABORT,'fail'); END"
  )
  await assert.rejects(auth.changePassword(first.token, change, ip))
  assert.deepEqual(rows('sessions'), sessions)
  assert.deepEqual(rows('users'), before)
  connection.sqlite.exec('DROP TRIGGER fail')
  const loggedOut = auth.changePassword(other.token, change, ip)
  auth.logout(other.token)
  await assert.rejects(loggedOut, { status: 401 })
  const expired = auth.changePassword(first.token, change, ip)
  state.time = first.expiresAt
  await assert.rejects(expired, { status: 401 })
  assert.deepEqual(rows('users'), before)
})

test('旧密码登录尚在校验时密码已更新，不再签发会话或更新登录时间', async (t) => {
  const { auth, rows, state, connection } = setup(t)
  const { token } = await auth.login(
    login((await auth.send(phone, ip)).requestId),
    ip
  )
  await auth.setPassword(token, password)
  const replacement = await passwordHash(change.newPassword)
  const before = rows('users')[0].last_login_at
  state.time += 1000
  // 登录先读取原哈希再异步校验。同步替换临时库中的哈希以固定执行顺序，避免
  // 依赖两次 Argon2 运算的完成时间，也无需定时器或真实外部服务。
  const pending = auth.login(credentials, ip)
  connection.sqlite
    .prepare('UPDATE auth_users SET password_hash = ?')
    .run(replacement)
  await assert.rejects(pending, { status: 401, message: '账号或密码错误' })
  assert.equal(rows('sessions').length, 1)
  assert.equal(rows('users')[0].last_login_at, before)
})

test('展示名和改密独立限频，切换会话仍按账号计数，冷却结束可以重试', async (t) => {
  const { auth, call, state } = await setupHttp(t)
  const first = await auth.login(
    login((await auth.send(phone, ip)).requestId),
    ip
  )
  await auth.setPassword(first.token, password)
  const second = await auth.login(credentials, ip)
  const cookie = `__Secure-lxm=${second.token}`
  const limited = {
    status: 429,
    cookie: '',
    data: { error: '操作过于频繁', resendAfter: 600 }
  }
  for (let i = 0; i < 15; i++) auth.setUsername(first.token, '测试', ip)
  assert.deepEqual(
    await call('set-username', { username: '改名' }, cookie),
    limited
  )
  for (let i = 0; i < 15; i++)
    await assert.rejects(
      auth.changePassword(first.token, { ...change, currentPassword: '' }, ip),
      { status: 400 }
    )
  assert.deepEqual(await call('change-password', change, cookie), limited)
  state.time += 600000
  assert.equal(
    (await call('set-username', { username: '改名' }, cookie)).status,
    200
  )
  assert.equal((await call('change-password', change, cookie)).status, 200)
})

test('重发失败不恢复旧码，失败也保留冷却和跨重启日限额', async (t) => {
  const { auth, state, connection, channels } = setup(t, 2)
  const first = await auth.send(phone, ip)
  await assert.rejects(
    auth.send({ ...phone, target: '+86' + phone.target }, ip),
    { status: 429, resendAfter: 60 }
  )
  state.time += 60000
  state.fail = true
  await assert.rejects(auth.send(phone, ip), { status: 502, resendAfter: 60 })
  await assert.rejects(auth.login(login(first.requestId), ip), { status: 400 })
  await assert.rejects(auth.send(phone, ip), { status: 429, resendAfter: 60 })
  state.time += 60000
  const reopened = createAuth(connection.db, channels, 2, () => state.time)
  await assert.rejects(reopened.send(phone, ip), { status: 429 })
  assert.equal(state.sends, 2)
})

test('超时不计错，第五次错码关闭请求，过期后不再调用上游', async (t) => {
  const { auth, state, rows } = setup(t)
  const { requestId } = await auth.send(phone, ip)
  state.timeout = true
  await assert.rejects(auth.login(login(requestId), ip), { status: 502 })
  assert.equal(rows('verification_requests')[0].attempt_count, 0)
  state.timeout = false
  for (let i = 0; i < 5; i++)
    await assert.rejects(auth.login(login(requestId, '999999'), ip), {
      status: 400
    })
  await assert.rejects(auth.login(login(requestId), ip), { status: 400 })
  state.time += 60000
  const second = await auth.send(phone, ip)
  state.time = second.expiresAt
  await assert.rejects(auth.login(login(second.requestId), ip), { status: 400 })
  assert.equal(state.checks, 6)
  assert.equal(rows('users').length, 0)
})

test('会话写入失败整体回滚，同一请求并发提交只能成功一次', async (t) => {
  const { auth, connection, rows } = setup(t)
  const { requestId } = await auth.send(phone, ip)
  const submit = () => auth.login(login(requestId), ip)
  connection.sqlite.exec(
    "CREATE TRIGGER fail BEFORE INSERT ON auth_sessions BEGIN SELECT RAISE(ABORT,'fail'); END"
  )
  await assert.rejects(submit())
  assert.equal(rows('verification_requests')[0].status, 'ready')
  assert.equal(rows('users').length, 0)
  connection.sqlite.exec('DROP TRIGGER fail')
  const results = await Promise.allSettled([submit(), submit()])
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1)
  assert.equal(rows('sessions').length, 1)
})

test('邮箱独立注册、摘要存储、密码复用和 30 天固定过期', async (t) => {
  const { auth, state, rows } = setup(t)
  const smsUser = await auth.login(
    login((await auth.send(phone, ip)).requestId),
    ip
  )
  const first = await auth.send(email, ip)
  assert.match(state.code, /^\d{6}$/)
  assert.match(
    rows('verification_requests').find((r) => r.kind === 'email').code_hash,
    /^[0-9a-f]{64}$/
  )
  const emailUser = await auth.login(login(first.requestId, state.code), ip)
  assert.notEqual(emailUser.user.id, smsUser.user.id)
  assert.equal(emailUser.user.email, 'm***@example.com')
  state.time += 60000
  await auth.setPassword(emailUser.token, password)
  const again = await auth.login(
    { kind: 'email', target: 'me@example.com', method: 'password', password },
    ip
  )
  assert.equal(again.user.id, emailUser.user.id)
  state.time = emailUser.expiresAt
  assert.throws(() => auth.me(emailUser.token), { status: 401 })
  auth.cleanup()
  assert.equal(rows('verification_requests').length, 0)
  assert.equal(rows('sessions').length, 1)
  assert.equal(auth.me(again.token).hasPassword, true)
})

test('阿里云 SDK 请求映射及不确定核验结果，禁止发起真实网络请求', async (t) => {
  assert.equal(proxyAddress('eth0 00000000 010012AC'), '172.18.0.1')
  assert.deepEqual(aliyunChannels({}), {})
  const channels = aliyunChannels({
    AUTH_ACCESS_KEY_ID: 'test',
    AUTH_ACCESS_KEY_SECRET: 'test',
    AUTH_SMS_SIGN: 'test',
    AUTH_MAIL_FROM: 'test@example.com',
    AUTH_MAIL_KEY: 'x'.repeat(32)
  })
  const body = { success: true, code: 'OK', model: { verifyResult: 'PASS' } }
  const send = t.mock.method(
    sms.default.prototype,
    'sendSmsVerifyCode',
    async () => ({ body })
  )
  const check = t.mock.method(
    sms.default.prototype,
    'checkSmsVerifyCode',
    async () => ({ body })
  )
  const deliver = t.mock.method(
    mail.default.prototype,
    'singleSendMail',
    async () => ({ body: { envId: 'test' } })
  )
  await channels.sms.send('+86' + phone.target, 'req')
  const params = send.mock.calls[0].arguments[0]
  assert.equal(params.templateCode, '100001')
  assert.equal(params.phoneNumber, phone.target)
  assert.equal(params.codeLength, 6)
  const verify = () => channels.sms.check('+86' + phone.target, 'req', '012345')
  assert.equal(await verify(), true)
  assert.equal(check.mock.calls[0].arguments[0].outId, params.outId)
  body.model.verifyResult = 'UNKNOWN'
  assert.equal(await verify(), false)
  body.model.verifyResult = ''
  await assert.rejects(verify())
  await channels.mail.send('me@example.com', '012345')
  assert.equal(deliver.mock.calls[0].arguments[0].toAddress, 'me@example.com')
})
