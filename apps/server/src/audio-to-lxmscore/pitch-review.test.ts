// @env node
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { AudioAnalysis, AudioIssue } from '@liuxianmao/lxm-editor'
import { digest } from './call-journal.ts'
import { reviewPitch, validatePitchReview } from './pitch-review.ts'

// 仅合成独立的校准音，不使用曲目片段。时间从非零选区起点向内计，
// 主候选故意偏离测试信号，验证不会把绝对源帧直接当作 PCM 数组下标。
function fixture(rate = 16000) {
  const source = {
    fileSha256: 'b'.repeat(64),
    sampleRate: rate,
    validFrames: 3 * rate,
    startFrame: rate,
    endFrame: 2 * rate
  }
  const note = {
    noteId: 'test',
    voice: 'lead' as const,
    startFrame: rate * 1.25,
    endFrame: rate * 1.75,
    soundingMidi: 55
  }
  const analysis: AudioAnalysis = {
    source,
    schemaVersion: 1,
    layers: { melody: 'available', chords: 'unavailable' },
    melody: [note],
    keyRegions: [{ ...source, tonic: 'C', mode: 'major', oneMidi: 60 }],
    sections: [],
    anchors: [],
    chords: []
  }
  const issues: AudioIssue[] = [
    {
      id: 'pitch-test',
      noteId: note.noteId,
      startFrame: note.startFrame,
      endFrame: note.endFrame,
      kind: 'pitch',
      reason: '合成候选',
      candidates: [55, 57, 59].map((soundingMidi) => ({ soundingMidi }))
    }
  ]
  function signal(fn: (t: number, active: boolean) => number) {
    const pcm = Buffer.alloc(2 * rate)
    for (let i = 0; i < rate; i++) {
      const t = i / rate
      pcm.writeInt16LE(Math.round(fn(t, t >= 0.25 && t < 0.75) * 32000), i * 2)
    }
    return pcm
  }
  return { analysis, issues, signal, note }
}

function tone(t: number, frequency: number, parts = 6) {
  let value = 0
  for (let i = 1; i <= parts; i++)
    value += (0.25 / i) * Math.sin(2 * Math.PI * frequency * i * t)
  return value
}

test('孤立谐波复合音轻微偏调仍能在已有候选内纠正，保留原答并可回读', () => {
  const { analysis, issues, signal } = fixture()
  const pcm = signal((t, active) => (active ? tone(t, 222) : 0))
  const before = structuredClone({ analysis, issues })
  const report = reviewPitch(analysis, issues, pcm)
  assert.deepEqual(report.changes, [
    { noteId: 'test', fromMidi: 55, toMidi: 57 }
  ])
  assert.deepEqual({ analysis, issues }, before)
  validatePitchReview(analysis, issues, JSON.parse(JSON.stringify(report)))
  assert.deepEqual(reviewPitch(analysis, issues, pcm), report)
})

test('持续背景、纯峰、弱声、混合音、换音和主音反证不能触发自动采纳', () => {
  const { analysis, issues, signal } = fixture(44100)
  const samples = [
    signal(() => 0),
    signal((t) => tone(t, 220)),
    signal((t, active) => (active ? tone(t, 220, 1) : 0)),
    signal((t, active) => (active ? tone(t, 220) * 0.01 : 0)),
    signal((t, active) => (active ? (tone(t, 220) + tone(t, 196)) / 2 : 0)),
    signal((t, active) => (active ? tone(t, 220) + tone(t, 196) * 0.2 : 0)),
    signal((t, active) => (active ? tone(t, t < 0.55 ? 220 : 247) : 0)),
    signal((t, active) => (active ? tone(t, 196) : 0)),
    signal((t, active) => tone(t, 220) + (active ? tone(t, 196) * 0.3 : 0)),
    signal((t, active) => (active ? tone(t, 110) : 0))
  ]
  for (const pcm of samples) {
    const report = reviewPitch(analysis, issues, pcm)
    assert.equal(report.changes.length, 0)
    validatePitchReview(analysis, issues, report)
  }
})

test('竞争音不在备选中、有强泛音或分音错配时不可凭最大峰纠偏', () => {
  const { analysis, issues, signal } = fixture(48000)
  const mixture = signal((t, active) =>
    active ? tone(t, 220) + 0.22 * tone(t, 293) : 0
  )
  assert.equal(reviewPitch(analysis, issues, mixture).changes.length, 0)
  const strongPartial = signal((t, active) =>
    active ? 0.2 * tone(t, 110, 1) + tone(t, 220) : 0
  )
  assert.equal(reviewPitch(analysis, issues, strongPartial).changes.length, 0)
})

test('强信号与低一倍的弱基频共存时，不能把高次谐波系列当成独立主音', () => {
  const { analysis, issues, signal } = fixture()
  const octave = signal((t, active) =>
    active ? tone(t, 220) + 0.15 * tone(t, 110, 1) : 0
  )
  assert.equal(reviewPitch(analysis, issues, octave).changes.length, 0)
})

test('同一孤立信号在换声部、跨窗和会制造八度大跳时只供对听', () => {
  for (const guard of ['voice', 'boundary', 'jump']) {
    const { analysis, issues, note, signal } = fixture()
    const pcm = signal((t, active) => (active ? tone(t, 222) : 0))
    if (guard === 'boundary') {
      const shift = 29.5 * analysis.source.sampleRate
      analysis.source.endFrame += shift
      analysis.source.validFrames += shift
      note.startFrame += shift
      note.endFrame += shift
      issues[0].startFrame += shift
      issues[0].endFrame += shift
    } else {
      analysis.melody.unshift({
        ...note,
        noteId: 'previous',
        startFrame: analysis.source.startFrame,
        endFrame: note.startFrame,
        voice: guard === 'voice' ? 'instrumental' : 'lead',
        soundingMidi: guard === 'jump' ? 45 : 55
      })
    }
    const samples =
      guard === 'boundary'
        ? Buffer.concat([Buffer.alloc(59 * analysis.source.sampleRate), pcm])
        : pcm
    const report = reviewPitch(analysis, issues, samples)
    assert.equal(report.changes.length, 0, guard)
    assert.equal(report.entries[0].status, 'priority', guard)
  }
})

test('回读逐项核对来源、帧票数、备选顺序与改动，不把摘要当成唯一校验', () => {
  const { analysis, issues, signal } = fixture()
  const pcm = signal((t, active) => (active ? tone(t, 222) : 0))
  const report = reviewPitch(analysis, issues, pcm)
  const corrupt = structuredClone(report)
  corrupt.entries[0].scores[1].wins++
  corrupt.checksum = digest({
    source: analysis.source,
    entries: corrupt.entries,
    changes: corrupt.changes
  })
  assert.throws(() => validatePitchReview(analysis, issues, corrupt))
  const forged = structuredClone(report)
  forged.changes[0].toMidi++
  assert.throws(() => validatePitchReview(analysis, issues, forged))
  assert.throws(() =>
    validatePitchReview(analysis, issues, { ...report, entries: [] })
  )
  assert.throws(() => reviewPitch(analysis, issues, pcm.subarray(2)))
  const other = structuredClone(analysis)
  other.source.fileSha256 = 'c'.repeat(64)
  assert.throws(() => validatePitchReview(other, issues, report))
  issues[0].candidates!.reverse()
  assert.throws(() => validatePitchReview(analysis, issues, report))
})

test('候选与实际基频一致时，常用音频采样率或 FFT 栅格位置不应改变采纳', () => {
  for (const rate of [8000, 16000, 44100, 48000]) {
    const { analysis, issues, signal } = fixture(rate)
    for (const frequency of [220, 222]) {
      const pcm = signal((t, active) => (active ? tone(t, frequency) : 0))
      const review = reviewPitch(analysis, issues, pcm)
      assert.equal(review.changes.length, 1, `采样率 ${rate}`)
    }
  }
})

test('已知声部混音：弱伴奏中真实主音能纠偏；同一伴奏变强或备选来自伴奏时拒改', () => {
  for (const rate of [16000, 44100, 48000]) {
    const { analysis, issues, signal } = fixture(rate)
    // 两个不同基频的持续伴奏同时穿过起音前后，合成功率相对目标约 -22 dB；
    // 对照组只提升伴奏强度，或交换长时伴奏与短时主唱的归属。无录音及外部音源。
    const backing = (t: number) =>
      0.06 * tone(t, 145, 3) + 0.05 * tone(t, 304, 4)
    const clear = signal(
      (t, active) => backing(t) + (active ? tone(t, 220) : 0)
    )
    const mixed = signal(
      (t, active) => backing(t) * 6 + (active ? tone(t, 220) : 0)
    )
    const decoy = signal(
      (t, active) =>
        tone(t, 220) + backing(t) + (active ? 0.25 * tone(t, 196) : 0)
    )
    const positive = reviewPitch(analysis, issues, clear)
    assert.deepEqual(positive.changes, [
      { noteId: 'test', fromMidi: 55, toMidi: 57 }
    ])
    assert.equal(reviewPitch(analysis, issues, mixed).changes.length, 0)
    assert.equal(reviewPitch(analysis, issues, decoy).changes.length, 0)
  }
})

test('器乐用实响下降纠偏，无候选时不创建新音；选区边缘、短音与八度均需人工判断', () => {
  const { analysis, issues, signal, note } = fixture()
  const pcm = signal((t, active) => (active ? tone(t, 220) : 0))
  analysis.melody[0] = { ...note, voice: 'instrumental', soundingMidi: 59 }
  issues[0].candidates!.reverse()
  const report = reviewPitch(analysis, issues, pcm)
  assert.deepEqual(report.changes, [
    { noteId: 'test', fromMidi: 59, toMidi: 57 }
  ])
  const noIssue = reviewPitch(analysis, [], pcm)
  assert.equal(noIssue.entries.length, 0)
  validatePitchReview(analysis, [], noIssue)
  for (const boundary of ['edge', 'short', 'octave']) {
    const other = structuredClone(analysis)
    const list = structuredClone(issues)
    const n = other.melody[0]
    if (boundary === 'edge')
      list[0].startFrame = n.startFrame = other.source.startFrame
    if (boundary === 'short')
      list[0].endFrame = n.endFrame = n.startFrame + 1000
    if (boundary === 'octave') list[0].candidates!.push({ soundingMidi: 45 })
    const review = reviewPitch(other, list, pcm)
    assert.equal(review.changes.length, 0, boundary)
    validatePitchReview(other, list, review)
  }
})
