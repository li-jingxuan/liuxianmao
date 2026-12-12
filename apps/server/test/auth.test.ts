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
import { proxyAddress } from '../dist/auth/routes.js'
import { aliyunChannels } from '../dist/auth/channels.js'
import sms from '@alicloud/dypnsapi20170525'
import mail from '@alicloud/dm20151123'

const phone = { kind: 'phone', target: '13800000000' }
const email = { kind: 'email', target: ' Me@Example.com ' }
const ip = '192.0.2.1'
const password = 'ExamplePass2026'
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

test('官网 HTTPS 鉴权、密码首次设置、独立会话和日志脱敏', async (t) => {
  const { auth, rows } = setup(t)
  const logs: string[] = []
  const app = createApp({
    auth,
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
  const credentials = { ...phone, method: 'password', password }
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
