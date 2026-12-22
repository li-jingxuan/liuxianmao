import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { openDatabase } from '../dist/db/connection.js'
import { runMigrations } from '../dist/db/migrate.js'
import {
  createRecognitionQuota,
  settleRecognition
} from '../dist/image-to-lxmscore/quota.js'

const key = 'quota-test-key'.repeat(3)
const browserA = 'a'.repeat(32)
const browserB = 'b'.repeat(32)
const midnight = Date.parse('2026-12-16T16:00:00.000Z')
const minute = 60_000

function setup(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'recognition-quota-'))
  const database = openDatabase(root)
  const { sqlite, db } = database
  t.after(() => {
    sqlite.close()
    rmSync(root, { recursive: true, force: true })
  })
  runMigrations(database)
  sqlite.exec(`INSERT INTO auth_users (id, email, created_at, updated_at, last_login_at)
    VALUES ('alice', 'a@example.test', 1, 1, 1), ('bob', 'b@example.test', 1, 1, 1)`)
  const clock = { now: midnight - 60 * minute }
  t.mock.method(Date, 'now', () => clock.now)
  const quota = createRecognitionQuota(sqlite, key)
  function reserve(
    id: string,
    pageCount: number,
    userId = 'alice',
    fingerprint = browserA
  ) {
    return quota.reserve({
      id,
      pageCount,
      userId,
      fingerprint,
      recheckAuth() {
        assert.ok(sqlite.inTransaction)
      }
    })
  }
  function settle(id: string) {
    db.transaction((tx) => settleRecognition(tx, id))
  }
  const rows = () =>
    sqlite.prepare('SELECT * FROM recognition_requests ORDER BY id').all()
  return { sqlite, quota, reserve, settle, rows, clock }
}

test('旧版真实 SQL 升级后保留账号和成品，不补扣额度，重启只应用一次', (t) => {
  const root = mkdtempSync(join(tmpdir(), 'recognition-migration-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const old = join(root, 'old')
  mkdirSync(join(old, 'meta'), { recursive: true })
  const scripts = new URL('../drizzle/', import.meta.url)
  const journal = JSON.parse(
    readFileSync(new URL('meta/_journal.json', scripts), 'utf8')
  )
  const entries = journal.entries.slice(0, 2)
  writeFileSync(
    join(old, 'meta/_journal.json'),
    JSON.stringify({ ...journal, entries })
  )
  for (const { tag } of entries) {
    const name = `${tag}.sql`
    copyFileSync(new URL(name, scripts), join(old, name))
  }
  const initial = openDatabase(root)
  try {
    runMigrations(initial, old)
    initial.sqlite
      .exec(`INSERT INTO auth_users (id, email, created_at, updated_at, last_login_at)
      VALUES ('alice', 'a@example.test', 1, 1, 1);
      INSERT INTO img_to_lxm_artifacts VALUES ('file', 'old.lxm', 5, 1, 2)`)
  } finally {
    initial.sqlite.close()
  }
  for (let boot = 0; boot < 2; boot++) {
    const database = openDatabase(root)
    const { sqlite } = database
    try {
      runMigrations(database)
      assert.equal(
        sqlite.prepare('SELECT * FROM __drizzle_migrations').all().length,
        journal.entries.length
      )
      assert.deepEqual(sqlite.prepare('SELECT id FROM auth_users').get(), {
        id: 'alice'
      })
      assert.deepEqual(
        sqlite.prepare('SELECT id FROM img_to_lxm_artifacts').get(),
        { id: 'file' }
      )
      assert.deepEqual(
        sqlite.prepare('SELECT id FROM recognition_requests').all(),
        []
      )
      assert.deepEqual(
        sqlite
          .prepare(
            "SELECT name FROM sqlite_master WHERE type = 'index' AND name LIKE 'rr_%' ORDER BY name"
          )
          .pluck()
          .all(),
        ['rr_fingerprint_time', 'rr_user_time']
      )
    } finally {
      sqlite.close()
    }
  }
})

test('受理行的外键、指纹长度、批次张数、状态和截止时间由数据库约束', (t) => {
  const { sqlite, rows } = setup(t)
  assert.throws(() => createRecognitionQuota(sqlite, '  '), /密钥/)
  const insert = sqlite.prepare(`INSERT INTO recognition_requests
    VALUES ('id', @user, @hash, @count, @status, 1, @deadline)`)
  const valid = {
    user: 'alice',
    hash: 'a'.repeat(64),
    count: 5,
    status: 'pending',
    deadline: 2
  }
  for (const changes of [
    { user: 'missing' },
    { hash: browserA },
    { count: 0 },
    { count: 6 },
    { status: 'failed' },
    { deadline: 1 }
  ]) {
    assert.throws(
      () => insert.run({ ...valid, ...changes }),
      /constraint failed/
    )
  }
  assert.deepEqual(rows(), [])
})

test('同账号跨浏览器、同浏览器跨账号分别累积，查询取较小余量且只存当日摘要', (t) => {
  const { sqlite, quota, reserve, settle, rows } = setup(t)
  reserve('one', 5)
  settle('one')
  reserve('two', 3, 'alice', browserB)
  reserve('three', 5, 'bob')
  reserve('four', 2, 'bob')
  assert.deepEqual(quota.get('alice', browserA), {
    limit: 30,
    remaining: 18,
    resetAt: '2026-12-16T16:00:00.000Z'
  })
  assert.equal(quota.get('alice', browserB).remaining, 22)
  assert.equal(quota.get('bob', browserB).remaining, 23)
  assert.equal(quota.get('bob', browserA).remaining, 18)
  // 重新创建服务复用同一密钥，其他账号仍能读到同一浏览器的占用。
  const restarted = createRecognitionQuota(sqlite, key)
  assert.equal(restarted.get('bob', browserA).remaining, 18)
  const hash = createHmac('sha256', key)
    .update(`${midnight - 86400000}:${browserA}`)
    .digest('hex')
  assert.equal(rows().filter((row) => row.fingerprint_hash === hash).length, 3)
  assert.ok(!JSON.stringify(rows()).includes(browserA))
  quota.release('three')
  quota.release('three')
  quota.release('one')
  assert.equal(quota.get('alice', browserA).remaining, 22)
  assert.equal(rows().length, 3)
})

test('任一维度达到 30 张都拒绝新预占，拒绝不影响其他账号在不同浏览器识谱', (t) => {
  const { reserve, settle, rows } = setup(t)
  for (let i = 0; i < 6; i++) {
    reserve(String(i), 5)
    settle(String(i))
  }
  const insufficient = { status: 429, code: 'QUOTA_INSUFFICIENT' }
  assert.throws(() => reserve('account', 1, 'alice', browserB), insufficient)
  assert.throws(() => reserve('browser', 1, 'bob', browserA), insufficient)
  assert.equal(rows().length, 6)
  reserve('independent', 5, 'bob', browserB)
})

test('到达 60 分钟即释放占用，迟到或重复结算均失败，清理不影响当天成功记录', (t) => {
  const { clock, quota, reserve, settle, rows } = setup(t)
  // 保证到期前后仍在同一北京时间自然日，跨零点结算由下一用例独立验证。
  clock.now = midnight - 120 * minute
  reserve('success', 2)
  settle('success')
  const deadline = reserve('pending', 5)
  assert.equal(deadline, clock.now + 3_600_000)
  clock.now = deadline - 1
  assert.equal(quota.get('alice', browserA).remaining, 23)
  clock.now = deadline
  assert.equal(quota.get('alice', browserA).remaining, 28)
  assert.equal(rows().length, 2)
  const expired = { code: 'RECOGNITION_TIMEOUT' }
  assert.throws(() => settle('pending'), expired)
  assert.throws(() => settle('success'), expired)
  quota.cleanup(clock.now)
  assert.deepEqual(
    rows().map((row) => row.id),
    ['success']
  )
  assert.throws(() => settle('pending'), expired)
  assert.equal(quota.get('alice', browserA).remaining, 28)
})

test('北京时间跨零点保留有效预占，次日结算归前一天，摘要逐日变化', (t) => {
  const { clock, quota, reserve, settle, rows } = setup(t)
  clock.now = midnight - minute
  reserve('yesterday', 3)
  settle('yesterday')
  reserve('cross', 5)
  assert.equal(quota.get('alice', browserA).remaining, 22)
  clock.now = midnight
  assert.deepEqual(quota.get('alice', browserA), {
    limit: 30,
    remaining: 30,
    resetAt: '2026-12-17T16:00:00.000Z'
  })
  quota.cleanup(clock.now)
  assert.deepEqual(
    rows().map((row) => row.id),
    ['cross']
  )
  reserve('today', 2)
  const [old, current] = rows()
  assert.notEqual(old.fingerprint_hash, current.fingerprint_hash)
  // 距预占已过 59 分钟，已跨过旧的时限，仍可在原归属日正常结算。
  clock.now += 58 * minute
  settle('cross')
  assert.equal(quota.get('alice', browserA).remaining, 28)
  quota.cleanup(clock.now)
  assert.deepEqual(
    rows().map((row) => row.id),
    ['today']
  )
})
