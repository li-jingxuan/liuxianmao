// @env node
import assert from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { SqliteSaver } from '@langchain/langgraph-checkpoint-sqlite'
import {
  audioNumberedToken,
  createPlaybackPlan,
  decodeScoreFile
} from '@liuxianmao/lxm-editor'
import { ModelQueue } from '../model-runtime/queue.ts'
import {
  answerSchema,
  assemble,
  layeredAnswerSchema,
  melodyAnswerSchema,
  type Answer,
  type Source
} from './analysis.ts'
import {
  compileResult,
  integratePerformance,
  validatePublishedLayer
} from './integration.ts'
import { reviewAnswers } from './review.ts'
import { chatRecognizer, wavWindow, type AudioChannel } from './model.ts'
import { admission, workflow } from './workflow.ts'
import { readResult } from './runner.ts'
import type { Job } from './jobs.ts'

// 无曲调的单音测试，选区起点不为零。旧单的同一组数据不带任何听写字段。
const source: Source = {
  fileSha256: 'a'.repeat(64),
  sampleRate: 8000,
  startFrame: 8000,
  endFrame: 24000,
  validFrames: 32000
}
const interval = { startMs: 0, endMs: 2000 }
const legacy: Answer = {
  windowId: 0,
  complete: true,
  bpm: 120,
  meter: '4/4',
  tonic: 'C',
  mode: 'major',
  downbeatsMs: [0],
  sections: [{ ...interval, role: 'verse', vocals: true }],
  notes: [
    {
      startMs: 500,
      endMs: 1000,
      voice: 'lead',
      midi: 60,
      continued: false,
      continues: false,
      alternatives: [61]
    }
  ],
  chords: [{ ...interval, root: 'C', bass: 'C', quality: 'major' }]
}
const layered = {
  ...legacy,
  performance: {
    syllables: [{ startMs: 500, endMs: 1000, text: '甲' }],
    accompaniment: [
      { ...interval, kind: 'pluck' as const, direction: null, midi: null }
    ],
    techniques: []
  }
}

test('显式授权后的单次 Chat 只发一个 WAV，同一份严格答复必须包含旋律与演奏层', async (t) => {
  const window = {
    windowId: 0,
    left: 8000,
    right: 24000,
    start: 8000,
    end: 24000
  }
  const wav = wavWindow(Buffer.alloc(32000), window, 8000, 8000)
  let calls = 0
  // 拦截客户端传输层，无网络、无真实密钥。第二次返回旧格式验证不会静默
  // 退为单旋律或自动补发；第三次模拟生成被截断，已有字段齐全也不能收单。
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    calls++
    assert.equal(String(url), 'https://mock.invalid/v1/chat/completions')
    const body = JSON.parse(String(init.body))
    const parts = body.messages[0].content
    assert.equal(parts.length, 2)
    assert.deepEqual(Buffer.from(parts[1].input_audio.data, 'base64'), wav)
    assert.match(parts[0].text, /逐字/)
    assert.doesNotMatch(parts[0].text, /不听写歌词/)
    const schema = body.response_format.json_schema.schema
    assert.ok(schema.required.includes('notes'))
    assert.ok(schema.required.includes('performance'))
    assert.deepEqual(schema.properties.performance.required, [
      'syllables',
      'accompaniment',
      'techniques'
    ])
    return Response.json({
      id: 'mock',
      created: 1,
      model: 'mock',
      object: 'chat.completion',
      usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
      choices: [
        {
          index: 0,
          finish_reason: calls === 3 ? 'length' : 'stop',
          message: {
            role: 'assistant',
            content: JSON.stringify(calls === 2 ? legacy : layered)
          }
        }
      ]
    })
  })
  const recognize = chatRecognizer(
    'unused',
    'mock',
    'https://mock.invalid/v1',
    true
  )
  const call = () =>
    recognize(wav, window, 8000, new AbortController().signal, false)
  assert.deepEqual((await call()).answer, layered)
  await assert.rejects(call())
  await assert.rejects(call())
  assert.equal(calls, 3)
})

test('首轮原答保留限长且带时间的分层证据，旧答字段顺序和摘要不变', () => {
  assert.equal(
    JSON.stringify(answerSchema.parse(legacy)),
    JSON.stringify(legacy)
  )
  assert.deepEqual(answerSchema.parse(layered), layered)
  const prior = {
    ...legacy,
    performance: {
      syllables: layered.performance.syllables,
      accompaniment: layered.performance.accompaniment
    }
  }
  assert.equal(JSON.stringify(answerSchema.parse(prior)), JSON.stringify(prior))
  assert.throws(() => layeredAnswerSchema.parse(prior))
  assert.throws(() => melodyAnswerSchema.parse(layered))
  assert.throws(() => layeredAnswerSchema.parse(legacy))
  assert.throws(() => answerSchema.parse({ ...legacy, lyrics: '甲' }))
})

test('同一旋律按授权独立出谱；旧客户端收到 v2 保留原文，错版和错绑均被拒绝', () => {
  const draft = assemble(source, [legacy])
  const first = compileResult(draft)
  assert.equal(first.analysis.schemaVersion, 1)
  assert.equal(first.compilerVersion, '1')
  const pcm = Buffer.alloc((source.endFrame - source.startFrame) * 2)
  const split = integratePerformance(draft, [layered], pcm)
  const second = compileResult(split)
  assert.equal(second.analysis.schemaVersion, 2)
  assert.equal(second.compilerVersion, 'layered-1')
  const saved = {
    ...second,
    analysis: second.analysis,
    compilerVersion: second.compilerVersion
  } as const
  validatePublishedLayer(saved)
  assert.throws(() =>
    validatePublishedLayer({ ...saved, compilerVersion: 'layered-2' })
  )
  assert.throws(() => validatePublishedLayer({ ...saved, structureVisits: [] }))
  assert.deepEqual(compileResult(split), second)
  assert.deepEqual(compileResult(draft), first)
  const file = decodeScoreFile(Buffer.from(second.baseLxmText))
  assert.ok(file.ok)
  const bar = file.document.score.tracks[0].measures[0]
  assert.equal(bar.lyrics.length, 1)
  assert.equal(bar.lyrics[0].text, '甲')
  assert.equal(createPlaybackPlan(file.document).sounds.length, 8)
  assert.throws(() => validatePublishedLayer({ ...saved, bindings: [] }))
  assert.throws(() =>
    validatePublishedLayer({ ...saved, baseLxmText: first.baseLxmText })
  )
  // 编辑器原文仍可播放，但字音证据落到休止、或同一条证据被重复绑定都不能发布。
  const moved = structuredClone(saved)
  const [trace] = moved.analysis.performance.alignments!
  trace.startFrame = source.startFrame
  trace.endFrame = source.startFrame + 100
  assert.throws(() => validatePublishedLayer(moved))
  const duplicate = structuredClone(saved)
  const traces = duplicate.analysis.performance.alignments!
  traces.push(traces[0])
  assert.throws(() => validatePublishedLayer(duplicate))
  const repeatedNote = structuredClone(saved)
  const [entry] = repeatedNote.analysis.performance.alignments!
  entry.noteIds.push(entry.noteIds[0])
  assert.throws(() => validatePublishedLayer(repeatedNote))
  const fractionalFrame = structuredClone(saved)
  fractionalFrame.analysis.performance.accompaniment[0].startFrame += 0.5
  assert.throws(() => validatePublishedLayer(fractionalFrame))
})

test('二期证据只能配对二期编谱；无声不能采纳，缺复核、错字位和伪造路线拒绝取件', () => {
  const draft = assemble(source, [legacy])
  const before = structuredClone(draft)
  const pcm = Buffer.alloc((source.endFrame - source.startFrame) * 2)
  const split = integratePerformance(draft, [layered], pcm, 2)
  const result = compileResult(split)
  assert.deepEqual(draft, before)
  assert.equal(result.analysis.schemaVersion, 2)
  assert.equal(result.compilerVersion, 'layered-2')
  const saved = {
    ...result,
    analysis: result.analysis,
    compilerVersion: result.compilerVersion
  } as const
  assert.deepEqual(saved.analysis.melody, draft.analysis.melody)
  assert.deepEqual(saved.analysis.performance.pitch!.changes, [])
  assert.deepEqual(validatePublishedLayer(saved), saved)
  assert.throws(() =>
    validatePublishedLayer({ ...saved, compilerVersion: 'layered-1' })
  )
  assert.throws(() => validatePublishedLayer({ ...saved, structureVisits: [] }))
  // 删除字段或整体降级不能让未核对的字位和本地音高直接落谱。
  for (const field of ['revision', 'coverageVersion', 'pitch'] as const) {
    const bad = structuredClone(saved)
    delete bad.analysis.performance[field]
    assert.throws(() => validatePublishedLayer(bad))
  }
  const downgraded = structuredClone(saved)
  delete downgraded.analysis.performance.revision
  assert.throws(() =>
    validatePublishedLayer({ ...downgraded, compilerVersion: 'layered-1' })
  )
  const moved = structuredClone(saved)
  moved.analysis.performance.alignments![0].lyricUnits = ['乙']
  assert.throws(() => validatePublishedLayer(moved))
  // 同一字首前移一帧仍能量化到同一个谱位，替换原答下标也不会改变谱面；
  // 两者都会破坏原音追溯，不能只靠重新编谱或时间交集来识别损坏。
  const shifted = structuredClone(saved)
  shifted.analysis.performance.alignments![0].startFrame--
  assert.throws(() => validatePublishedLayer(shifted))
  const changedIndex = structuredClone(saved)
  changedIndex.analysis.performance.alignments![0].index++
  assert.throws(() => validatePublishedLayer(changedIndex))
  const forged = structuredClone(saved)
  const [n] = forged.analysis.melody
  forged.analysis.performance.pitch!.changes.push({
    noteId: n.noteId,
    fromMidi: n.soundingMidi,
    toMidi: n.soundingMidi + 1
  })
  assert.throws(() => validatePublishedLayer(forged))
})

test('人工合成的已知校准音只影响二期简谱副本，原主音、候选和一期复算不变', () => {
  const sampleRate = 16000
  const selection = {
    ...source,
    sampleRate,
    startFrame: sampleRate,
    endFrame: 3 * sampleRate,
    validFrames: 4 * sampleRate
  }
  const input = structuredClone(layered)
  const target = 57
  input.notes[0].midi = target - 2
  input.notes[0].alternatives = [target, target + 2]
  const draft = assemble(selection, [input])
  const before = structuredClone({ draft, input })
  // 独立谐波信号仅出现在选区中间的半秒内，两侧留静音作反证。目标由合成频率
  // 给出，不能用编谱结果反推；原主音和目标不同，误把修改写回原证据必然失败。
  const pcm = Buffer.alloc(sampleRate * 4)
  for (let frame = sampleRate / 2; frame < sampleRate; frame++) {
    let level = 0
    for (let harmonic = 1; harmonic <= 6; harmonic++)
      level +=
        Math.sin((2 * Math.PI * 220 * harmonic * frame) / sampleRate) / harmonic
    pcm.writeInt16LE(Math.round(8000 * level), 2 * frame)
  }
  const original = compileResult(integratePerformance(draft, [input], pcm))
  const split = integratePerformance(draft, [input], pcm, 2)
  const snapshot = structuredClone(split)
  const result = compileResult(split)
  assert.equal(result.analysis.schemaVersion, 2)
  assert.equal(result.compilerVersion, 'layered-2')
  const saved = {
    ...result,
    analysis: result.analysis,
    compilerVersion: result.compilerVersion
  } as const
  assert.deepEqual(saved.analysis.performance.pitch!.changes, [
    {
      noteId: draft.analysis.melody[0].noteId,
      fromMidi: target - 2,
      toMidi: target
    }
  ])
  assert.deepEqual(saved.analysis.melody, before.draft.analysis.melody)
  const file = decodeScoreFile(Buffer.from(saved.baseLxmText))
  assert.ok(file.ok)
  const voice = file.document.score.tracks[0].measures[0].numberedVoice!
  const items = voice.events.flatMap((e) => (e.kind === 'notes' ? e.items : []))
  assert.ok(items.length)
  for (const item of items)
    assert.equal(
      item.token,
      audioNumberedToken(target, draft.analysis.keyRegions[0].oneMidi)
    )
  assert.deepEqual(validatePublishedLayer(saved), saved)
  assert.deepEqual(split, snapshot)
  assert.deepEqual({ draft, input }, before)
  assert.deepEqual(
    compileResult(integratePerformance(draft, [input], pcm)),
    original
  )
  const polluted = structuredClone(saved)
  polluted.analysis.melody[0].soundingMidi = target
  assert.throws(() => validatePublishedLayer(polluted))
  assert.throws(() =>
    validatePublishedLayer({ ...saved, baseLxmText: original.baseLxmText })
  )
})

test('主唱无字、空伴奏和漏窗不以混音峰值或和弦名兜底，不改写原始旋律', () => {
  const draft = assemble(source, [legacy])
  const before = structuredClone(draft)
  const pcm = Buffer.alloc((source.endFrame - source.startFrame) * 2)
  for (let i = 0; i < pcm.length; i += 4000) pcm.writeInt16LE(20000, i)
  for (const input of [
    [],
    [legacy],
    [{ ...layered, windowId: 1 }],
    [{ ...layered, performance: { ...layered.performance, syllables: [] } }],
    [{ ...layered, performance: { ...layered.performance, accompaniment: [] } }]
  ]) {
    assert.throws(
      () => integratePerformance(draft, input, pcm),
      /AUDIO_INCOMPLETE/
    )
  }
  assert.deepEqual(draft, before)
})

test('音高复核即使减少疑点也不得改动已有字音、伴奏或其他无关字段', async () => {
  const answer = structuredClone(layered)
  answer.notes[0].alternatives = []
  for (const candidate of [
    { ...answer, bpm: 90 },
    { ...answer, chords: [] },
    { ...answer, performance: { ...answer.performance, syllables: [] } },
    { ...answer, performance: { ...answer.performance, accompaniment: [] } },
    answer
  ]) {
    const accepted = await reviewAnswers(
      source,
      [layered],
      { canReview: () => true, review: async () => candidate },
      new AbortController().signal
    )
    assert.equal(accepted, candidate === answer ? answer : null)
  }
})

test('分层证据越界、缺失且无法由音高复核修复时，不消耗复听次数', async () => {
  let calls = 0
  for (const performance of [
    { ...layered.performance, accompaniment: [] },
    {
      ...layered.performance,
      syllables: [{ startMs: 500, endMs: 2001, text: '甲' }]
    }
  ]) {
    await assert.rejects(
      reviewAnswers(
        source,
        [{ ...layered, performance }],
        {
          canReview: () => true,
          async review() {
            calls++
            return layered
          }
        },
        new AbortController().signal
      ),
      /AUDIO_INCOMPLETE/
    )
  }
  assert.equal(calls, 0)
})

test('历史分层窗没有技巧字段，跳过不兼容的联合复核且原答字节不变', async () => {
  const old: Answer = structuredClone(layered)
  delete old.performance!.techniques
  const original = JSON.stringify(old)
  let calls = 0
  assert.equal(
    await reviewAnswers(
      source,
      [old],
      {
        canReview: () => true,
        async review() {
          calls++
          return layered
        }
      },
      new AbortController().signal
    ),
    null
  )
  assert.equal(calls, 0)
  assert.equal(JSON.stringify(old), original)
})

test('分层单窗：截止前不足派发时间不调用，预算仅够首轮时不复听，恢复不重新计费', async (t) => {
  // 真实解码、检查点和磁盘取件，仅替换模型。无声帧用来核对裁剪区间和预算，
  // 测试音高由上面的合成单音提供，不能据此推断音频本身的识别准确性。
  const dir = await mkdtemp(join(tmpdir(), 'lxm-layer-'))
  const saver = SqliteSaver.fromConnString(join(dir, 'workflow.sqlite'))
  t.after(async () => {
    saver.db.close()
    await rm(dir, { recursive: true, force: true })
  })
  const frame = Buffer.alloc(417)
  frame.writeUInt32BE(0xfffb9000)
  const path = join(dir, 'source.mp3')
  const log = join(dir, 'calls.jsonl')
  await writeFile(path, Buffer.concat(Array(100).fill(frame)))
  const calls: boolean[] = []
  const channel: AudioChannel = {
    identity: 'synthetic',
    notice: '合成夹具',
    budget: 1,
    maxCostPerCall: null,
    recognize: async () => assert.fail('明确授权的分层请求不能走旧入口'),
    async recognizePerformance(wav, _w, rate, _signal, review) {
      calls.push(review)
      assert.equal(wav.length, 44 + 4 * rate)
      return { answer: layered, inputTokens: 1, outputTokens: 1 }
    }
  }
  const row: Job = {
    id: 'fixture',
    user_id: 'owner',
    job_id: 'test',
    sample_rate: 44100,
    valid_frames: 115200,
    start_frame: 22050,
    end_frame: 110250,
    seconds: 2,
    run_version: 1,
    status: 'running',
    stage: 'analyzing',
    created_at: Date.now(),
    deadline_at: Date.now() + 19000,
    expires_at: null,
    deleted_at: null,
    finished_at: null,
    result_bytes: null,
    error_code: null
  }
  const header = await admission(path, channel.identity, true)
  await writeFile(log, JSON.stringify(header) + '\n')
  const run = () =>
    workflow(
      row,
      dir,
      saver,
      channel,
      new ModelQueue(() => Error('timeout')),
      new AbortController().signal,
      () => {}
    )
  // 渠道能力变化不能将已授权的分层任务静默交给单旋律入口。
  await assert.rejects(
    workflow(
      row,
      dir,
      saver,
      { ...channel, recognizePerformance: undefined },
      new ModelQueue(() => Error('timeout')),
      new AbortController().signal,
      () => {}
    ),
    /AUDIO_INCOMPLETE/
  )
  await assert.rejects(run(), /AUDIO_TIMEOUT/)
  assert.equal(calls.length, 0)
  // 首次派发前已有检查点，但还没有收费回执。即使日志只剩合法的一期首行，
  // 也不得复用二期检查点。此时靠执行签名阻断，不能依赖已有调用记录。
  const historical = {
    ...(await admission(path, channel.identity)),
    performance: true
  }
  await writeFile(log, JSON.stringify(historical) + '\n')
  await assert.rejects(run(), /AUDIO_INCOMPLETE/)
  await writeFile(log, JSON.stringify(header) + '\n')
  assert.equal(calls.length, 0)
  // 仅测试夹具切换截止条件。正式恢复沿用业务库中同一截止时间，不延长时限。
  row.deadline_at = Date.now() + 120000
  row.run_version++
  const result = compileResult(await run())
  row.run_version++
  assert.deepEqual(compileResult(await run()), result)
  assert.deepEqual(calls, [false])
  const data = Buffer.from(JSON.stringify(result))
  const saved = { ...row, result_bytes: data.length }
  await assert.rejects(readResult(dir, saved))
  const file = join(dir, `result-${row.run_version}.json`)
  await writeFile(file, data)
  assert.deepEqual(await readResult(dir, saved), result)
  // 仅篡改同长度的字，绕过普通大小检查，分层证据与谱面比对仍须失败。
  await writeFile(file, data.toString().replace('甲', '乙'))
  await assert.rejects(readResult(dir, saved))
  const history = await readFile(log, 'utf8')
  await writeFile(log, history.replace(',"performance":true', ''))
  await assert.rejects(run(), /AUDIO_CALL_UNKNOWN/)
  assert.deepEqual(calls, [false])
})
