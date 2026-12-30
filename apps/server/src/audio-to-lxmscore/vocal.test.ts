// @env node
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { AudioAnalysis, AudioIssue } from '@liuxianmao/lxm-editor'
import { z } from 'zod'
import type { VocalAnswer, GuitarTechniqueEvidence } from './vocal-schema.ts'
import {
  alignPerformance,
  validateVocalUnits,
  vocalSchema,
  type VocalAlignment
} from './vocal.ts'
import { vocalRequestSchema } from './vocal-schema.ts'

test('字音只接收有时间的唱词或明确未知，不接受大段正文、控制符和附加字段', () => {
  const parse = (text: string | null) =>
    vocalSchema.safeParse({
      syllables: [{ startMs: 100, endMs: 200, text }],
      accompaniment: []
    }).success
  assert.ok(parse('甲'))
  assert.ok(parse(null))
  assert.ok(!parse('甲\n乙'))
  assert.ok(!parse('甲'.repeat(40)))
  assert.ok(
    !vocalSchema.safeParse({ syllables: [], accompaniment: [], url: '' })
      .success
  )
  // 整窗传给模型的 JSON Schema 不能依赖特定语言的 Unicode 正则转义。
  assert.ok(!JSON.stringify(z.toJSONSchema(vocalSchema)).includes('pattern'))
})

test('旧版无技巧原答按原状回读，新请求明确返回空技巧数组，不能把缺失误当确认', () => {
  const old = { syllables: [], accompaniment: [] }
  assert.deepEqual(vocalSchema.parse(old), old)
  assert.ok(!vocalRequestSchema.safeParse(old).success)
  assert.ok(vocalRequestSchema.safeParse({ ...old, techniques: [] }).success)
})

// 选区跳过前 3 秒，在第 33 秒分窗；右窗多听 2 秒，
// 因而右窗 2,000 ms 恰好属于第二窗，不能再加一次左侧补听区。
const frame = (ms: number) => ms * 8
const note = (
  noteId: string,
  startMs: number,
  endMs: number,
  voice: 'lead' | 'instrumental' = 'lead'
) => ({
  noteId,
  startFrame: frame(startMs),
  endFrame: frame(endMs),
  voice,
  soundingMidi: 60
})
const analysis: AudioAnalysis = {
  schemaVersion: 1,
  source: {
    fileSha256: 'd'.repeat(64),
    sampleRate: 8000,
    validFrames: frame(38000),
    startFrame: frame(3000),
    endFrame: frame(38000)
  },
  layers: { melody: 'available', chords: 'unavailable' },
  sections: [],
  keyRegions: [],
  anchors: [],
  chords: [],
  melody: [
    note('i', 31000, 32000, 'instrumental'),
    note('a', 32800, 33000),
    note('b', 33000, 33300),
    note('c', 33300, 33700)
  ]
}
function answer(
  windowId: number,
  syllables: VocalAnswer['syllables'],
  accompaniment: VocalAnswer['accompaniment'] = []
) {
  return { windowId, performance: { syllables, accompaniment } }
}
const syllable = (text: string | null, startMs: number, endMs: number) => ({
  startMs,
  endMs,
  text
})

test('吉他技巧按主窗归属去重，证据不足只记有时间的中文疑点，不能混进扫弦和歌词', () => {
  const gesture = {
    startMs: 2100,
    endMs: 2400,
    kind: 'hammerOn' as const,
    midi: 65,
    targetMidi: 67,
    string: 1,
    fret: 1,
    targetFret: 3
  }
  const techniques = [
    { ...gesture, startMs: 1900, endMs: 2050 },
    gesture,
    {
      ...gesture,
      startMs: 2500,
      endMs: 2800,
      kind: 'harmonic' as const,
      string: null,
      fret: null,
      targetFret: null,
      targetMidi: null
    },
    { ...gesture, startMs: 2900, endMs: 3100, kind: 'pullOff' as const }
  ]
  const issues: AudioIssue[] = []
  const second = {
    windowId: 1,
    performance: { ...answer(1, []).performance, techniques }
  }
  const result = alignPerformance(analysis, [answer(0, []), second], issues)
  const expected: GuitarTechniqueEvidence = {
    startFrame: frame(33100),
    endFrame: frame(33400),
    kind: 'hammerOn',
    midi: 65,
    targetMidi: 67,
    string: 1,
    fret: 1,
    targetFret: 3
  }
  assert.deepEqual(result.techniques, [expected])
  assert.deepEqual(result.lyrics, [])
  assert.deepEqual(result.accompaniment, [])
  assert.deepEqual(
    issues.map((i) => i.startFrame),
    [frame(33100), frame(33500), frame(33900)]
  )
  assert.match(issues[0].reason, /击弦/)
  assert.match(issues[1].reason, /泛音/)
  assert.match(issues[2].reason, /勾弦/)
  assert.ok(
    !vocalSchema.safeParse({
      ...second.performance,
      techniques: [{ ...gesture, string: 7 }]
    }).success
  )
})

test('缺窗、重复窗、越出短尾窗、逆序、空区间或奏法属性矛盾时拒绝分层', () => {
  const first = answer(0, [])
  const last = answer(1, [])
  for (const bad of [
    [first],
    [first, first],
    [first, { windowId: 1 }],
    [first, answer(1, [syllable('甲', 6900, 7001)])],
    [first, answer(1, [syllable('甲', 2000, 2000)])],
    [
      first,
      answer(1, [syllable('甲', 2300, 2400), syllable('乙', 2000, 2100)])
    ],
    [
      answer(
        0,
        [],
        [
          {
            startMs: 100,
            endMs: 350,
            kind: 'pluck',
            midi: null,
            direction: 'up'
          }
        ]
      ),
      last
    ]
  ]) {
    assert.throws(() => alignPerformance(analysis, bad, []), /AUDIO_INCOMPLETE/)
  }
})
test('跨界拖腔只在首个主唱音记一次，保留同一个音上的两个短字和字序', () => {
  const issues: AudioIssue[] = []
  const trace: VocalAlignment[] = []
  const evidence = alignPerformance(
    analysis,
    [
      answer(0, [syllable('甲', 29800, 30300), syllable('乙', 30300, 30500)]),
      answer(1, [
        syllable('甲', 1800, 2300),
        syllable('乙', 2300, 2500),
        syllable('丙', 2500, 2700)
      ])
    ],
    issues,
    trace
  )
  assert.deepEqual(evidence.lyrics, [
    { noteId: 'a', text: '甲' },
    { noteId: 'c', text: '乙丙' }
  ])
  assert.deepEqual(issues, [])
  assert.deepEqual(trace[0], {
    windowId: 0,
    index: 0,
    startFrame: frame(32800),
    endFrame: frame(33300),
    noteIds: ['a', 'b'],
    lyricNoteIds: ['a']
  })
})

test('同一时间段里合写多字，仅在有等量主唱起音时按序拆开，保留原始区间和待校提示', () => {
  const issues: AudioIssue[] = []
  const trace: VocalAlignment[] = []
  const { lyrics } = alignPerformance(
    analysis,
    [answer(0, []), answer(1, [syllable('甲乙', 2000, 2700)])],
    issues,
    trace
  )
  assert.deepEqual(lyrics, [
    { noteId: 'b', text: '甲' },
    { noteId: 'c', text: '乙' }
  ])
  assert.deepEqual(trace[0].lyricNoteIds, ['b', 'c'])
  assert.equal(issues[0].startFrame, frame(33000))
  assert.equal(issues[0].endFrame, frame(33700))
})

test('二期可逆回读：外文单元不按字符拆，拒绝错序、漏字、额外切分与错绑', () => {
  const alignments: VocalAlignment[] = []
  const result = alignPerformance(
    analysis,
    [
      answer(0, [syllable('ka', 29800, 29910), syllable('na', 29910, 30000)]),
      answer(1, [syllable('甲乙', 2000, 2700)])
    ],
    [],
    alignments,
    { version: 2 }
  )
  assert.deepEqual(
    alignments.map((x) => x.lyricUnits),
    [['ka'], ['na'], ['甲', '乙']]
  )
  const valid = { ...result, alignments }
  validateVocalUnits(valid)
  for (const change of [
    (x: typeof valid) => x.alignments[0].lyricUnits?.push(''),
    (x: typeof valid) => {
      // 按 noteId 汇总后原文仍相同，但同一音的第二条听写已被挪到后面的音之后。
      x.alignments.push(...x.alignments.splice(1, 1))
    },
    (x: typeof valid) => delete x.alignments[0].lyricUnits,
    (x: typeof valid) => x.alignments[1].lyricNoteIds.splice(0, 1, 'b'),
    (x: typeof valid) => x.alignments[2].lyricUnits?.reverse(),
    (x: typeof valid) => x.lyrics.pop(),
    (x: typeof valid) => x.lyrics.reverse(),
    (x: typeof valid) => {
      x.alignments[2].lyricUnits = ['k', 'a']
      x.lyrics[1].text = 'k'
      x.lyrics[2].text = 'a'
    }
  ]) {
    const bad = structuredClone(valid)
    change(bad)
    assert.throws(() => validateVocalUnits(bad), /AUDIO_INCOMPLETE/)
  }
})

test('二期换气后字首落在前音内且原音同步重起，拖至后音只写一次；无旁证沿用旧绑定', () => {
  const song = {
    ...analysis,
    melody: [note('x', 33000, 33340), note('y', 33350, 33700)]
  }
  const words = [answer(0, []), answer(1, [syllable('甲', 2190, 2660)])]
  const pcm = Buffer.alloc(2 * (song.source.endFrame - song.source.startFrame))
  const strike = (ms: number) => {
    const offset = frame(ms) - song.source.startFrame
    pcm.fill(32, offset * 2, (offset + frame(50)) * 2)
  }
  const run = (data?: Buffer, input = song, answers = words) => {
    const trace: VocalAlignment[] = []
    alignPerformance(input, answers, [], trace, { version: 2, pcm: data })
    return trace
  }
  assert.deepEqual(run()[0].noteIds, ['y'])
  assert.deepEqual(run(pcm)[0].noteIds, ['y'])
  strike(33190)
  assert.deepEqual(run(pcm), [
    {
      windowId: 1,
      index: 0,
      startFrame: frame(33190),
      endFrame: frame(33660),
      noteIds: ['x', 'y'],
      lyricNoteIds: ['x'],
      lyricUnits: ['甲']
    }
  ])
  // 不能将词内、未知字之后或只有尾部接触的混音冲击当作新乐句。
  const continuous = {
    ...song,
    melody: [note('p', 32700, 32990), ...song.melody]
  }
  assert.deepEqual(run(pcm, continuous)[0].noteIds, ['y'])
  assert.deepEqual(
    run(pcm, song, [
      answer(0, []),
      answer(1, [syllable(null, 2000, 2180), syllable('甲', 2190, 2660)])
    ])[0].noteIds,
    ['y']
  )
  const tail = {
    ...song,
    melody: [note('x', 33000, 33240), song.melody[1]]
  }
  assert.deepEqual(run(pcm, tail)[0].noteIds, ['y'])
  // 冲击出现在前音末尾，即便超过 80 ms、占前音三分之一，也可能只是
  // 上一字的收尾。前段自身不能满足拖腔覆盖要求时，不扩大证据范围。
  const short = {
    ...song,
    melody: [note('x', 33010, 33295), song.melody[1]]
  }
  assert.deepEqual(run(pcm, short)[0].noteIds, ['y'])
  strike(33350)
  assert.deepEqual(run(pcm)[0].noteIds, ['y'])
  assert.throws(() => run(pcm.subarray(2)), /AUDIO_INCOMPLETE/)
})

test('擦到前音尾部的字优先对齐新起音；去除窗边漂移导致的重复，保留真的重唱', () => {
  const left = answer(0, [
    syllable('甲', 29800, 29960),
    syllable('乙', 29960, 30280)
  ])
  const right = answer(1, [
    syllable('乙', 2010, 2270),
    syllable('乙', 2270, 2660)
  ])
  const frozen = structuredClone([left, right])
  const result = alignPerformance(analysis, [left, right], [])
  assert.deepEqual(result.lyrics, [
    { noteId: 'a', text: '甲' },
    { noteId: 'b', text: '乙' },
    { noteId: 'c', text: '乙' }
  ])
  assert.deepEqual([left, right], frozen)
})

test('器乐与换气不借前后音，未知字只提示；相交但时间不同的跨窗冲突留空', () => {
  const issues: AudioIssue[] = []
  const { lyrics } = alignPerformance(
    analysis,
    [
      answer(0, [
        syllable('甲', 28000, 28100),
        syllable('乙', 29700, 29800),
        syllable('丙', 29960, 30280)
      ]),
      answer(1, [syllable('丁', 2010, 2270), syllable(null, 2300, 2600)])
    ],
    issues
  )
  assert.deepEqual(lyrics, [])
  assert.equal(issues.length, 4)
  assert.ok(issues.every((i) => i.kind === 'layer'))
})

test('器乐末尾的一小段拖音擦到主唱，不能将整字前移或后挪到无依据的起音', () => {
  const issues: AudioIssue[] = []
  const evidence = alignPerformance(
    analysis,
    [
      answer(0, [syllable('甲', 28800, 29805)]),
      answer(1, [syllable('乙', 2690, 3120)])
    ],
    issues
  )
  assert.deepEqual(evidence.lyrics, [])
  assert.equal(issues.length, 2)
})

test('后一个起音距离较近但只碰到收尾时，仍使用实际承载该字的持续音', () => {
  const long = {
    ...analysis,
    melody: [note('x', 33000, 33700), note('y', 33700, 34100)]
  }
  const { lyrics } = alignPerformance(
    long,
    [
      answer(0, []),
      answer(1, [syllable('甲', 2000, 2410), syllable('乙', 2410, 2720)])
    ],
    []
  )
  assert.deepEqual(lyrics, [{ noteId: 'x', text: '甲乙' }])
})

test('跨音节比较两个相邻的实际起音；首字不抢占更贴合次字的主唱音', () => {
  const song = {
    ...analysis,
    melody: [note('x', 33000, 33400), note('y', 33400, 34200)]
  }
  const words = [
    answer(0, []),
    answer(1, [syllable('甲', 2230, 2520), syllable('乙', 2520, 2890)])
  ]
  const { lyrics } = alignPerformance(song, words, [])
  assert.deepEqual(lyrics, [
    { noteId: 'x', text: '甲' },
    { noteId: 'y', text: '乙' }
  ])
  // 实际只有持续音时保留原字序，不从相邻的器乐伪造一次主唱重起。
  const sustained = {
    ...song,
    melody: [note('i', 33000, 33400, 'instrumental'), song.melody[1]]
  }
  assert.deepEqual(alignPerformance(sustained, words, []).lyrics, [
    { noteId: 'y', text: '甲乙' }
  ])
})

test('连续分解段以实听核心区为准，跨窗不创造吉他重起；独立拨弦、扫弦保留已知信息', () => {
  const pluck = (
    startMs: number,
    endMs: number,
    midi: number | null = null
  ) => ({ startMs, endMs, kind: 'pluck' as const, direction: null, midi })
  const strum = {
    startMs: 4700,
    endMs: 5400,
    kind: 'strum' as const,
    direction: 'down' as const,
    midi: null
  }
  const evidence = alignPerformance(
    analysis,
    [
      answer(0, [], [pluck(1000, 32000)]),
      answer(1, [], [pluck(0, 3200), pluck(3300, 3600, 50), strum])
    ],
    []
  )
  assert.deepEqual(evidence.accompaniment, [
    { startFrame: frame(4000), endFrame: frame(34200), kind: 'pluck' },
    {
      startFrame: frame(34300),
      endFrame: frame(34600),
      kind: 'pluck',
      midi: 50
    },
    {
      startFrame: frame(35700),
      endFrame: frame(36400),
      kind: 'strum',
      direction: 'down'
    }
  ])
})
