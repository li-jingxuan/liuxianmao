import assert from 'node:assert/strict'
import { getEventListeners } from 'node:events'
import { test } from 'node:test'
import { setImmediate } from 'node:timers/promises'
import { ModelQueue } from '../dist/image-to-lxmscore/model-queue.js'

// 用单独的闸门控制每个底层调用，不使用真实网络或依赖机器速度判断是否已出队。
function fixture() {
  const queue = new ModelQueue()
  const calls: number[] = []
  const jobs = Array.from({ length: 50 }, (_, id) => {
    const controller = new AbortController()
    const gate = Promise.withResolvers<void>()
    const result = queue.run(controller.signal, Date.now() + 3_600_000, () => {
      calls.push(id)
      return gate.promise
    })
    return { controller, gate, result }
  })
  const finish = async () => {
    for (const { gate } of jobs) gate.resolve()
    await Promise.allSettled(jobs.map(({ result }) => result))
    for (const { controller } of jobs)
      assert.equal(getEventListeners(controller.signal, 'abort').length, 0)
  }
  return { jobs, calls, finish, queue }
}

test('50 个调用仅 30 个在途，逆序结束后按 FIFO 逐个补位', async () => {
  const { jobs, calls, finish } = fixture()
  const order = jobs.map((_, id) => id)
  assert.deepEqual(calls, order.slice(0, 30))
  for (let i = 0; i < 20; i++) {
    jobs[29 - i].gate.resolve()
    await setImmediate()
    assert.deepEqual(calls, order.slice(0, 31 + i))
  }
  await finish()
})

test('取消等待项立即移除，在途取消仅结束外层等待，迟到成功或拒绝均只归还一次', async () => {
  const { jobs, calls, finish } = fixture()
  for (const id of [30, 32, 0, 1]) {
    jobs[id].controller.abort()
    await assert.rejects(jobs[id].result, { name: 'AbortError' })
  }
  assert.equal(calls.length, 30)
  jobs[0].gate.resolve()
  await setImmediate()
  assert.deepEqual(calls.slice(30), [31])
  jobs[1].gate.reject(new Error('迟到异常'))
  await setImmediate()
  assert.deepEqual(calls.slice(30), [31, 33])
  await finish()
  assert.equal(calls.length, 48)
})

test('计时器尚未触发时按截止点拒绝出队和迟到结果，不阻塞仍有效的后续项', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] })
  const { jobs, calls, queue, finish } = fixture()
  const signal = new AbortController().signal
  const valid = queue.run(signal, 3_600_001, async () => '仍有效')
  const expired = { code: 'RECOGNITION_TIMEOUT' }
  const checks = jobs.map(({ result }) => assert.rejects(result, expired))
  t.mock.timers.tick(3_600_000)
  jobs[0].gate.resolve()
  assert.equal(await valid, '仍有效')
  assert.equal(calls.length, 30)
  await assert.rejects(
    queue.run(signal, Date.now(), async () => assert.fail()),
    expired
  )
  await finish()
  await Promise.all(checks)
})
