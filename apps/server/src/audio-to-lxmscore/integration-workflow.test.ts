// @env node
import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { SqliteSaver } from '@langchain/langgraph-checkpoint-sqlite'
import { decodeScoreFile } from '@liuxianmao/lxm-editor'
import { openDatabase } from '../db/connection.ts'
import { runMigrations } from '../db/migrate.ts'
import { ModelQueue } from '../model-runtime/queue.ts'
import { assemble, windows, type Answer, type Window } from './analysis.ts'
import { CallJournal } from './call-journal.ts'
import { coverageIssues } from './integration-coverage.ts'
import {
  checkedPerformance,
  compileResult,
  integratePerformance,
  validatePublishedLayer
} from './integration.ts'
import { jobStore } from './jobs.ts'
import type { AudioChannel } from './model.ts'
import { createAudioRuntime, readResult } from './runner.ts'
import { validateLayeredScore } from './tab.ts'
import { admission, workflow } from './workflow.ts'

// 无曲调测试夹具。每窗核心区有两次相同的单音，时间相对包含补听的整窗；
// 不能用前窗的补听内容证明本窗有字、也不能把休止或器乐自动当作主唱。
function joint(w: Window, rate: number) {
  const startMs = ((w.start - w.left) * 1000) / rate
  const endMs = ((w.end - w.left) * 1000) / rate
  const times = [startMs, startMs + 1000].map((at) => ({
    startMs: at,
    endMs: at + 500
  }))
  return {
    windowId: w.windowId,
    complete: true,
    bpm: 120,
    meter: '4/4',
    tonic: 'C',
    mode: 'major',
    downbeatsMs: Array.from(
      { length: (endMs - startMs) / 2000 },
      (_, i) => startMs + i * 2000
    ),
    notes: times.map((time) => ({
      ...time,
      midi: 60,
      voice: 'lead' as const,
      continued: false,
      continues: false,
      alternatives: [61]
    })),
    sections: [{ startMs, endMs, role: 'verse', vocals: true }],
    chords: [{ startMs, endMs, root: 'C', bass: 'C', quality: 'major' }],
    performance: {
      syllables: times.map((time) => ({ ...time, text: '甲' })),
      accompaniment: [
        { startMs, endMs, kind: 'pluck', midi: null, direction: null }
      ],
      techniques: []
    }
  } satisfies Answer
}

const sampleRate = 48000
const source = {
  sampleRate,
  validFrames: 32 * sampleRate,
  startFrame: 0,
  endFrame: 32 * sampleRate,
  fileSha256: 'a'.repeat(64)
}

test('主唱活动窗必须独立有字、有伴奏，不能靠前窗、补听或擦边蒙混通过', () => {
  const answers = windows(source).map((w) => joint(w, sampleRate))
  const { analysis } = assemble(source, answers)
  const [left, right] = answers
  const p = right.performance
  const attack = p.accompaniment[0]
  for (const performance of [
    { ...p, syllables: [] },
    { ...p, syllables: [{ startMs: 1700, endMs: 2150, text: '甲' }] },
    { ...p, accompaniment: [] },
    { ...p, accompaniment: [{ ...attack, startMs: 0, endMs: 2000 }] },
    { ...p, accompaniment: [{ ...attack, startMs: 0, endMs: 2001 }] }
  ]) {
    assert.throws(
      () => checkedPerformance(analysis, [left, { ...right, performance }], []),
      /AUDIO_INCOMPLETE/
    )
  }
  const partial = structuredClone(answers)
  partial[1].performance.syllables.pop()
  partial[1].performance.accompaniment[0].endMs = 2900
  const issues: ReturnType<typeof assemble>['issues'] = []
  checkedPerformance(analysis, partial, issues)
  for (const layer of ['主唱', '伴奏'])
    assert.ok(
      issues.some(
        (q) =>
          q.reason.includes(layer) &&
          q.startFrame <= 31 * sampleRate &&
          q.endFrame >= 31.5 * sampleRate
      )
    )
  const result = compileResult(
    integratePerformance(
      { analysis, issues: [] },
      partial,
      Buffer.alloc(2 * source.endFrame)
    )
  )
  assert.equal(result.analysis.schemaVersion, 2)
  assert.equal(result.compilerVersion, 'layered-1')
  const saved = {
    ...result,
    analysis: result.analysis,
    compilerVersion: result.compilerVersion
  } as const
  validatePublishedLayer(saved)
  // 删除疑点不会改变文件和声音，但会把局部空白伪装成完整识别。
  assert.throws(
    () =>
      validatePublishedLayer({
        ...saved,
        issues: saved.issues.filter((q) => !q.id.startsWith('coverage-'))
      }),
    /AUDIO_INCOMPLETE/
  )
  const empty = structuredClone(saved)
  empty.analysis.performance.accompaniment[0].endFrame = 30 * sampleRate
  assert.throws(() => validatePublishedLayer(empty), /AUDIO_INCOMPLETE/)
  // 早期试编稿未持久化缺口提示。取件兼容旧文档，补算提示，整窗无证据仍失败。
  const prior = {
    ...structuredClone(saved),
    issues: saved.issues.filter((q) => !q.id.startsWith('coverage-'))
  }
  delete prior.analysis.performance.coverageVersion
  const reread = validatePublishedLayer(prior)
  assert.deepEqual(validatePublishedLayer(reread), reread)
  assert.throws(
    () =>
      compileResult({
        analysis: { ...prior.analysis, schemaVersion: 1 },
        issues: prior.issues
      }),
    /AUDIO_INCOMPLETE/
  )
  assert.deepEqual(
    reread.issues.filter((q) => q.id.startsWith('coverage-')),
    issues
  )
  assert.equal(reread.baseLxmText, saved.baseLxmText)
  assert.ok(!prior.issues.some((q) => q.id.startsWith('coverage-')))
  prior.analysis.performance.accompaniment[0].endFrame = 30 * sampleRate
  assert.throws(() => validatePublishedLayer(prior), /AUDIO_INCOMPLETE/)
})

test('纯器乐和短尾休止不强求主唱落字或补造和声伴奏', () => {
  for (const rest of [true, false]) {
    const [left, right] = windows(source).map((w) => joint(w, sampleRate))
    const tail: Answer = {
      ...right,
      sections: [
        {
          ...right.sections[0],
          role: rest ? 'rest' : 'instrumental',
          vocals: false
        }
      ],
      notes: rest
        ? []
        : right.notes.map((n) => ({ ...n, voice: 'instrumental' })),
      chords: [],
      performance: { syllables: [], accompaniment: [], techniques: [] }
    }
    const { analysis } = assemble(source, [left, tail])
    assert.equal(
      checkedPerformance(analysis, [left, tail], []).lyrics.length,
      2
    )
  }
})

test('跨窗拖腔覆盖尾窗全部新音时只落一次字，缺音、擦边、跳音和长休止不豁免', () => {
  const [left, right] = windows(source).map((w) => joint(w, sampleRate))
  // 第一窗末字延入补听区。尾窗仍有两个独立起音，沿同一个字唱完。
  left.notes.push({ ...left.notes[0], startMs: 29500, endMs: 30000 })
  left.performance.syllables.push({ startMs: 29500, endMs: 31000, text: '乙' })
  right.notes[1].startMs = 2500
  right.notes[1].endMs = 3000
  right.performance.syllables = []
  const draft = assemble(source, [left, right])
  const aligned = checkedPerformance(draft.analysis, [left, right], [])
  const last = aligned.alignments!.at(-1)!
  assert.equal(last.noteIds.length, 3)
  assert.equal(last.lyricNoteIds.length, 1)
  assert.equal(aligned.lyrics.length, 3)
  const result = compileResult(
    integratePerformance(
      draft,
      [left, right],
      Buffer.alloc(source.endFrame * 2)
    )
  )
  assert.equal(result.analysis.schemaVersion, 2)
  assert.equal(result.compilerVersion, 'layered-1')
  validatePublishedLayer({
    ...result,
    analysis: result.analysis,
    compilerVersion: result.compilerVersion
  })
  for (const ids of [
    last.noteIds.slice(0, 2),
    last.noteIds.slice(1),
    [last.noteIds[0], last.noteIds[2], last.noteIds[1]]
  ]) {
    const copy = structuredClone(aligned)
    copy.alignments!.at(-1)!.noteIds = ids
    assert.throws(
      () => coverageIssues(draft.analysis, copy),
      /AUDIO_INCOMPLETE/
    )
  }
  const edge = structuredClone(aligned)
  edge.alignments!.at(-1)!.endFrame = 30.5 * sampleRate + 1
  assert.throws(() => coverageIssues(draft.analysis, edge), /AUDIO_INCOMPLETE/)
  const separated = structuredClone(draft.analysis)
  separated.melody.at(-1)!.startFrame += 0.2 * sampleRate
  assert.throws(() => coverageIssues(separated, aligned), /AUDIO_INCOMPLETE/)
  right.performance.accompaniment = []
  assert.throws(
    () => checkedPerformance(draft.analysis, [left, right], []),
    /AUDIO_INCOMPLETE/
  )
})

test('二期反复必须按每遍原帧回读，删路线、错绑上一遍或替换书写目标均失败', () => {
  // 两组独立的单音测试脉冲重复一次，原始帧和 noteId 必须逐遍不同。
  // 同一书写音符在第 1、3 次到访可复用，不能只凭书写 ID 做全局去重。
  const selection = {
    ...source,
    startFrame: sampleRate,
    endFrame: 9 * sampleRate
  }
  const answer = joint(windows(selection)[0], sampleRate)
  const times = Array.from({ length: 8 }, (_, i) => ({
    startMs: i * 1000,
    endMs: i * 1000 + 500
  }))
  answer.notes = times.map((time, i) => ({
    ...answer.notes[0],
    ...time,
    midi: 60 + Number(i % 4 >= 2),
    alternatives: []
  }))
  answer.performance.syllables = times.map((time) => ({ ...time, text: '甲' }))
  const draft = assemble(selection, [answer])
  const pcm = Buffer.alloc(2 * (selection.endFrame - selection.startFrame))
  const prior = compileResult(integratePerformance(draft, [answer], pcm))
  const result = compileResult(integratePerformance(draft, [answer], pcm, 2))
  assert.equal(prior.compilerVersion, 'layered-1')
  assert.ok(!('structureVisits' in prior))
  assert.equal(result.analysis.schemaVersion, 2)
  assert.equal(result.compilerVersion, 'layered-2')
  assert.ok('structureVisits' in result && result.structureVisits)
  const saved = {
    ...result,
    analysis: result.analysis,
    compilerVersion: result.compilerVersion
  } as const
  assert.deepEqual(validatePublishedLayer(saved), saved)
  const visits = saved.structureVisits!
  assert.deepEqual(
    visits.map((v) => v.writtenMeasure),
    [1, 2, 1, 2]
  )
  assert.equal(visits[0].startFrame, selection.startFrame)
  assert.equal(visits[3].endFrame, selection.endFrame)
  const [first, second] = [1, 3].map((i) =>
    saved.bindings.find((b) => b.measure === i)!
  )
  assert.equal(first.numberedItemId, second.numberedItemId)
  assert.notEqual(first.noteId, second.noteId)
  assert.throws(() =>
    validatePublishedLayer({ ...saved, structureVisits: undefined })
  )
  assert.throws(() =>
    validatePublishedLayer({ ...saved, baseLxmText: prior.baseLxmText })
  )
  for (const replacement of [
    { startFrame: visits[0].startFrame, endFrame: visits[0].endFrame },
    { visitIndex: 0 },
    { measureId: visits[1].measureId, writtenMeasure: 2 },
    { measure: 1 }
  ]) {
    const damaged = structuredClone(saved)
    Object.assign(damaged.structureVisits![2], replacement)
    assert.throws(() => validatePublishedLayer(damaged))
    // 独立进入编谱器，证明即使不依赖外层保存摘要，逐遍重建仍会拒绝错误路线。
    assert.throws(
      () =>
        validateLayeredScore({
          ...damaged,
          analysis: { ...damaged.analysis, schemaVersion: 1 }
        }),
      /分层谱或绑定/
    )
  }
  const damaged = structuredClone(saved)
  damaged.bindings.find((b) => b.measure === 3)!.noteId = first.noteId
  assert.throws(() => validatePublishedLayer(damaged))
})

// 用实际工作流写检查点与调用日志，再由运行器模拟重启接手。仅模型为替身。
// 48 kHz、每帧 1152 个采样；19 窗用 570 秒恰好占满 20 次本地预算（含一次复核）。
async function fixture(
  t: TestContext,
  seconds: number,
  budget: number,
  historical = false
) {
  const root = await mkdtemp(join(tmpdir(), 'lxm-joint-'))
  const dir = join(root, 'audio-to-lxm', 'jobs', 'fixture')
  const database = openDatabase(root)
  runMigrations(database)
  const db = database.sqlite
  const saver = SqliteSaver.fromConnString(
    join(root, 'audio-checkpoints.sqlite')
  )
  const stop = new AbortController()
  let runtime: Awaited<ReturnType<typeof createAudioRuntime>> | undefined
  t.after(async () => {
    stop.abort()
    await runtime?.close()
    if (saver.db.open) saver.db.close()
    db.close()
    await rm(root, { recursive: true, force: true })
  })
  db.exec(
    "INSERT INTO auth_users(id,phone,created_at,updated_at,last_login_at) VALUES ('owner','1',0,0,0)"
  )
  const store = jobStore(db)
  const frames = Math.ceil((seconds * sampleRate) / 1152)
  store.accept(
    'owner',
    'fixture',
    'test',
    {
      seconds,
      sample_rate: sampleRate,
      valid_frames: frames * 1152,
      start_frame: 0,
      end_frame: seconds * sampleRate
    },
    true,
    () => {}
  )
  const row = store.claim()!
  const calls: string[] = []
  const channel: AudioChannel = {
    identity: 'joint-test',
    notice: '合成夹具',
    budget,
    maxCostPerCall: null,
    async recognize() {
      return assert.fail('禁止降级到旋律入口')
    },
    async recognizePerformance(wav, w, rate, _signal, review) {
      calls.push(`${review ? 'review' : 'listen'}:${w.windowId}`)
      assert.equal(wav.length, 44 + 2 * (w.right - w.left))
      assert.equal(rate, sampleRate)
      if (review && seconds === 570) throw new Error('复核请求发送后异常中断')
      return { answer: joint(w, rate), inputTokens: 1, outputTokens: 1 }
    }
  }
  await mkdir(dir, { recursive: true })
  const f = Buffer.alloc(96)
  f.writeUInt32BE(0xfffb1400)
  const path = join(dir, 'source.mp3')
  const log = join(dir, 'calls.jsonl')
  await writeFile(path, Buffer.concat(Array(frames).fill(f)))
  // 一期首行冻结在升级前的字节格式；不要让新 admission 的默认值替历史单选版本。
  const header = historical
    ? { ...(await admission(path, channel.identity)), performance: true }
    : await admission(path, channel.identity, true)
  await writeFile(log, JSON.stringify(header) + '\n')
  const queue = new ModelQueue(() => Error('timeout'))
  const run = (stage = () => {}) =>
    workflow(row, dir, saver, channel, queue, stop.signal, stage)
  async function restart() {
    saver.db.close()
    runtime = await createAudioRuntime(
      root,
      db,
      queue,
      { write() {} },
      stop.signal,
      channel
    )
    runtime.wake()
    await runtime.close()
    return store.get('owner', 'test')
  }
  return { dir, log, row, calls, run, restart, store, channel }
}

test('多窗联合回答从第二窗恢复，发布后可重复取件，已完成但未采纳的复核不重发', async (t) => {
  const f = await fixture(t, 32, 3)
  let stages = 0
  await assert.rejects(
    f.run(() => {
      if (++stages === 2) throw new Error('第二窗派发前停机')
    }),
    /第二窗派发前停机/
  )
  assert.deepEqual(f.calls, ['listen:0'])
  f.row.run_version++
  const draft = await f.run()
  assert.equal(draft.issues.filter((i) => i.kind === 'pitch').length, 4)
  const row = await f.restart()
  assert.equal(row.status, 'succeeded')
  const result = await readResult(f.dir, row)
  assert.deepEqual(await readResult(f.dir, row), result)
  assert.equal(result.analysis.schemaVersion, 2)
  assert.equal(result.compilerVersion, 'layered-2')
  assert.equal(result.analysis.performance.revision, 2)
  assert.deepEqual(result.analysis.performance.pitch!.changes, [])
  const file = decodeScoreFile(Buffer.from(result.baseLxmText))
  assert.ok(file.ok)
  assert.equal(
    file.document.score.tracks[0].measures.flatMap((m) => m.lyrics).length,
    4
  )
  assert.equal(f.store.quota('owner').usedSeconds, 32)
  assert.deepEqual(f.calls, ['listen:0', 'listen:1', 'review:0'])
})

for (const historical of [true, false]) {
  test(`${historical ? '一期' : '二期'}首次受理决定中断和已汇合恢复版本，改签不能复用回执`, async (t) => {
    const f = await fixture(t, 32, 2, historical)
    let stages = 0
    await assert.rejects(
      f.run(() => {
        if (++stages === 2) throw new Error('第二窗前停止')
      }),
      /第二窗前停止/
    )
    assert.deepEqual(f.calls, ['listen:0'])
    const original = await readFile(f.log, 'utf8')
    const header = JSON.parse(original.split('\n')[0])
    assert.equal(header.revision, historical ? undefined : 2)
    // 即使切换为另一份格式完全合法的首行，已有调用签名也不能匹配。错误恢复
    // 不触发下一次识别，不重置费用上限，不得自行回写首行或沿用另一版的 final。
    const altered = historical
      ? original.replace(
          '"performance":true}',
          '"performance":true,"revision":2}'
        )
      : original.replace(',"revision":2', '')
    assert.notEqual(altered, original)
    await writeFile(f.log, altered)
    f.row.run_version++
    await assert.rejects(f.run(), /AUDIO_CALL_UNKNOWN/)
    assert.deepEqual(f.calls, ['listen:0'])
    assert.equal(await readFile(f.log, 'utf8'), altered)
    await writeFile(f.log, original)
    const final = await f.run()
    f.row.run_version++
    assert.deepEqual(await f.run(), final)
    const result = compileResult(final)
    assert.equal(result.analysis.schemaVersion, 2)
    const p = result.analysis.performance
    assert.equal(result.compilerVersion, historical ? 'layered-1' : 'layered-2')
    assert.equal(p.revision, historical ? undefined : 2)
    assert.equal(p.pitch !== undefined, !historical)
    assert.equal(p.evidenceDigest !== undefined, !historical)
    assert.ok('performance' in final.analysis && final.analysis.performance)
    assert.equal(
      Object.hasOwn(final.analysis.performance, 'evidenceDigest'),
      false
    )
    assert.equal(
      p.alignments!.every((a) => Array.isArray(a.lyricUnits)),
      !historical
    )
    const row = await f.restart()
    assert.equal(row.status, 'succeeded')
    assert.deepEqual(await readResult(f.dir, row), result)
    assert.deepEqual(f.calls, ['listen:0', 'listen:1'])
    assert.equal(f.store.quota('owner').usedSeconds, 32)
    assert.equal(f.store.quota('owner').reservedSeconds, 0)
  })
}

test('19 窗首轮完成，第 20 次复核未决，重启不得跳过复核发布或补发', async (t) => {
  const f = await fixture(t, 570, 20)
  await assert.rejects(f.run(), /AUDIO_CALL_UNKNOWN/)
  assert.equal(f.calls.length, 20)
  assert.equal(f.calls.at(-1), 'review:0')
  f.row.run_version++
  await assert.rejects(f.run(), /AUDIO_CALL_UNKNOWN/)
  const lines = (await readFile(f.log, 'utf8')).trimEnd().split('\n')
  assert.equal(JSON.parse(lines.pop()!).status, 'unknown')
  assert.equal(JSON.parse(lines.at(-1)!).status, 'pending')
  // 模拟同一笔请求写入 pending 后进程退出，尚未来得及记录失败。
  await writeFile(f.log, lines.join('\n') + '\n')
  const row = await f.restart()
  assert.equal(row.status, 'failed')
  assert.equal(row.error_code, 'AUDIO_CALL_UNKNOWN')
  assert.equal(row.result_bytes, null)
  assert.equal(f.store.quota('owner').usedSeconds, 0)
  assert.equal(f.store.quota('owner').reservedSeconds, 0)
  assert.equal(f.calls.length, 20)
})

test('预算有余但派发时间不足时，未决复核仍优先于跳过；已明确未执行沿用原截止', async (t) => {
  const f = await fixture(t, 32, 4)
  const raw = f.channel.recognizePerformance!
  f.channel.recognizePerformance = async (...args) => {
    const result = await raw(...args)
    if (args[4]) throw new Error('模拟断线')
    return result
  }
  await assert.rejects(f.run(), /AUDIO_CALL_UNKNOWN/)
  f.row.run_version++
  f.row.deadline_at = Date.now() + 5000
  await assert.rejects(f.run(), /AUDIO_CALL_UNKNOWN/)
  assert.deepEqual(f.calls, ['listen:0', 'listen:1', 'review:0'])

  // 独立的明确未执行场景。第一次复核的 deadline 已过，即使整单有余量也不能重新计时。
  const dir = await mkdtemp(join(f.dir, 'unsent-'))
  const input = await admission(
    join(f.dir, 'source.mp3'),
    f.channel.identity,
    true
  )
  await writeFile(join(dir, 'calls.jsonl'), JSON.stringify(input) + '\n')
  const connect = (runVersion: number) =>
    new CallJournal({
      dir,
      input,
      runVersion,
      channel: f.channel,
      signature: 'synthetic',
      windowCount: 2
    })
  const journal = connect(1)
  const plan = windows(source)
  for (const w of plan) {
    const finish = journal.prepare('listen', w).begin(1000)
    finish({
      status: 'complete',
      queuedAt: 1,
      answer: joint(w, sampleRate),
      inputTokens: 1,
      outputTokens: 1
    })
  }
  const finish = journal.prepare('review', plan[0]).begin(2000)
  finish({ status: 'unsent', queuedAt: 1 })
  assert.equal(connect(2).canAffordReview(2000), true)
  assert.equal(connect(2).canAffordReview(2001), false)
})

test('第二窗缺少整层时运行器不复听、不发布并释放整单预占', async (t) => {
  const f = await fixture(t, 32, 3)
  const raw = f.channel.recognizePerformance!
  f.channel.recognizePerformance = async (...args) => {
    const result = await raw(...args)
    if (args[1].windowId === 1) result.answer.performance!.accompaniment = []
    return result
  }
  const row = await f.restart()
  assert.equal(row.status, 'failed')
  assert.equal(row.error_code, 'AUDIO_INCOMPLETE')
  assert.equal(row.result_bytes, null)
  assert.equal(f.store.quota('owner').reservedSeconds, 0)
  assert.equal(f.store.quota('owner').usedSeconds, 0)
  assert.deepEqual(f.calls, ['listen:0', 'listen:1'])
})
