import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import {
  access,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  stat,
  writeFile
} from 'node:fs/promises'
import { createServer } from 'node:http'
import { connect } from 'node:net'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import { test, type TestContext } from 'node:test'

import { openDatabase } from '../dist/db/connection.js'
import { runMigrations } from '../dist/db/migrate.js'
import { createAuth } from '../dist/auth/service.js'
import { loadDevFingerprintKey, readConfig } from '../dist/config.js'
import { createRecognitionQuota } from '../dist/image-to-lxmscore/quota.js'
import { createApp } from '../dist/server.js'

// 子进程运行构建后的发布入口，路径以测试文件为基准，避免受测试命令的工作目录影响。
const serverEntry = fileURLToPath(new URL('../dist/server.js', import.meta.url))
// 服务包目录同时用作子进程的工作目录和开发默认数据目录的断言基准。
const serverDirectory = fileURLToPath(new URL('../', import.meta.url))
// 网络测试统一通过 IPv4 回环地址访问服务，端口由各测试按需分配。
const host = '127.0.0.1'

/** 直接调用配置解析器，覆盖开发默认值、容器覆盖值及非法输入的拒绝边界。 */
test('开发和容器解析端口、数据目录、模型与指纹摘要配置', () => {
  const defaults = readConfig({}, [])
  assert.equal(defaults.host, host)
  assert.equal(defaults.port, 3100)
  assert.equal(defaults.dataDirectory, join(serverDirectory, '.data'))
  assert.equal(defaults.modelId, 'gpt-6.3-astra')
  assert.equal(defaults.apiBaseUrl, 'https://api2.yoshub.com/v1')
  assert.equal(
    readConfig({ API_BASE_URL: ' ' }, []).apiBaseUrl,
    defaults.apiBaseUrl
  )
  assert.equal(readConfig({ MODEL: ' ' }, []).modelId, defaults.modelId)
  assert.equal(defaults.recognitionFingerprintKey, undefined)
  assert.equal(
    readConfig({ RECOGNITION_FINGERPRINT_KEY: '  ' }, ['--dev'])
      .recognitionFingerprintKey,
    undefined
  )

  // 这里只验证绝对路径的解析结果，无需创建测试目录。
  const dataDirectory = join(tmpdir(), 'liuxianmao-server-data')
  assert.deepEqual(
    readConfig(
      {
        PORT: '4200',
        DATA_DIR: dataDirectory,
        MODEL: ' custom-vision-model ',
        API_BASE_URL: ' https://example.test/gateway/v1/ ',
        RECOGNITION_FINGERPRINT_KEY: '  test-key  '
      },
      ['--container']
    ),
    {
      host: '0.0.0.0',
      audioRecognition: 'off',
      port: 4200,
      dataDirectory,
      modelId: 'custom-vision-model',
      apiBaseUrl: 'https://example.test/gateway/v1',
      recognitionFingerprintKey: 'test-key'
    }
  )
  assert.throws(() => readConfig({ PORT: '65536' }, []), /PORT/)
  assert.throws(
    () => readConfig({ DATA_DIR: 'relative' }, ['--container']),
    /DATA_DIR/
  )
})

/** 将系统分配的端口转换为请求所用的回环源地址。 */
function baseUrl(port: number) {
  return `http://${host}:${port}`
}

/** 发起单次 HTTP 请求，默认使用 GET，并限制等待时间以便及时定位无响应的接口。 */
function request(origin: string, path: string, method = 'GET') {
  return fetch(`${origin}${path}`, {
    method,
    signal: AbortSignal.timeout(2_000)
  })
}

/** 在回环地址上监听系统分配的端口，等监听完成后再把实际端口交给调用方。 */
async function listen(server: ReturnType<typeof createServer>) {
  server.listen(0, host)
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  return address.port
}

/** 等待 HTTP 服务完成关闭，并将关闭回调中的错误交给测试报告。 */
async function closeServer(server: ReturnType<typeof createServer>) {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()))
  })
}

/**
 * 在回环地址上短暂监听，取得一个可交给子进程绑定的端口。
 * 探测服务关闭后端口即被释放，子进程启动前仍有被其他进程抢占的可能。
 */
async function findPort() {
  const probe = createServer()
  const port = await listen(probe)
  await closeServer(probe)
  return port
}

/** 为当前测试创建独立目录，并在测试结束时递归清理数据库和迁移夹具。 */
async function makeTempDirectory(t: TestContext) {
  const directory = await mkdtemp(join(tmpdir(), 'liuxianmao-server-test-'))
  t.after(() => rm(directory, { recursive: true, force: true }))
  return directory
}

/** 验证状态码和响应中的请求标识，返回标识供调用方比较不同请求。 */
function assertResponse(response: Response, status: number) {
  assert.equal(response.status, status)
  const requestId = response.headers.get('x-request-id') ?? ''
  assert.match(requestId, /\S/)
  return requestId
}

/** 在通用响应断言上补充 JSON 媒体类型检查，允许响应头带有字符集参数。 */
function assertJsonResponse(response: Response, status: number) {
  const requestId = assertResponse(response, status)
  assert.match(
    response.headers.get('content-type') ?? '',
    /^application\/json\b/i
  )
  return requestId
}

/** 校验 JSON 响应头并读取响应体，用深比较验证完整的返回结构。 */
async function assertJson(response: Response, status: number, body: unknown) {
  const requestId = assertJsonResponse(response, status)
  assert.deepEqual(await response.json(), body)
  return requestId
}

/** 验证探针状态及禁止缓存的响应头，确保客户端每次读取当前状态。 */
async function assertProbe(response: Response, status: number, state: string) {
  assert.equal(response.headers.get('cache-control'), 'no-store')
  return assertJson(response, status, { status: state })
}

/** 通过实际 HTTP 请求验证探针和业务路由，使用注入的依赖控制数据库及接流状态。 */
test('探针区分存活、数据库不可用和停止接流', { timeout: 10_000 }, async (t) => {
  // 接流状态和数据库状态独立切换，调用次数用来验证存活探针无需查询数据库。
  let accepting = true
  let databaseAvailable = true
  let databaseChecks = 0
  const app = createApp({
    isAccepting: () => accepting,
    checkDatabase: () => {
      databaseChecks += 1
      if (!databaseAvailable) throw new Error('模拟数据库查询失败')
    }
  })
  const server = createServer(app.callback())
  const origin = baseUrl(await listen(server))
  // 监听成功后立即登记清理，后续探针或业务断言失败也会关闭 HTTP 服务。
  t.after(() => closeServer(server))

  const healthId = await assertProbe(
    await request(origin, '/healthz'),
    200,
    'ok'
  )
  assert.equal(databaseChecks, 0)
  const readyId = await assertProbe(
    await request(origin, '/readyz'),
    200,
    'ready'
  )
  assert.notEqual(readyId, healthId)
  assert.equal(databaseChecks, 1)
  await assertJson(await request(origin, '/api/test'), 200, {
    code: 0,
    data: { message: 'ok' },
    msg: ''
  })

  // 数据库故障只撤销就绪。连接恢复后，同一应用应重新接流。
  databaseAvailable = false
  await assertProbe(await request(origin, '/readyz'), 503, 'unavailable')
  assert.equal(databaseChecks, 2)
  await assertProbe(await request(origin, '/healthz'), 200, 'ok')
  databaseAvailable = true
  await assertProbe(await request(origin, '/readyz'), 200, 'ready')

  // 模拟停机时仍能处理的请求，固定探针语义并拒绝新增业务请求。
  accepting = false
  await assertProbe(await request(origin, '/healthz'), 200, 'ok')
  await assertProbe(await request(origin, '/readyz'), 503, 'unavailable')
  const unavailable = await request(origin, '/api/test')
  await assertJson(unavailable, 503, {
    code: 503,
    data: { errorCode: 'SERVER_STOPPING' },
    msg: '服务正在停止。'
  })
})

// 通过联调接口的接流回调模拟未处理异常，验证统一响应只公开固定提示，
// 同时保留数据库忙时可重试的 503，避免客户端误判为不可恢复的内部错误。
test('BUG-109 未知错误与数据库忙均返回脱敏的 JSON', async (t) => {
  let failure = new Error('不能回传的内部信息')
  const app = createApp({
    checkDatabase() {},
    isAccepting() {
      throw failure
    }
  })
  const server = createServer(app.callback())
  const origin = baseUrl(await listen(server))
  t.after(() => closeServer(server))
  await assertJson(await request(origin, '/api/test'), 500, {
    code: 500,
    data: { errorCode: 'INTERNAL_ERROR' },
    msg: '服务内部错误。'
  })
  failure = Object.assign(new Error('不能回传的数据库信息'), {
    code: 'SQLITE_BUSY'
  })
  await assertJson(await request(origin, '/api/test'), 503, {
    code: 503,
    data: { errorCode: 'SQLITE_BUSY' },
    msg: '数据库繁忙，请稍后重试。'
  })
})

/** 校验未匹配路由和方法错误的业务码，HTTP 状态与正文的数字 code 必须一致。 */
async function assertError(response: Response, status: number) {
  assertJsonResponse(response, status)
  const body = await response.json()
  assert.match(body.msg, /\S/)
  assert.deepEqual(body, {
    code: status,
    data: { errorCode: status === 404 ? 'NOT_FOUND' : 'METHOD_NOT_ALLOWED' },
    msg: body.msg
  })
}

/** 验证路由未匹配和方法不匹配时的对外错误格式，以及 405 响应对允许方法的声明。 */
test(
  '未知路径与不允许的方法返回统一错误，405 保留 Allow',
  { timeout: 10_000 },
  async (t) => {
    const app = createApp({ checkDatabase: () => {}, isAccepting: () => true })
    const server = createServer(app.callback())
    const origin = baseUrl(await listen(server))
    t.after(() => closeServer(server))

    await assertError(await request(origin, '/missing'), 404)
    await assertError(await request(origin, '/api/missing'), 404)
    for (const path of ['/healthz', '/readyz', '/api/test']) {
      const response = await request(origin, path, 'POST')
      const allowed = (response.headers.get('allow') ?? '')
        .split(',')
        .map((method) => method.trim())
      assert.ok(allowed.includes('GET'), `${path} 的 Allow 应包含 GET`)
      assert.ok(!allowed.includes('POST'), `${path} 的 Allow 不应包含 POST`)
      await assertError(response, 405)
    }
  }
)

/**
 * 使用当前 Node 可执行文件启动发布入口，将数据目录和端口指向本次测试的夹具。
 * 调用方在 finally 中执行清理，以便启动或断言失败时也能回收子进程。
 */
function launchServer(
  dataDir: string,
  port: number,
  fingerprintKey = '',
  args: string[] = []
) {
  const child = spawn(process.execPath, [serverEntry, ...args], {
    cwd: serverDirectory,
    env: {
      ...process.env,
      DATA_DIR: dataDir,
      PORT: String(port),
      // 测试不依赖本机 .env 中的额度密钥，也不向真实模型发送请求。
      RECOGNITION_FINGERPRINT_KEY: fingerprintKey
    },
    stdio: ['ignore', 'pipe', 'pipe']
  })
  // 汇总标准输出、标准错误及进程启动错误，供失败断言和超时诊断使用。
  let output = ''
  for (const stream of [child.stdout, child.stderr]) {
    stream.setEncoding('utf8')
    stream.on('data', (chunk: string) => {
      output += chunk
    })
  }
  child.on('error', (error) => {
    output += `\n${error.message}`
  })

  // close 在输出流关闭后触发，失败时可以显示完整的启动或停机日志。
  const closed = new Promise<{
    code: number | null
    signal: NodeJS.Signals | null
  }>((resolve) => {
    child.once('close', (code, signal) => resolve({ code, signal }))
  })
  /** 在测试限定时间内等待退出和输出收集完成，计时器本身无需维持测试进程运行。 */
  async function waitForExit() {
    return Promise.race([
      closed,
      delay(8_000, undefined, { ref: false }).then(() => {
        throw new Error(`服务进程未在期限内退出。\n${output}`)
      })
    ])
  }

  return {
    child,
    output: () => output,
    waitForExit,
    /** 子进程仍未退出时强制终止，随后等待输出流关闭。 */
    async cleanup() {
      if (child.exitCode === null && child.signalCode === null)
        child.kill('SIGKILL')
      await waitForExit()
    }
  }
}

/**
 * 在有限时间内轮询真实进程的就绪探针，成功时校验完整响应契约。
 * 子进程提前退出或迟迟未就绪时，附上已收集的日志帮助定位启动故障。
 */
async function waitForReadiness(
  server: ReturnType<typeof launchServer>,
  origin: string
) {
  const deadline = Date.now() + 8_000
  while (Date.now() < deadline) {
    const { child } = server
    if (
      child.pid === undefined ||
      child.exitCode !== null ||
      child.signalCode !== null
    ) {
      await server.waitForExit()
      assert.fail(`服务进程在就绪前退出。\n${server.output()}`)
    }

    // 监听前请求会被拒绝，短间隔重试避免依赖固定的启动耗时。
    const response = await fetch(`${origin}/readyz`, {
      signal: AbortSignal.timeout(500)
    }).catch(() => undefined)
    if (response?.status === 200) {
      await assertProbe(response, 200, 'ready')
      return
    }
    await response?.body?.cancel()
    await delay(50)
  }
  assert.fail(`服务进程未在期限内就绪。\n${server.output()}`)
}

/**
 * 验证一次发布入口的生命周期，覆盖就绪、业务响应、SIGTERM 后正常退出和停止监听。
 * 无论请求、退出状态还是连接断言失败，都回收本次启动的子进程。
 */
async function startAndStop(dataDir: string) {
  const port = await findPort()
  const origin = baseUrl(port)
  const server = launchServer(dataDir, port)
  try {
    await waitForReadiness(server, origin)
    await assertProbe(await request(origin, '/healthz'), 200, 'ok')
    await assertJson(await request(origin, '/api/test'), 200, {
      code: 0,
      data: { message: 'ok' },
      msg: ''
    })
    assert.ok(server.child.kill('SIGTERM'), server.output())
    assert.deepEqual(
      await server.waitForExit(),
      { code: 0, signal: null },
      server.output()
    )
    // 用新连接检查停止监听，避免复用探针请求留下的连接。
    const socket = connect({ host, port })
    try {
      await assert.rejects(
        once(socket, 'connect', { signal: AbortSignal.timeout(500) }),
        { code: 'ECONNREFUSED' }
      )
    } finally {
      socket.destroy()
    }
  } finally {
    await server.cleanup()
  }
}

/** 各启动场景独享临时库，用模拟发码通道签发会话，避免依赖本地账号和真实短信。 */
async function setupQuotaSession(t: TestContext) {
  const dataDir = await makeTempDirectory(t)
  const database = openDatabase(dataDir)
  t.after(() => database.sqlite.close())
  runMigrations(database)
  // 在临时库中通过模拟通道签发真实会话，子进程须从同一数据库读出身份和额度。
  const auth = createAuth(database.db, {
    sms: {
      async send() {},
      async check() {
        return true
      }
    }
  })
  const { requestId } = await auth.send(
    { kind: 'phone', target: '13800000000' },
    host
  )
  const { token, user } = await auth.login(
    { method: 'code', requestId, code: '123456' },
    host
  )
  return { dataDir, database, user, token }
}

test('启动入口按指纹密钥装配额度并清理过期预占，未配置时仍可查询账号', async (t) => {
  const { dataDir, database, user, token } = await setupQuotaSession(t)
  database.sqlite
    .prepare(
      `INSERT INTO recognition_requests
    (id, user_id, fingerprint_hash, page_count, status, created_at, deadline_at)
    VALUES ('expired', ?, ?, 1, 'pending', 1, 2)`
    )
    .run(user.id, '0'.repeat(64))
  const fingerprint = 'abcd'.repeat(8)
  const headers = {
    'x-forwarded-proto': 'https',
    cookie: `__Secure-lxm=${token}`,
    'X-Recognition-Fingerprint': fingerprint
  }
  const key = 'test-server-fingerprint-key'.repeat(2)
  for (const configured of [false, true]) {
    const port = await findPort()
    const origin = baseUrl(port)
    const server = launchServer(dataDir, port, configured ? key : '')
    try {
      await waitForReadiness(server, origin)
      await assertJson(await fetch(`${origin}/api/auth/me`, { headers }), 200, {
        code: 0,
        data: user,
        msg: ''
      })
      const quota = await fetch(`${origin}/api/score-recognition/quota`, {
        headers
      })
      assert.equal(quota.headers.get('cache-control'), 'no-store')
      if (configured) {
        assertJsonResponse(quota, 200)
        assert.equal((await quota.json()).data.remaining, 30)
        assert.equal(
          database.sqlite.prepare('SELECT id FROM recognition_requests').get(),
          undefined
        )
      } else {
        assertJsonResponse(quota, 503)
        assert.equal((await quota.json()).data.errorCode, 'QUOTA_UNAVAILABLE')
      }
      server.child.kill('SIGTERM')
      assert.equal((await server.waitForExit()).code, 0)
    } finally {
      await server.cleanup()
    }
  }
  const log = await readFile(join(dataDir, 'logs', 'server.log'), 'utf8')
  for (const value of [token, key, fingerprint]) assert.ok(!log.includes(value))
})

test('BUG-107 多个开发服务首次并发初始化时共享同一份指纹密钥', async (t) => {
  const dataDir = await makeTempDirectory(t)
  const keys = await Promise.all(
    Array.from({ length: 8 }, () => loadDevFingerprintKey(dataDir))
  )
  assert.equal(new Set(keys).size, 1)
  assert.equal(await loadDevFingerprintKey(dataDir), keys[0])
})

test('BUG-107 本地跨端口查额无须手配密钥，重启保留浏览器占用且优先使用显式配置', async (t) => {
  const { dataDir, database, token } = await setupQuotaSession(t)
  const keyPath = join(dataDir, 'dev-recognition-fingerprint.key')
  const fingerprint = '1234abcd'.repeat(4)
  const website = 'http://localhost:3200'
  async function query(key = '', args = ['--dev']) {
    const port = await findPort()
    const origin = baseUrl(port)
    const server = launchServer(dataDir, port, key, args)
    try {
      await waitForReadiness(server, origin)
      const response = await fetch(`${origin}/api/score-recognition/quota`, {
        headers: args.includes('--dev')
          ? {
              origin: website,
              cookie: `lxm-dev=${token}`,
              'X-Recognition-Fingerprint': fingerprint
            }
          : {
              'x-forwarded-proto': 'https',
              cookie: `__Secure-lxm=${token}`,
              'X-Recognition-Fingerprint': fingerprint
            }
      })
      if (args.includes('--dev'))
        assert.equal(
          response.headers.get('access-control-allow-origin'),
          website
        )
      assert.equal(response.headers.get('cache-control'), 'no-store')
      // 开发和正式启动方式共用 HTTP 协议。在提取余额或失败原因前核对数字状态，
      // 避免只凭 remaining 字段误把不完整的响应判为可用额度。
      const body = await response.json()
      assert.equal(body.code, response.ok ? 0 : response.status)
      server.child.kill('SIGTERM')
      assert.equal((await server.waitForExit()).code, 0)
      return {
        status: response.status,
        result: body.data.errorCode ?? body.data.remaining
      }
    } finally {
      await server.cleanup()
    }
  }

  assert.deepEqual(await query(), { status: 200, result: 30 })
  const key = await readFile(keyPath, 'utf8')
  assert.match(key, /^[a-f0-9]{64}$/)
  if (process.platform !== 'win32')
    assert.equal((await stat(keyPath)).mode & 0o777, 0o600)

  // 使用另一个账号占用同一浏览器。这样即使账号维度仍正确，也能发现重启后指纹摘要改变。
  database.sqlite
    .exec(`INSERT INTO auth_users (id, email, created_at, updated_at, last_login_at)
    VALUES ('other', 'other@example.test', 1, 1, 1)`)
  // 两把密钥的预占张数不同，既验证显式配置优先，也排除错误换成第三把密钥的情况。
  for (const [quotaKey, pageCount] of [
    [key, 2],
    ['configured-key', 3]
  ] as const) {
    createRecognitionQuota(database.sqlite, quotaKey).reserve({
      id: `other-browser-reservation-${pageCount}`,
      userId: 'other',
      pageCount,
      fingerprint,
      recheckAuth() {}
    })
  }
  assert.deepEqual(await query(), { status: 200, result: 28 })
  assert.deepEqual(await query('configured-key'), { status: 200, result: 27 })
  assert.deepEqual(await query('', []), {
    status: 503,
    result: 'QUOTA_UNAVAILABLE'
  })
  assert.equal(await readFile(keyPath, 'utf8'), key)
  // 损坏时宁可暂时停用额度，也不能换密钥后让已有浏览器得到全新额度。
  await writeFile(keyPath, 'broken')
  assert.deepEqual(await query(), { status: 503, result: 'QUOTA_UNAVAILABLE' })
  assert.equal(await readFile(keyPath, 'utf8'), 'broken')
  const log = await readFile(join(dataDir, 'logs', 'server.log'), 'utf8')
  assert.match(log, /score_recognition\.dev_key_unavailable/)
  assert.ok(!log.includes(key))
})

/** 在同一磁盘目录运行两次真实入口，通过停机期间写入的记录验证数据库可复用。 */
test(
  '子进程从空目录启动，响应 SIGTERM 并可用原数据目录重启',
  { timeout: 40_000 },
  async (t) => {
    const dataDir = join(await makeTempDirectory(t), 'data')
    await startAndStop(dataDir)
    await access(join(dataDir, 'server.sqlite'))
    // 真实进程停机后检查文件日志，确认请求和最后一条停机日志都已写完。
    const log = await readFile(join(dataDir, 'logs', 'server.log'), 'utf8')
    const entries = log
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line))
    assert.ok(
      entries.some(
        ({ event, route, requestId }) =>
          event === 'http.request' && route === '/api/test' && requestId
      )
    )
    assert.equal(entries.at(-1)?.event, 'server.stopped')

    // 正常停机后写入一条持久数据，验证重新运行入口时保留原库内容。
    const first = openDatabase(dataDir)
    try {
      first.sqlite.exec('CREATE TABLE restart_check (value TEXT NOT NULL)')
      first.sqlite
        .prepare('INSERT INTO restart_check VALUES (?)')
        .run('重启前的数据')
    } finally {
      first.sqlite.close()
    }

    await startAndStop(dataDir)
    const reopened = openDatabase(dataDir)
    try {
      assert.deepEqual(
        reopened.sqlite.prepare('SELECT value FROM restart_check').get(),
        {
          value: '重启前的数据'
        }
      )
    } finally {
      reopened.sqlite.close()
    }
  }
)

/**
 * 按迁移时间递增排列的发布夹具，依次覆盖建表、为旧记录补列和未来版本标记。
 * 第三条使用固定的远期时间戳，让发布入口的测试可以构造迁移历史领先的数据库。
 */
const fixtureMigrations = [
  {
    tag: '0000_create_items',
    when: 1_700_000_000_000,
    sql: 'CREATE TABLE items (id INTEGER PRIMARY KEY, name TEXT NOT NULL);'
  },
  {
    tag: '0001_add_count',
    when: 1_700_000_001_000,
    sql: 'ALTER TABLE items ADD COLUMN count INTEGER NOT NULL DEFAULT 0;'
  },
  {
    tag: '0002_future_release',
    when: Date.UTC(2100, 0, 1),
    sql: 'CREATE TABLE future_items (id INTEGER PRIMARY KEY);'
  }
]

/**
 * 将前 count 条迁移写入指定发布目录，生成真实迁移器所需的 journal 和 SQL 文件。
 * 各发布目录保留此前的迁移条目，模拟逐版发布时累积的迁移历史。
 */
async function writeMigrations(directory: string, count: number) {
  const migrations = fixtureMigrations.slice(0, count)
  const meta = join(directory, 'meta')
  await mkdir(meta, { recursive: true })
  // journal 的 tag 与 SQL 文件名对应，when 用于核对数据库中的迁移记录。
  await writeFile(
    join(meta, '_journal.json'),
    JSON.stringify({
      version: '7',
      dialect: 'sqlite',
      entries: migrations.map(({ tag, when }, idx) => ({
        idx,
        version: '6',
        when,
        tag,
        breakpoints: true
      }))
    })
  )
  await Promise.all(
    migrations.map(({ tag, sql }) =>
      writeFile(join(directory, `${tag}.sql`), sql)
    )
  )
  return directory
}

/** 验证磁盘数据库逐版升级、同版重复启动和拒绝旧版迁移的行为。 */
test(
  '真实 SQLite 逐版迁移保留原数据，重启只执行尚未记录的迁移',
  { timeout: 10_000 },
  async (t) => {
    const directory = await makeTempDirectory(t)
    const dataDir = join(directory, 'data')
    const firstRelease = await writeMigrations(join(directory, 'release-1'), 1)
    const secondRelease = await writeMigrations(join(directory, 'release-2'), 2)
    const thirdRelease = await writeMigrations(join(directory, 'release-3'), 3)

    // 第一版写入基准记录，后续检查升级是否保留旧值并补齐新列默认值。
    const first = openDatabase(dataDir)
    try {
      assert.equal(first.sqlite.pragma('journal_mode', { simple: true }), 'wal')
      assert.equal(first.sqlite.pragma('foreign_keys', { simple: true }), 1)
      assert.equal(first.sqlite.pragma('busy_timeout', { simple: true }), 1000)
      runMigrations(first, firstRelease)
      first.sqlite
        .prepare('INSERT INTO items (name) VALUES (?)')
        .run('旧版记录')
    } finally {
      first.sqlite.close()
    }

    // 每次运行重新打开磁盘文件，第二次运行第三版用于验证已登记的迁移会被跳过。
    for (const release of [secondRelease, thirdRelease, thirdRelease]) {
      const database = openDatabase(dataDir)
      try {
        runMigrations(database, release)
        assert.deepEqual(
          database.sqlite.prepare('SELECT name, count FROM items').all(),
          [{ name: '旧版记录', count: 0 }]
        )
        const history = database.sqlite.prepare(
          'SELECT created_at FROM __drizzle_migrations ORDER BY created_at'
        )
        const expected =
          release === secondRelease
            ? fixtureMigrations.slice(0, 2)
            : fixtureMigrations
        assert.deepEqual(
          history.pluck().all(),
          expected.map(({ when }) => when)
        )
      } finally {
        database.sqlite.close()
      }
    }

    // 用第二版迁移目录打开已升到第三版的数据库，验证拒绝降级后旧记录仍可读取。
    const newer = openDatabase(dataDir)
    try {
      assert.throws(() => runMigrations(newer, secondRelease))
      assert.deepEqual(newer.sqlite.prepare('SELECT name FROM items').get(), {
        name: '旧版记录'
      })
    } finally {
      newer.sqlite.close()
    }
  }
)

/** 将带有未来迁移记录的真实数据库交给发布入口，验证启动失败时主动以非零码退出。 */
test(
  '发布入口遇到更高版本的真实数据库时以非零状态退出',
  { timeout: 15_000 },
  async (t) => {
    const directory = await makeTempDirectory(t)
    const dataDir = join(directory, 'data')
    const futureRelease = await writeMigrations(
      join(directory, 'future-release'),
      3
    )
    // 先用真实迁移器写入历史并关闭连接，再交给子进程打开同一个数据库文件。
    const database = openDatabase(dataDir)
    try {
      runMigrations(database, futureRelease)
    } finally {
      database.sqlite.close()
    }

    const port = await findPort()
    const server = launchServer(dataDir, port)
    try {
      const result = await server.waitForExit()
      assert.ok(result.code !== null && result.code > 0, server.output())
      assert.equal(result.signal, null, server.output())
    } finally {
      await server.cleanup()
    }
  }
)

/** 用两个真实连接验证外键约束、事务回滚和写锁释放后的恢复。 */
test('SQLite 拒绝违反外键的写入并回滚事务，释放锁后恢复写入', async (t) => {
  const directory = await makeTempDirectory(t)
  const primary = openDatabase(directory)
  const secondary = openDatabase(directory)
  // 两个连接共用同一份数据库，交给测试结束钩子统一关闭。
  t.after(() => {
    secondary.sqlite.close()
    primary.sqlite.close()
  })

  primary.sqlite.exec(`
    CREATE TABLE parent (id INTEGER PRIMARY KEY);
    CREATE TABLE child (parent_id INTEGER NOT NULL REFERENCES parent(id));
  `)
  // 先插入合法父记录，再引用不存在的父键，让断言能检查事务是否一并回滚首次写入。
  const insert = primary.sqlite.transaction(() => {
    primary.sqlite.exec('INSERT INTO parent VALUES (1)')
    primary.sqlite.exec('INSERT INTO child VALUES (2)')
  })
  assert.throws(insert, { code: 'SQLITE_CONSTRAINT_FOREIGNKEY' })
  assert.deepEqual(primary.sqlite.prepare('SELECT id FROM parent').all(), [])

  // 两个真实连接争用同一数据库，驱动在有界等待后抛出 SQLITE_BUSY。
  primary.sqlite.exec('BEGIN IMMEDIATE')
  try {
    assert.throws(
      () => secondary.sqlite.exec('INSERT INTO parent VALUES (1)'),
      {
        code: 'SQLITE_BUSY'
      }
    )
  } finally {
    // 即使锁争用断言失败，也先释放主连接上的写锁。
    primary.sqlite.exec('ROLLBACK')
  }
  secondary.sqlite.exec('INSERT INTO parent VALUES (1)')
  assert.deepEqual(primary.sqlite.prepare('SELECT id FROM parent').all(), [
    { id: 1 }
  ])
})
