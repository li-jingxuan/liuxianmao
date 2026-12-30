import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { mkdtemp, rm, writeFile, mkdir, readFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { setImmediate } from 'node:timers/promises'
import { SqliteSaver } from '@langchain/langgraph-checkpoint-sqlite'
import { readConfig } from '../dist/config.js'
import { openDatabase } from '../dist/db/connection.js'
import { runMigrations } from '../dist/db/migrate.js'
import { createApp } from '../dist/server.js'
import { ModelQueue } from '../dist/image-to-lxmscore/model-queue.js'
import {
  createAudioRuntime,
  lockDirectory
} from '../dist/audio-to-lxmscore/runner.js'
import { selection, jobStore } from '../dist/audio-to-lxmscore/jobs.js'
import { assemble, windows } from '../dist/audio-to-lxmscore/analysis.js'
import { admission, workflow } from '../dist/audio-to-lxmscore/workflow.js'
import {
  CallJournal,
  readUncertainCall
} from '../dist/audio-to-lxmscore/call-journal.js'
import {
  audioChannel,
  chatRecognizer,
  wavWindow,
  UnexecutedAudioRequest
} from '../dist/audio-to-lxmscore/model.js'
import type { AudioChannel } from '../src/audio-to-lxmscore/model.ts'
import type { Job } from '../src/audio-to-lxmscore/jobs.ts'

// 全零主数据构成无声 Layer III 帧，测试不发送真实录音，也不连接任何外部模型。
function silence(frames = 100) {
  const frame = Buffer.alloc(417)
  frame.writeUInt32BE(0xfffb9000)
  return Buffer.concat(Array(frames).fill(frame))
}
test('文件上限允许 30 MiB，超过一字节拒绝且不预占', async (t) => {
  const { post, request } = await api(t)
  const file = Buffer.alloc(30 * 1024 * 1024 + 1)
  // 使用未开通渠道检查上传层边界：恰好到上限应进入准入检查，越界须先在上传阶段拒绝。
  assert.equal((await post(payload(), file.subarray(0, -1))).status, 503)
  assert.equal((await post(payload(), file)).status, 413)
  assert.equal((await (await request()).json()).data.quota.reservedSeconds, 0)
})
test('第二窗派发前停机，换代重连原线程只发送剩余窗', async (t) => {
  const { dir, db, close } = await fixture()
  const saver = SqliteSaver.fromConnString(join(dir, 'resume.sqlite'))
  t.after(async () => {
    saver.db.close()
    await close()
  })
  const store = jobStore(db),
    data = { ...payload(), maxSeconds: 32, range: { startMs: 0, endMs: 32000 } }
  store.accept(
    'owner',
    randomUUID(),
    data.jobId,
    selection({ sampleRate: 44100, validFrames: 1300 * 1152 }, data),
    true,
    () => {}
  )
  const row = store.claim()!
  const path = join(dir, 'source.mp3')
  await writeFile(path, silence(1300))
  await writeFile(
    join(dir, 'calls.jsonl'),
    JSON.stringify(await admission(path, channel.identity)) + '\n'
  )
  const calls: number[] = []
  const model: AudioChannel = {
    ...channel,
    async recognize(...args) {
      calls.push(args[1].windowId)
      return channel.recognize(...args)
    }
  }
  const invoke = (version: number, stage: () => void) =>
    workflow(
      { ...row, run_version: version },
      dir,
      saver,
      model,
      new ModelQueue(),
      new AbortController().signal,
      stage
    )
  let stages = 0
  await assert.rejects(
    invoke(1, () => {
      if (++stages === 2) throw new Error('停机')
    }),
    /停机/
  )
  assert.deepEqual(calls, [0])
  const result = await invoke(2, () => {})
  assert.deepEqual(calls, [0, 1])
  assert.equal(result.analysis.melody.length, 2)
  await saver.deleteThread(row.id)
  for (const name of ['checkpoints', 'writes'])
    assert.equal(
      saver.db.prepare(`SELECT 1 FROM ${name} WHERE thread_id=?`).get(row.id),
      undefined
    )
})
test(
  '600 秒整首无声 MP3 实际解码并分 20 窗，重叠上下文不重复计秒',
  { timeout: 30000 },
  async (t) => {
    const frame = Buffer.alloc(96)
    frame.writeUInt32BE(0xfffb1400)
    const calls: number[] = []
    const { post, request } = await api(t, {
      ...channel,
      async recognize(...args) {
        calls.push((args[0].length - 44) / 2 / args[2])
        return channel.recognize(...args)
      }
    })
    const data = { ...payload(), range: undefined, maxSeconds: 600 }
    const file = Buffer.concat(Array(25000).fill(frame))
    assert.equal((await post(data, Buffer.concat([file, frame]))).status, 422)
    const response = await post(data, file)
    assert.equal(response.status, 202)
    assert.equal((await response.json()).data.quota.reservedSeconds, 600)
    const events = await request(`/${data.jobId}/events`)
    assert.match(await events.text(), /"status":"succeeded"/)
    assert.equal(calls.length, 20)
    assert.equal(
      calls.reduce((total, n) => total + n, 0),
      676
    )
    assert.equal((await (await request()).json()).data.quota.usedSeconds, 600)
  }
)
const payload = () => ({
  jobId: randomUUID(),
  consent: { accepted: true as const },
  maxSeconds: 2,
  range: { startMs: 500, endMs: 2500 }
})
const channel: AudioChannel = {
  identity: 'mock',
  notice: '测试',
  budget: 24,
  maxCostPerCall: 1,
  async recognize(wav, w, rate) {
    assert.equal(wav.length, 44 + (w.right - w.left) * 2)
    assert.equal(wav.subarray(44).some(Boolean), false)
    const startMs = ((w.start - w.left) * 1000) / rate,
      endMs = ((w.end - w.left) * 1000) / rate
    return {
      inputTokens: 1,
      outputTokens: 1,
      answer: {
        windowId: w.windowId,
        complete: true,
        bpm: 120,
        meter: '4/4',
        tonic: 'D',
        mode: 'major',
        downbeatsMs: Array.from(
          { length: Math.ceil((endMs - startMs) / 2000) },
          (_, i) => startMs + i * 2000
        ),
        sections: [{ startMs, endMs, role: 'verse', vocals: true }],
        notes: [
          {
            startMs,
            endMs: startMs + 500,
            midi: 62,
            voice: 'lead',
            continued: false,
            continues: false,
            alternatives: []
          }
        ],
        chords: []
      }
    }
  }
}
test('Chat 适配器只发送重编码 WAV；未知费用和异常结束不隐式重试', async (t) => {
  const w = {
    windowId: 0,
    left: 22050,
    right: 110250,
    start: 22050,
    end: 110250
  }
  const wav = wavWindow(Buffer.alloc(176400), w, 44100, w.left)
  const expected = await channel.recognize(
    wav,
    w,
    44100,
    new AbortController().signal,
    false
  )
  let count = 0
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    count++
    assert.equal(String(url), 'https://mock.invalid/v1/chat/completions')
    assert.equal(init.redirect, 'error')
    const body = JSON.parse(String(init.body))
    const part = body.messages[0].content[1]
    assert.equal(part.type, 'input_audio')
    assert.equal(part.input_audio.format, 'wav')
    assert.deepEqual(Buffer.from(part.input_audio.data, 'base64'), wav)
    return Response.json({
      id: 'mock',
      created: 1,
      model: 'mock',
      object: 'chat.completion',
      usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
      choices: [
        {
          index: 0,
          finish_reason: count === 1 ? 'stop' : 'length',
          message: {
            role: 'assistant',
            content: JSON.stringify(expected.answer)
          }
        }
      ]
    })
  })
  const recognize = chatRecognizer('unused', 'mock', 'https://mock.invalid/v1')
  const invoke = () =>
    recognize(wav, w, 44100, new AbortController().signal, false)
  assert.deepEqual((await invoke()).answer, expected.answer)
  await assert.rejects(invoke())
  assert.equal(count, 2)
})
async function fixture() {
  const dir = await mkdtemp(join(tmpdir(), 'lxm-audio-'))
  const database = openDatabase(dir)
  runMigrations(database)
  const db = database.sqlite
  db.exec(
    `INSERT INTO auth_users(id,phone,created_at,updated_at,last_login_at) VALUES ('owner','1',0,0,0),('other','2',0,0,0)`
  )
  return {
    dir,
    db,
    close: async () => {
      db.close()
      await rm(dir, { recursive: true, force: true })
    }
  }
}
test('按北京受理日计量，截止毫秒禁止发布，失败和超时释放预占', async (t) => {
  const { db, close } = await fixture()
  t.after(close)
  t.mock.timers.enable({
    apis: ['Date'],
    now: Date.parse('2026-12-24T15:59:59Z')
  })
  const store = jobStore(db)
  const data = payload()
  const range = selection({ sampleRate: 44100, validFrames: 115200 }, data)
  store.accept('owner', randomUUID(), data.jobId, range, true, () => {})
  const row = store.claim()!
  assert.equal(store.quota('owner').reservedSeconds, 2)
  t.mock.timers.tick(1000)
  assert.equal(store.quota('owner').reservedSeconds, 0)
  assert.throws(
    () =>
      store.accept('owner', randomUUID(), randomUUID(), range, true, () => {}),
    { code: 'AUDIO_ACTIVE_JOB' }
  )
  store.stage(row, 'validating')
  t.mock.timers.tick(3599000)
  assert.equal(store.finish(row, 100), false)
  assert.equal(store.get('owner', data.jobId).status, 'timed_out')
  store.accept('owner', randomUUID(), randomUUID(), range, true, () => {})
  assert.equal(store.finish(store.claim()!, 'AUDIO_INCOMPLETE'), true)
  assert.equal(store.quota('owner').remainingSeconds, 600)
})
test('仅明确未执行时再申请一次，模型没有主旋律时失败且释放余额', async (t) => {
  let attempts = 0
  const { post, request } = await api(t, {
    ...channel,
    async recognize(...args) {
      attempts++
      if (attempts === 1) throw new UnexecutedAudioRequest()
      const result = await channel.recognize(...args)
      result.answer.notes = []
      return result
    }
  })
  const data = payload()
  assert.equal((await post(data)).status, 202)
  const events = await request(`/${data.jobId}/events`)
  assert.match(await events.text(), /AUDIO_INCOMPLETE/)
  assert.equal(attempts, 2)
  assert.equal(
    (await (await request()).json()).data.quota.remainingSeconds,
    600
  )
})
async function api(t: TestContext, model?: AudioChannel) {
  const { db, dir, close } = await fixture()
  const stop = new AbortController()
  const logger = { write() {} }
  const audio = await createAudioRuntime(
    dir,
    db,
    new ModelQueue(),
    logger,
    stop.signal,
    model
  )
  const app = createApp({
    audio,
    logger,
    isAccepting: () => true,
    checkDatabase() {},
    localAuth: true,
    auth: { session: (id: string) => ({ user: { id } }) }
  })
  const server = app.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(async () => {
    stop.abort()
    server.closeAllConnections()
    server.close()
    await audio.close()
    await close()
  })
  const url = `http://127.0.0.1:${server.address().port}/api/audio-recognition/jobs`
  const request = (path = '', init: RequestInit = {}, user = 'owner') =>
    fetch(url + path, {
      ...init,
      headers: { cookie: `lxm-dev=${user}`, ...init.headers }
    })
  function post(data: unknown, file = silence()) {
    const body = new FormData()
    body.append('audio', new Blob([file]), 'private.mp3')
    body.append('request', JSON.stringify(data))
    return request('', { method: 'POST', body })
  }
  return { audio, request, post }
}
// 从真实 POST 走到详情取件，检查写入的谱面和用户看到的层状态；仅检查模型对象会漏掉编配丢失。
for (const { qualities, layer, expected } of [
  { qualities: ['maj'], layer: 'available', expected: ['major'] },
  { qualities: ['7(b9)'], layer: 'unavailable', expected: [] },
  { qualities: ['maj', 'notSupported'], layer: 'partial', expected: ['major'] }
]) {
  test(`和弦 ${qualities.join('、')} 取件标记 ${layer}，主线照常交付且只结算一次`, async (t) => {
    let calls = 0
    const { post, request } = await api(t, {
      ...channel,
      async recognize(...args) {
        calls++
        const result = await channel.recognize(...args)
        result.answer.chords = qualities.map((quality, index) => ({
          startMs: (index * 2000) / qualities.length,
          endMs: ((index + 1) * 2000) / qualities.length,
          root: 'D',
          bass: 'D',
          quality
        }))
        return result
      }
    })
    const data = payload()
    const path = `/${data.jobId}`
    assert.equal((await post(data)).status, 202)
    const events = await request(path + '/events')
    assert.match(await events.text(), /"status":"succeeded"/)
    const response = await request(path)
    assert.equal(response.status, 200)
    const { job, quota } = (await response.json()).data
    const { analysis, issues, baseLxmText, bindings } = job.result
    assert.equal(analysis.layers.chords, layer)
    assert.deepEqual(
      analysis.chords.map((c: { quality: string }) => c.quality),
      expected
    )
    assert.equal(
      issues.filter((q: { kind: string }) => q.kind === 'layer').length,
      layer === 'available' ? 0 : 1
    )
    const track = JSON.parse(baseLxmText).score.tracks[0]
    const symbols = track.measures[0].chordSymbols
    assert.equal(symbols.length, expected.length)
    // 默认智能指法可能夹二品用 C 表达原调 D；不能把识别的实音直接当成指法名。
    if (expected.length)
      assert.equal(symbols[0].chord.name, track.capo === 2 ? 'C' : 'D')
    assert.ok(bindings.length)
    assert.equal(job.billing, 'charged')
    assert.equal(quota.remainingSeconds, 598)
    const again = (await (await request(path)).json()).data
    assert.deepEqual(again.job.result, job.result)
    assert.equal(again.quota.usedSeconds, 2)
    assert.equal(calls, 1)
  })
}
const audioEnv = {
  MODEL: 'gpt-6.3-astra',
  API_BASE_URL: 'https://api.kbsfdxc.com/coding/v1/',
  AUDIO_RECOGNITION_ENABLED: 'true'
}

// 与启动入口走同一配置解析和渠道选择；仅检查准入和提示，绝不派发给测试网关。
function configuredChannel(
  env: Parameters<typeof readConfig>[0] = audioEnv,
  args = ['--dev'],
  key?: string
) {
  const { modelId, apiBaseUrl, audioRecognition } = readConfig(env, args)
  return audioChannel(key, modelId, apiBaseUrl, audioRecognition)
}

test('音频开关仅在明确启用的回环开发模式允许已测组合提交', async (t) => {
  const local = configuredChannel(audioEnv, ['--dev'], 'unused')
  assert.ok(local)
  const { audio, request } = await api(t, local)
  const { policy } = (await (await request()).json()).data
  assert.equal(policy.canSubmit, true)
  assert.match(policy.notice, /第三方留存规则和单价尚未核实/)
  assert.match(policy.notice, /有权发送给第三方测试/)
  audio.store.checkNew('owner', randomUUID(), policy.canSubmit)
})

test('音频开关缺省、关闭、缺凭据或网关和模型不匹配时禁用', () => {
  const dev = (env: Parameters<typeof readConfig>[0]) =>
    configuredChannel(env, ['--dev'], 'unused')
  for (const value of [undefined, '', 'false', '1', 'yes', 'TRUE']) {
    const env = { ...audioEnv, AUDIO_RECOGNITION_ENABLED: value }
    assert.equal(readConfig(env, ['--dev']).audioRecognition, 'off')
    assert.equal(dev(env), undefined)
  }
  for (const key of [undefined, '', '  '])
    assert.equal(configuredChannel(audioEnv, ['--dev'], key), undefined)
  assert.equal(dev({ ...audioEnv, MODEL: 'other' }), undefined)
  for (const base of [
    'https://api.kbsfdxc.com/v1',
    'https://api.kbsfdxc.com/coding/v1/extra',
    'https://api.kbsfdxc.com.invalid/coding/v1'
  ])
    assert.equal(dev({ ...audioEnv, API_BASE_URL: base }), undefined)
})

test('音频开关不能让普通启动、容器或生产环境使用本地测试渠道', () => {
  for (const args of [[], ['--container'], ['--dev']]) {
    const env = {
      ...audioEnv,
      DATA_DIR: tmpdir(),
      NODE_ENV: args.includes('--dev') ? 'production' : 'development'
    }
    assert.equal(readConfig(env, args).audioRecognition, 'verified')
    assert.equal(configuredChannel(env, args, 'unused'), undefined)
  }
})

test('本地音频单价未知时保留对账凭据，20 窗不能额外补发', async (t) => {
  const local = configuredChannel(audioEnv, ['--dev'], 'unused')
  assert.ok(local)
  const dir = await mkdtemp(join(tmpdir(), 'lxm-audio-limit-'))
  t.after(() => rm(dir, { recursive: true, force: true }))
  const input = { identity: local.identity, fileSha256: 'test', version: 1 }
  await writeFile(join(dir, 'calls.jsonl'), JSON.stringify(input) + '\n')
  const journal = new CallJournal({
    dir,
    input,
    channel: local,
    signature: 'test',
    windowCount: 20,
    runVersion: 1
  })
  const first = journal.prepare('listen', {
    windowId: 0,
    left: 0,
    start: 0,
    right: 32,
    end: 30
  })
  first.begin(Date.now() + 1000)
  assert.equal((await readUncertainCall(dir))?.maxCost, null)
  assert.equal(first.canRetry(), false)
})

test('未验证渠道拒收，额外参数、未确认和非本人访问分别拒绝', async (t) => {
  assert.equal(
    audioChannel('key', 'unused', 'https://invalid.example', 'verified'),
    undefined
  )
  const { post, request } = await api(t)
  const data = payload()
  assert.equal((await post(data)).status, 503)
  assert.equal((await post({ ...data, lyrics: true })).status, 422)
  assert.equal(
    (await post({ ...data, consent: { accepted: false } })).status,
    422
  )
  assert.equal((await request('/' + data.jobId)).status, 404)
  assert.equal((await request('', {}, '')).status, 401)
  const result = (await (await request()).json()).data
  assert.equal(result.policy.canSubmit, false)
  assert.equal(result.quota.remainingSeconds, 600)
})
test(
  '真实无声文件上传、SSE 重订、单次结算、取件复核、删除不退款',
  { timeout: 15000 },
  async (t) => {
    const gate = Promise.withResolvers<void>()
    let calls = 0
    const { audio, post, request } = await api(t, {
      ...channel,
      async recognize(...args) {
        calls++
        assert.equal(args[1].left, 22050)
        assert.equal(args[1].right, 110250)
        await gate.promise
        return channel.recognize(...args)
      }
    })
    const data = payload(),
      path = '/' + data.jobId
    assert.equal((await post(data, Buffer.from('bad'))).status, 415)
    const accepted = await post(data)
    assert.equal(accepted.status, 202)
    assert.equal((await accepted.json()).data.quota.reservedSeconds, 2)
    assert.equal((await post(data)).status, 409)
    assert.equal((await request(path, {}, 'other')).status, 404)
    assert.equal(
      (
        await request(path + '?ifState=active', {
          method: 'DELETE',
          headers: { Origin: 'https://example.org' }
        })
      ).status,
      403
    )
    const stream = await request(path + '/events')
    assert.match(stream.headers.get('content-type')!, /event-stream/)
    await stream.body!.cancel()
    const again = await request(path + '/events')
    gate.resolve()
    const events = await again.text()
    assert.match(events, /event: snapshot/)
    assert.match(events, /"status":"succeeded"/)
    const response = await request(path)
    assert.equal(response.status, 200)
    const result = (await response.json()).data
    assert.equal(result.quota.usedSeconds, 2)
    assert.equal(result.job.result.analysis.source.startFrame, 22050)
    assert.equal(calls, 1)
    assert.equal(
      (await request(path + '?ifState=active', { method: 'DELETE' })).status,
      409
    )
    const row = audio.store.get('owner', data.jobId)
    await writeFile(join(audio.folder(row.id), 'result-1.json'), '{}')
    assert.equal((await request(path)).status, 503)
    assert.equal(
      (await request(path + '?ifState=finished', { method: 'DELETE' })).status,
      204
    )
    assert.equal((await request(path)).status, 410)
    assert.equal((await post(data)).status, 410)
    assert.equal((await (await request()).json()).data.quota.usedSeconds, 2)
  }
)
test('取消先提交会撤销取件、释放额度，迟到调用不得发布', async (t) => {
  const started = Promise.withResolvers<void>(),
    gate = Promise.withResolvers<void>()
  const { post, request } = await api(t, {
    ...channel,
    async recognize(...args) {
      started.resolve()
      await gate.promise
      return channel.recognize(...args)
    }
  })
  const data = payload(),
    path = '/' + data.jobId
  assert.equal((await post(data)).status, 202)
  await started.promise
  assert.equal(
    (await request(path + '?ifState=active', { method: 'DELETE' })).status,
    204
  )
  gate.resolve()
  assert.equal((await request(path)).status, 410)
  assert.equal(
    (await (await request()).json()).data.quota.remainingSeconds,
    600
  )
})
test('整首 600 秒覆盖、帧边界与主线缺漏拒绝', () => {
  const source = {
    sampleRate: 44100,
    validFrames: 600 * 44100,
    startFrame: 0,
    endFrame: 600 * 44100,
    fileSha256: '0'.repeat(64)
  }
  const plan = windows(source)
  assert.equal(plan.length, 20)
  assert.equal(
    plan.reduce((n, w) => n + w.right - w.left, 0),
    676 * 44100
  )
  assert.throws(() =>
    selection({ ...source, validFrames: source.validFrames + 1 }, payload())
  )
  assert.throws(() => assemble(source, []))
})
test('补发前停机：换代沿用首次截止，两次明确未执行后不再派发', async (t) => {
  const { dir, db, close } = await fixture()
  const saver = SqliteSaver.fromConnString(join(dir, 'retry.sqlite'))
  t.after(async () => {
    saver.db.close()
    await close()
  })
  const store = jobStore(db)
  const data = payload()
  store.accept(
    'owner',
    randomUUID(),
    data.jobId,
    selection({ sampleRate: 44100, validFrames: 115200 }, data),
    true,
    () => {}
  )
  const row = store.claim()!
  const path = join(dir, 'source.mp3')
  const file = join(dir, 'calls.jsonl')
  await writeFile(path, silence())
  await writeFile(
    file,
    JSON.stringify(await admission(path, channel.identity)) + '\n'
  )
  let calls = 0
  const model: AudioChannel = {
    ...channel,
    async recognize() {
      calls++
      throw new UnexecutedAudioRequest('明确未执行')
    }
  }
  // 第一次退避已结束，但第二次 pending 尚未落盘。新进程只能接着补发，
  // 不能把自己的 run_version 当成新请求，重新获得两次尝试或延长截止。
  let stages = 0
  const invoke = () =>
    workflow(
      row,
      dir,
      saver,
      model,
      new ModelQueue(),
      new AbortController().signal,
      () => {
        if (++stages === 2) throw new Error('补发前停机')
      }
    )
  await assert.rejects(invoke(), /补发前停机/)
  assert.equal(calls, 1)
  row.run_version++
  await assert.rejects(invoke(), /明确未执行/)
  row.run_version++
  await assert.rejects(invoke(), /AUDIO_CALL_UNKNOWN/)
  assert.equal(calls, 2)
  const records = (await readFile(file, 'utf8'))
    .trim()
    .split('\n')
    .slice(1)
    .map((line) => JSON.parse(line))
  assert.deepEqual(
    records.map((r) => r.status),
    ['pending', 'unsent', 'pending', 'unsent']
  )
  assert.equal(records[2].deadline, records[0].deadline)
  assert.equal(records[2].attempt, 2)
})
test('独占锁、恢复代次、已完成图复用和未知调用不重发', async (t) => {
  const { dir, db, close } = await fixture()
  const lock = lockDirectory(dir)
  const saver = SqliteSaver.fromConnString(join(dir, 'test.sqlite'))
  t.after(async () => {
    lock.close()
    saver.db.close()
    await close()
  })
  assert.throws(() => lockDirectory(dir))
  const store = jobStore(db)
  const data = payload(),
    id = randomUUID()
  store.accept(
    'owner',
    id,
    data.jobId,
    selection({ sampleRate: 44100, validFrames: 115200 }, data),
    true,
    () => {}
  )
  const row: Job = store.claim()!
  const folder = join(dir, 'test')
  await mkdir(folder)
  await writeFile(join(folder, 'source.mp3'), silence())
  const file = join(folder, 'calls.jsonl')
  await writeFile(
    file,
    JSON.stringify(
      await admission(join(folder, 'source.mp3'), channel.identity)
    ) + '\n'
  )
  let calls = 0
  const legacyChannel: AudioChannel = {
    ...channel,
    async recognize(...args) {
      calls++
      const result = await channel.recognize(...args)
      result.answer.chords = [
        { startMs: 0, endMs: 2000, root: 'D', bass: 'D', quality: 'maj' }
      ]
      return result
    }
  }
  const invoke = () =>
    workflow(
      row,
      folder,
      saver,
      legacyChannel,
      new ModelQueue(),
      new AbortController().signal,
      () => {}
    )
  const first = await invoke()
  row.run_version++
  assert.deepEqual(await invoke(), first)
  // 模拟升级前已汇合的最终分析：节点原答和回执保持不变，只有最终和弦还未归一化。
  const getTuple = saver.getTuple.bind(saver)
  const old = t.mock.method(
    saver,
    'getTuple',
    async (config: Parameters<typeof getTuple>[0]) => {
      const tuple = await getTuple(config)
      const final = tuple?.checkpoint.channel_values.final as
        typeof first | undefined
      if (final) final.analysis.chords[0].quality = 'maj'
      return tuple
    }
  )
  assert.equal((await invoke()).analysis.chords[0].quality, 'major')
  old.mock.restore()
  assert.equal(store.finish(row, 100), false)
  const records = (await readFile(file, 'utf8')).trim().split('\n')
  assert.equal(records.length, 3)
  // 保留真实检查点，只破坏对应的日志。即使图已完成也必须逐窗核验回执，
  // 不能因已有 final 而放行，也不能在核验失败后重新请求模型。
  const [header, pending, complete] = records
  const receipt = JSON.parse(complete)
  for (const invalid of [
    records.join('\n'),
    `${header}\n${pending}\n{\n`,
    `${header}\n${complete}\n`,
    ...[
      { id: randomUUID() },
      { digest: 'invalid' },
      { signature: 'invalid' }
    ].map(
      (change) =>
        `${header}\n${pending}\n${JSON.stringify({ ...receipt, ...change })}\n`
    )
  ]) {
    await writeFile(file, invalid)
    await assert.rejects(invoke(), /AUDIO_CALL_UNKNOWN/)
  }
  // 反过来，丢失检查点后，无论有无完成回执都不能把旧任务当新单执行。
  await saver.deleteThread(row.id)
  await writeFile(file, records.join('\n') + '\n')
  await assert.rejects(invoke(), /AUDIO_CALL_UNKNOWN/)
  await writeFile(file, records.slice(0, 2).join('\n') + '\n')
  await assert.rejects(invoke(), /AUDIO_CALL_UNKNOWN/)
  assert.equal(calls, 1)
})
test('共享 FIFO：音频满时图片可先用空位，忽略中止仍占用名额', async () => {
  const queue = new ModelQueue(),
    gate = Promise.withResolvers<void>(),
    stop = new AbortController()
  const seen: number[] = []
  const jobs = Array.from({ length: 32 }, (_, i) =>
    queue.run(
      i === 0 ? stop.signal : new AbortController().signal,
      Date.now() + 5000,
      async () => {
        seen.push(i)
        await gate.promise
      },
      i < 3
    )
  )
  assert.equal(seen.length, 30)
  assert.equal(seen.includes(2), false)
  stop.abort()
  await assert.rejects(jobs[0])
  await setImmediate()
  assert.equal(seen.length, 30)
  gate.resolve()
  await Promise.allSettled(jobs)
  assert.deepEqual(seen.slice(-2), [2, 31])
})

// 首窗无疑点，后两窗各有一个候选。通过渠道调用和交付结果验证只复核第一处疑点所在窗。
for (const scenario of [
  { name: '采纳原候选中消除疑点的音高', accepted: true },
  { name: '拒绝候选以外的音高', midi: 65 },
  { name: '拒绝改变原音时值', extraMs: 100 },
  { name: '预算仅够首轮时跳过复核', budget: 3, reviews: [] },
  {
    name: '明确未执行，补发一次仍未执行则保留初稿',
    unsent: true,
    reviews: [1, 1]
  },
  { name: '已发送但结果未知，停止交付且不补发', unknown: true }
]) {
  test(`疑点窗复核：${scenario.name}`, async (t) => {
    const { dir, db, close } = await fixture()
    const saver = SqliteSaver.fromConnString(join(dir, 'review.sqlite'))
    t.after(async () => {
      saver.db.close()
      await close()
    })
    const store = jobStore(db)
    const data = {
      ...payload(),
      maxSeconds: 62,
      range: { startMs: 0, endMs: 62000 }
    }
    store.accept(
      'owner',
      randomUUID(),
      data.jobId,
      selection({ sampleRate: 44100, validFrames: 2400 * 1152 }, data),
      true,
      () => {}
    )
    const path = join(dir, 'source.mp3')
    await writeFile(path, silence(2400))
    await writeFile(
      join(dir, 'calls.jsonl'),
      JSON.stringify(await admission(path, channel.identity)) + '\n'
    )
    const calls: string[] = []
    const model: AudioChannel = {
      ...channel,
      budget: scenario.budget ?? channel.budget,
      async recognize(...args) {
        const { windowId } = args[1]
        const review = args[4]
        calls.push(`${review ? '复核' : '首轮'}${windowId}`)
        const result = await channel.recognize(...args)
        const note = result.answer.notes[0]
        if (review) {
          if (scenario.unsent) throw new UnexecutedAudioRequest()
          if (scenario.unknown) throw new Error('发送后断连')
          // 复核答复都消除了候选；即使疑点变少，越界改音或改时值也不能覆盖初稿。
          note.midi = scenario.midi ?? 64
          note.endMs += scenario.extraMs ?? 0
        } else if (windowId > 0) note.alternatives = [64]
        return result
      }
    }
    const result = workflow(
      store.claim()!,
      dir,
      saver,
      model,
      new ModelQueue(),
      new AbortController().signal,
      () => {}
    )
    if (scenario.unknown) await assert.rejects(result, /AUDIO_CALL_UNKNOWN/)
    else {
      const { analysis, issues } = await result
      assert.deepEqual(
        analysis.melody.map((n) => n.soundingMidi),
        [62, scenario.accepted ? 64 : 62, 62]
      )
      const note = analysis.melody[1]
      assert.equal(note.endFrame - note.startFrame, 44100 / 2)
      assert.deepEqual(
        issues.filter((q) => q.kind === 'pitch').map((q) => q.startFrame),
        scenario.accepted ? [60 * 44100] : [30 * 44100, 60 * 44100]
      )
    }
    assert.deepEqual(calls, [
      '首轮0',
      '首轮1',
      '首轮2',
      ...(scenario.reviews ?? [1]).map((id) => `复核${id}`)
    ])
  })
}
