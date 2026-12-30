// @env node
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { digest } from './call-journal.ts'
import { windows, type Source } from './analysis.ts'
import { reviewVocalEvidence, type VocalReview } from './vocal-review.ts'

// 所有数据都是人工构造的无曲调单字。主窗从 3 秒开始；短片段从 4 秒、
// 4.1 秒开始，二者都能覆盖绝对时间 5–5.3 秒的未知字。
const source: Source = {
  fileSha256: 'a'.repeat(64),
  sampleRate: 8000,
  validFrames: 80000,
  startFrame: 24000,
  endFrame: 72000
}
const original = {
  windowId: 0,
  performance: {
    syllables: [
      { startMs: 1600, endMs: 1990, text: '甲' },
      { startMs: 2000, endMs: 2300, text: null },
      { startMs: 2400, endMs: 2600, text: '乙' }
    ],
    accompaniment: []
  }
}
function review(offset: number, text = '丙'): VocalReview {
  const answer = {
    windowId: 0,
    syllables: [{ startMs: 1000 - offset, endMs: 1300 - offset, text }]
  }
  return {
    fileSha256: source.fileSha256,
    originalDigest: digest(original),
    digest: digest(answer),
    sourceWindow: windows(source)[0],
    left: 32000 + 8 * offset,
    right: 48000,
    indices: [1],
    answer
  }
}
test('两种裁窗独立听到相同字，修订仅作用于待辨项，保留证据位置，不改原答', () => {
  const frozen = structuredClone(original)
  const reviews = [review(0), review(100)]
  const { evidence, corrections } = reviewVocalEvidence(
    source,
    [original],
    reviews
  )
  assert.deepEqual(original, frozen)
  assert.equal(evidence[0].performance.syllables[1].text, '丙')
  assert.equal(corrections.length, 1)
  assert.deepEqual(
    corrections[0].references.map((r) => r.digest),
    reviews.map((r) => r.digest)
  )
  assert.equal(corrections[0].index, 1)
})

test('两份短窗在疑点后给出相同连续字和一致的局部偏移，整组用一份实测值，遇冲突立即停止', () => {
  const main = {
    windowId: 0,
    performance: {
      accompaniment: [],
      syllables: ['甲', '乙', '丙', '丁'].map((text, i) => ({
        text,
        startMs: 1500 + i * 400,
        endMs: 1800 + i * 400
      }))
    }
  }
  const reviews = [0, 100].map((offset) => {
    const answer = {
      windowId: 0,
      syllables: main.performance.syllables.map(({ text, startMs }, i) => ({
        text: i === 3 ? '戊' : text,
        startMs: startMs - 1000 - offset + 150 + offset / 2,
        endMs: startMs - 1000 - offset + 390 + offset / 2
      }))
    }
    return {
      ...review(offset),
      right: 56000,
      indices: [0],
      answer,
      digest: digest(answer),
      originalDigest: digest(main)
    }
  })
  const { evidence, corrections } = reviewVocalEvidence(source, [main], reviews)
  assert.deepEqual(
    evidence[0].performance.syllables.map((w) => w.startMs),
    [1650, 2050, 2450, 2700]
  )
  assert.deepEqual(
    corrections.map((c) => c.index),
    [0, 1, 2]
  )
})

test('单次文字复听、异字、重复复听或回执错配均不能成为同源双证据', () => {
  for (const reviews of [[review(0)], [review(0), review(100, '戊')]]) {
    const { evidence, corrections } = reviewVocalEvidence(
      source,
      [original],
      reviews
    )
    assert.deepEqual(evidence, [original])
    assert.deepEqual(corrections, [])
  }
  for (const bad of [
    review(0),
    { ...review(100), digest: '0'.repeat(64) },
    { ...review(100), left: 0 },
    { ...review(100), fileSha256: 'b'.repeat(64) }
  ])
    assert.throws(
      () => reviewVocalEvidence(source, [original], [review(0), bad]),
      /AUDIO_INCOMPLETE/
    )
})

test('独立听写能证实外文切分且拼回原文时，按实际起音拆分，不引入新字符', () => {
  const text = structuredClone(original)
  const main = {
    ...text,
    performance: {
      ...text.performance,
      syllables: [{ startMs: 2000, endMs: 2400, text: 'Luma' }]
    }
  }
  const answer = {
    windowId: 0,
    syllables: [
      { startMs: 1000, endMs: 1190, text: 'lu' },
      { startMs: 1200, endMs: 1400, text: 'ma' }
    ]
  }
  const candidate = {
    ...review(0),
    answer,
    digest: digest(answer),
    originalDigest: digest(main),
    indices: [0]
  }
  const { evidence, corrections } = reviewVocalEvidence(
    source,
    [main],
    [candidate]
  )
  assert.deepEqual(
    evidence[0].performance.syllables.map((s) => [s.startMs, s.text]),
    [
      [2000, 'lu'],
      [2200, 'ma']
    ]
  )
  assert.equal(corrections[0].kind, 'split')
  const other = {
    windowId: 0,
    syllables: answer.syllables.map((s) => ({ ...s, text: 'x' }))
  }
  assert.deepEqual(
    reviewVocalEvidence(
      source,
      [main],
      [{ ...candidate, answer: other, digest: digest(other) }]
    ).corrections,
    []
  )
})
