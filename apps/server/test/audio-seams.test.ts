import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  compileAudioScore,
  createPlaybackPlan,
  decodeScoreFile
} from '@liuxianmao/lxm-editor'
import { assemble } from '../dist/audio-to-lxmscore/analysis.js'
import { reviewAnswers } from '../dist/audio-to-lxmscore/review.js'
import type { Answer } from '../src/audio-to-lxmscore/analysis.ts'

// 用合成的单音跨过 30 秒边界，右窗只有 1 秒核心区，另有 2 秒左侧上下文。
// 选区从原音第 3 秒开始，防止误用文件零点或窗口起点作为拼接位置。
const source = {
  sampleRate: 44100,
  validFrames: 34 * 44100,
  startFrame: 3 * 44100,
  endFrame: 34 * 44100,
  fileSha256: '0'.repeat(64)
}
const frame = (ms: number) => Math.round(((ms + 3000) * 44100) / 1000)
function pair(): Answer[] {
  return [0, 1].map((windowId) => ({
    windowId,
    complete: true,
    bpm: 120,
    meter: '4/4',
    tonic: 'C',
    mode: 'major',
    downbeatsMs: windowId
      ? [2000]
      : Array.from({ length: 15 }, (_, i) => i * 2000),
    sections: [
      {
        startMs: windowId ? 2000 : 0,
        endMs: windowId ? 3000 : 30000,
        role: 'verse',
        vocals: true
      }
    ],
    notes: [
      {
        startMs: windowId ? 1640 : 29600,
        endMs: windowId ? 2460 : 30500,
        voice: 'lead',
        midi: windowId ? 67 : 64,
        alternatives: [],
        continued: false,
        continues: false
      }
    ],
    chords: []
  }))
}
test('跨窗音高不同：保留起音，合并两侧候选和完整时段，不改写原答', () => {
  for (const existing of [false, true]) {
    const answers = pair()
    if (existing) {
      answers[0].notes[0].alternatives = [63, 67]
      answers[1].notes[0].alternatives = [64, 68]
    }
    const original = structuredClone(answers)
    const { analysis, issues } = assemble(source, answers)
    assert.deepEqual(answers, original)
    assert.deepEqual(analysis.melody, [
      {
        noteId: 'n1',
        startFrame: frame(29600),
        endFrame: frame(30460),
        soundingMidi: 64,
        voice: 'lead'
      }
    ])
    const pitch = issues.filter((q) => q.kind === 'pitch')
    assert.equal(pitch.length, 1)
    assert.equal(pitch[0].noteId, 'n1')
    assert.equal(pitch[0].startFrame, frame(29600))
    assert.equal(pitch[0].endFrame, frame(30460))
    assert.match(pitch[0].reason, /跨窗/)
    assert.deepEqual(
      pitch[0].candidates?.map((c) => c.soundingMidi),
      existing ? [64, 63, 67, 68] : [64, 67]
    )
  }
})
test('恰在边界同音重起保留两音，左右上下文的副本不重复落谱', () => {
  const a = pair()
  a[0].notes[0].endMs = 30000
  Object.assign(a[1].notes[0], { startMs: 2000, midi: 64 })
  a[0].notes.push({ ...a[0].notes[0], startMs: 30000, endMs: 30460 })
  a[1].notes.unshift({ ...a[1].notes[0], startMs: 1600, endMs: 2000 })
  assert.deepEqual(
    assemble(source, a).analysis.melody.map((n) => n.startFrame),
    [frame(29600), frame(30000)]
  )
})
test('冲突音的时差阈值按实际帧比较，短音只有极少重合不能视为同一延音', () => {
  const a = pair()
  Object.assign(a[0].notes[0], { startMs: 29800, endMs: 30200 })
  Object.assign(a[1].notes[0], { startMs: 1880, endMs: 2320 })
  assert.equal(assemble(source, a).analysis.melody.length, 1)
  a[1].notes[0].startMs++
  assert.throws(() => assemble(source, a), /AUDIO_INCOMPLETE/)
  a[1].notes[0].startMs--
  a[1].notes[0].endMs++
  assert.throws(() => assemble(source, a), /AUDIO_INCOMPLETE/)
  Object.assign(a[0].notes[0], { startMs: 29940, endMs: 30005 })
  Object.assign(a[1].notes[0], { startMs: 1995, endMs: 2060 })
  assert.throws(() => assemble(source, a), /AUDIO_INCOMPLETE/)
})
test('仅有跨窗候选时留给人工校对，不额外请求单窗复核', async () => {
  const a = pair()
  a[0].notes[0].alternatives = [67]
  a[1].notes[0].alternatives = [64]
  const result = await reviewAnswers(
    source,
    a,
    {
      canReview: () => true,
      review: async () => assert.fail('不应触发付费复核')
    },
    new AbortController().signal
  )
  assert.equal(result, null)
})
test('低音超出简谱两个下加点时只调整基准八度，首尾吉他实音保持不变', () => {
  const a = pair()
  for (const w of a) w.tonic = 'B'
  Object.assign(a[0].notes[0], { endMs: 30000, midi: 40 })
  Object.assign(a[1].notes[0], { startMs: 2000, midi: 88 })
  const { analysis, issues } = assemble(source, a)
  const score = compileAudioScore(analysis, issues)
  const decoded = decodeScoreFile(Buffer.from(score.baseLxmText))
  assert.ok(decoded.ok)
  assert.equal(analysis.keyRegions[0].oneMidi, 59)
  assert.equal(
    assemble(source, a, 'beforeSeams').analysis.keyRegions[0].oneMidi,
    71
  )
  assert.deepEqual(
    createPlaybackPlan(decoded.document).sounds.map((n) => n.midi),
    [40, 88]
  )
})
test('保留旧版显式延音；相同音高也汇总右窗候选，旧检查点可原样复算', () => {
  const a = pair()
  Object.assign(a[0].notes[0], { endMs: 30000, continues: true })
  Object.assign(a[1].notes[0], {
    startMs: 2000,
    continued: true,
    midi: 64,
    alternatives: [63]
  })
  const merged = assemble(source, a)
  assert.equal(merged.analysis.melody.length, 1)
  assert.equal(merged.issues.filter((q) => q.kind === 'pitch').length, 1)
  assert.equal(
    assemble(source, a, true).issues.some((q) => q.kind === 'pitch'),
    false
  )
})
test('未证实同一延音时拒绝拼接；重复、重叠、缺窗或缺失尾段均失败', () => {
  const changes: ((a: Answer[]) => void)[] = [
    (a) => {
      a[1].notes[0].voice = 'instrumental'
      a[1].sections[0].vocals = false
    },
    (a) => {
      a[1].notes[0].startMs = 1800
    },
    (a) => {
      a[1].notes[0].endMs = 2900
    },
    (a) => {
      a[1].notes[0].startMs = 2000
    },
    (a) => {
      a[1].notes[0].startMs = 2010
      a[1].notes[0].continued = true
    },
    (a) => {
      a[1].notes.push({ ...a[1].notes[0] })
    },
    (a) => {
      a[1].notes.push({ ...a[1].notes[0], startMs: 2440, endMs: 2600 })
    },
    (a) => {
      a[1].notes = []
    },
    (a) => {
      a.pop()
    },
    (a) => {
      a[1].sections[0].endMs--
    },
    (a) => {
      a[1].notes[0].endMs = 3001
    }
  ]
  for (const change of changes) {
    const a = pair()
    change(a)
    assert.throws(() => assemble(source, a), /AUDIO_INCOMPLETE/, String(change))
  }
})
test('即使疑点变少，单窗复核也不能消除两窗原始分歧或篡改延音标记', async () => {
  const a = pair()
  a[0].notes[0].alternatives = [67]
  a[0].notes.unshift({ ...a[0].notes[0], startMs: 100, endMs: 500 })
  for (const change of [{ midi: 67 }, { continues: true }]) {
    const candidate = structuredClone(a[0])
    candidate.notes[0].alternatives = []
    Object.assign(candidate.notes[1], change)
    const result = await reviewAnswers(
      source,
      a,
      {
        canReview: () => true,
        review: async () => candidate
      },
      new AbortController().signal
    )
    assert.equal(result, null)
  }
})
