// @env node
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  compileAudioScore,
  createPlaybackPlan,
  decodeScoreFile
} from '@liuxianmao/lxm-editor'
import { assemble, type Answer, type Source } from './analysis.ts'
import { measureEnvelope } from './pulse.ts'

// 人工构造的脉冲只有振幅包络，没有曲调。选区从第 3 秒开始，防止把 PCM 下标当原曲绝对帧。
const rate = 8000
const source: Source = {
  fileSha256: 'a'.repeat(64),
  sampleRate: rate,
  validFrames: rate * 64,
  startFrame: rate * 3,
  endFrame: rate * 64
}
function pulse(tail = false) {
  const pcm = Buffer.alloc(rate * 61 * 2)
  for (let i = 0; i < rate * (tail ? 61 : 60); i++) {
    const amp = i % (rate / 4) < rate / 50 ? 20000 : 1600
    pcm.writeInt16LE(i % 2 ? amp : -amp, i * 2)
  }
  return pcm
}
const note = (startMs: number, endMs: number, midi = 60) => ({
  startMs,
  endMs,
  voice: 'lead' as const,
  midi,
  alternatives: [62],
  continued: false,
  continues: false
})
function fixture(): Answer[] {
  return [0, 1, 2].map((windowId) => {
    const startMs = windowId ? 2000 : 0
    const endMs = startMs + (windowId === 2 ? 1000 : 30000)
    return {
      windowId,
      complete: true,
      bpm: windowId === 2 ? null : 120,
      meter: windowId === 2 ? null : '4/4',
      tonic: 'C',
      mode: 'major',
      downbeatsMs:
        windowId === 2
          ? []
          : Array.from(
              { length: 15 },
              (_, i) => i * 2000 + (windowId ? 3000 : 0)
            ),
      sections: [
        {
          startMs,
          endMs,
          role: windowId === 2 ? 'rest' : 'verse',
          vocals: windowId !== 2
        }
      ],
      notes:
        windowId === 2
          ? []
          : [
              ...(windowId ? [note(1840, 2140, 64)] : []),
              ...Array.from({ length: 29 }, (_, i) =>
                note(startMs + i * 1000 + 250, startMs + i * 1000 + 750)
              ),
              note(endMs - 320, endMs + 100)
            ],
      chords: []
    }
  })
}
const run = (answers: Answer[], pcm = pulse()) =>
  assemble(source, answers, false, measureEnvelope(source, pcm))

test('两窗起止漂移、局部小节相位漂移与明确尾休同时出现时，从原音校准整曲', () => {
  const raw = fixture()
  const original = structuredClone(raw)
  assert.throws(() => assemble(source, raw), /AUDIO_INCOMPLETE/)
  const { analysis, issues } = run(raw)
  assert.deepEqual(raw, original)
  assert.equal(analysis.melody.length, 60)
  assert.equal(analysis.melody[29].soundingMidi, 60)
  assert.deepEqual(
    issues
      .find((q) => q.noteId === 'n30' && q.kind === 'pitch')
      ?.candidates?.map((c) => c.soundingMidi),
    [60, 62, 64]
  )
  assert.ok(issues.some((q) => q.reason.includes('休止')))
  assert.equal(analysis.anchors.filter((a) => a.tick === 0).length, 32)
  assert.equal(analysis.anchors.at(-1)?.quarter, 122)
  assert.equal(analysis.melody.at(-1)?.endFrame, 63 * rate)
  const decoded = decodeScoreFile(
    Buffer.from(compileAudioScore(analysis, issues).baseLxmText)
  )
  assert.ok(decoded.ok)
  const plan = createPlaybackPlan(decoded.document)
  assert.equal(plan.sounds.length, 60)
  assert.equal(plan.durationTicks, 122 * 960)
})

test('右窗核心内的同音重起有上下文佐证时保留两个起音，不能吞掉第二音', () => {
  const a = fixture()
  a[1].notes.splice(0, 1, note(1690, 1990), note(2010, 2220))
  const { analysis } = run(a)
  assert.deepEqual(
    analysis.melody.slice(29, 31).map((n) => n.startFrame),
    [32.68, 33.01].map((t) => Math.round(t * rate))
  )
})

test('与小节线相隔一帧的和弦保持在本节，量化不挪原音帧、不突破节内 tick', () => {
  const a = fixture()
  a[0].chords = [
    { startMs: 1999.875, endMs: 3000, quality: 'major', root: 'C', bass: 'C' }
  ]
  const { analysis } = run(a)
  const anchor = analysis.anchors.find((x) => x.frame === 5 * rate - 1)!
  assert.equal(anchor.measure, 1)
  assert.equal(anchor.tick, 3839)
  for (const [i, x] of analysis.anchors.entries()) {
    if (!i) continue
    const prev = analysis.anchors[i - 1]
    assert.ok(x.frame > prev.frame && x.quarter > prev.quarter)
    if (x.measure === prev.measure)
      assert.ok(x.tick > prev.tick && x.tick < 3840)
  }
})

test('缺少实测脉冲、尾窗有明显起音、波形长度不符时不得用模型自身证明接缝', () => {
  for (const pcm of [
    Buffer.alloc(rate * 61 * 2),
    pulse(true),
    pulse().subarray(2)
  ])
    assert.throws(() => run(fixture(), pcm), /AUDIO_INCOMPLETE/)
})

test('同音且擦边不能抵消原音中的空白，主线不得整窗标记未知', () => {
  const a = fixture()
  a[1].notes[0].midi = 60
  a[1].notes[0].startMs = 1990
  a[1].notes[0].endMs = 2240
  assert.throws(() => run(a), /AUDIO_INCOMPLETE/)
  const muted = pulse()
  muted.fill(0, 2 * rate * 29.9, 2 * rate * 30.05)
  assert.throws(() => run(fixture(), muted), /AUDIO_INCOMPLETE/)
  const unknown = fixture()
  unknown[1].sections[0].role = 'unknown'
  assert.throws(() => run(unknown), /AUDIO_INCOMPLETE/)
})

test('同窗复算稳定、原调与局部调号冲突可见，节奏校准不改音高或抹去明确呼吸', () => {
  const a = fixture()
  a[1].tonic = 'D'
  const r = run(a)
  assert.deepEqual(r, run(a))
  assert.ok(r.issues.some((q) => q.reason.includes('转调')))
  const decoded = decodeScoreFile(
    Buffer.from(compileAudioScore(r.analysis, r.issues).baseLxmText)
  )
  assert.ok(decoded.ok)
  const plan = createPlaybackPlan(decoded.document)
  for (const [i, n] of r.analysis.melody.entries()) {
    const s = plan.sounds[i]
    const ms = (tick: number) => (tick * 60000) / 960 / plan.bpm
    const start = ((n.startFrame - source.startFrame) * 1000) / rate
    const duration = ((n.endFrame - n.startFrame) * 1000) / rate
    assert.equal(s.midi, n.soundingMidi)
    assert.ok(Math.abs(ms(s.startTick) - start) <= 80)
    assert.ok(Math.abs(ms(s.endTick - s.startTick) - duration) <= 120)
    if (i) assert.ok(plan.sounds[i - 1].endTick < s.startTick)
  }
})

test('单窗内部漏强拍、缺主线、重复音、声部冲突、无依据重起、缺窗都不能校准通过', () => {
  for (const change of [
    (a: Answer[]) => a[0].downbeatsMs.splice(6, 1),
    (a: Answer[]) => a[1].downbeatsMs.reverse(),
    (a: Answer[]) => a[1].notes.splice(4, 16),
    (a: Answer[]) => a[1].notes.unshift(a[1].notes[0]),
    (a: Answer[]) => {
      a[1].notes[0].voice = 'instrumental'
    },
    (a: Answer[]) => {
      a[1].notes[0].startMs = 2000
    },
    (a: Answer[]) => a.pop()
  ]) {
    const a = fixture()
    change(a)
    assert.throws(() => run(a), /AUDIO_INCOMPLETE/, String(change))
  }
})
