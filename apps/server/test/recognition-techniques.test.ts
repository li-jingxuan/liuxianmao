import assert from 'node:assert/strict'
import { it } from 'node:test'
import {
  CURRENT_SCHEMA_VERSION,
  LXM_TECHNIQUE_TYPES,
  SCORE_DOCUMENT_SCHEMA,
  copyChordPreset,
  createDocumentIdFactory,
  createPlaybackPlan,
  createTuningPreset,
  decodeScoreFile,
  validateTechnique,
  type ILXMDocument,
  type ILXMFret,
  type ILXMMeasure,
  type ILXMTrack
} from '@liuxianmao/lxm-editor'
import { z } from 'zod'
import {
  techniqueSchema,
  type RecognizedTechnique
} from '../src/image-to-lxmscore/model/techniques.ts'
import { applyTechniques } from '../src/image-to-lxmscore/score/techniques.ts'
import type { ScoreContext } from '../src/image-to-lxmscore/score/context.ts'

type Bar = {
  frets: ILXMFret[][]
  techniques?: RecognizedTechnique[]
  chord?: string
  barline?: ILXMMeasure['barline']
  pad?: boolean
}

/**
 * 小节内的数组从一弦起排，空数组表示没有逐弦音。直接构造完成合并和指法绑定的上下文，
 * 隔离其他识谱层的复核与计数，仍使用真实 ID 工厂、文档解码和试听入口检查合谱结果。
 */
function convert(...pages: Bar[][]) {
  const track: ILXMTrack = {
    id: 'guitar',
    name: '吉他',
    instrument: 'guitar',
    capo: 2,
    tuning: createTuningPreset('standard'),
    startBarline: 'none',
    measures: [],
    techniques: [],
    numberedMarks: []
  }
  const document: ILXMDocument = {
    schema: SCORE_DOCUMENT_SCHEMA,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    documentRevision: 1,
    score: {
      id: 'score',
      title: '技巧',
      arranger: '',
      keySignature: null,
      meta: {},
      tracks: [track]
    }
  }
  const ids = createDocumentIdFactory(document)
  const context: ScoreContext = { track, ids, measures: [] }
  const counts: number[] = []
  const reviews: { measure: number; beat?: number; message: string }[] = []
  for (const [pageIndex, bars] of pages.entries()) {
    const page = {
      kind: 'tab' as const,
      measures: bars.map(({ frets, techniques }) => ({
        techniques: techniques?.map((item) => techniqueSchema.parse(item)),
        beats: frets.map((chord) => ({
          rhythm: { base: 'quarter' as const, dots: 1 },
          notes: chord.map((fret, index) => ({ string: index + 1, fret }))
        }))
      }))
    }
    for (const [local, { chord, barline, pad }] of bars.entries()) {
      const source = page.measures[local]
      const beats = pad
        ? [...source.beats, { rhythm: source.beats[0].rhythm, notes: [] }]
        : source.beats
      const measure: ILXMMeasure = {
        id: ids.createMeasureId(),
        timeSignature: { numerator: beats.length * 3, denominator: 8 },
        barline: barline ?? 'single',
        chordSymbols: [],
        lyrics: [],
        tuplets: [],
        numberedVoice: { events: [], tuplets: [] },
        beats: beats.map(({ rhythm, notes }, index) => ({
          id: ids.createBeatId(),
          tick: index * 1440,
          rhythm,
          kind: notes.length ? 'notes' : 'rest',
          notes: notes.map((note) => ({ id: ids.createNoteId(), ...note }))
        }))
      }
      if (chord)
        measure.chordSymbols.push({
          id: ids.createChordSymbolId(),
          beatId: measure.beats[0].id,
          display: 'nameAndDiagram',
          chord: copyChordPreset(chord)!
        })
      const measureNumber = track.measures.push(measure)
      counts.push(0)
      context.measures.push({
        page,
        source,
        pageNumber: pageIndex + 1,
        localNumber: local + 1,
        measureNumber,
        measure,
        invalid: (reason) => new Error(`第 ${local + 1} 小节${reason}`),
        review: (message, beat) =>
          reviews.push({ measure: measureNumber, beat, message }),
        count(layer, amount = 1) {
          assert.equal(layer, 'techniques')
          counts[measureNumber - 1] += amount
        }
      })
    }
  }
  applyTechniques(context)
  const decoded = decodeScoreFile(Buffer.from(JSON.stringify(document)))
  assert.ok(decoded.ok, decoded.ok ? undefined : decoded.errors.join('、'))
  for (const item of track.techniques)
    assert.deepEqual(validateTechnique(track, item, item.id), { ok: true })
  return { track, items: track.techniques, reviews, counts }
}

const note = { beat: 1, string: 1 }
const pair = { beat: 1, toMeasure: 1, toBeat: 2 }
const arrow = {
  type: 'arpeggio',
  beat: 1,
  minString: 1,
  maxString: 5,
  direction: 'ascending'
} as const
const strum = {
  type: 'strum',
  beat: 1,
  minString: 1,
  maxString: 5,
  stroke: 'down'
} as const
const arc = { type: 'traversalTie', ...pair } as const
const hammer = { type: 'hammerOn', beat: 2, string: 1 } as const

it('技巧单项使用封闭的 anyOf 结构，拒绝多余字段、漏填终点和混用跨页标记', () => {
  const schema = z.toJSONSchema(techniqueSchema)
  assert.ok(schema.anyOf?.length)
  assert.equal(schema.oneOf, undefined)
  for (const branch of schema.anyOf) {
    assert.equal(branch.additionalProperties, false)
    assert.ok(branch.properties)
    assert.deepEqual(branch.required, Object.keys(branch.properties))
  }
  assert.equal(
    techniqueSchema.safeParse({ ...hammer, id: 'note' }).success,
    false
  )
  assert.equal(
    techniqueSchema.safeParse({ type: 'tie', ...note }).success,
    false
  )
  assert.equal(
    techniqueSchema.safeParse({ ...arc, edge: 'incoming' }).success,
    false
  )
})

it('全部 17 类技巧逐项检查有效目标、无效端点、参数与覆盖计数', () => {
  const cases: [RecognizedTechnique, ILXMFret[][], ILXMFret[][]][] = [
    [{ type: 'bend', ...note, semitones: 2 }, [[3]], [[]]],
    [{ type: 'vibrato', ...note }, [[3]], [['-']]],
    [{ type: 'naturalHarmonic', ...note }, [[7]], [[]]],
    [{ type: 'artificialHarmonic', ...note }, [[3]], [[]]],
    [{ type: 'tapping', ...note }, [[4]], [['-']]],
    [{ type: 'trill', ...note, auxiliaryFret: 5 }, [[3]], [[5]]],
    [hammer, [[0], [3]], [[3], [0]]],
    [{ type: 'pullOff', string: 1, ...pair }, [[3], [0]], [[0], [3]]],
    [{ type: 'slideUp', string: 1, ...pair }, [[1], [2]], [[2], [2]]],
    [{ type: 'slideDown', string: 1, ...pair }, [[2], [1]], [[1], [2]]],
    [{ type: 'tie', string: 1, ...pair }, [[0], [0]], [[1], [0]]],
    [{ type: 'pickStroke', beat: 1, stroke: 'up' }, [[0]], [[0, 1]]],
    [{ type: 'palmMute', ...pair }, [[3], [0]], [[], [0]]],
    [{ type: 'letRing', ...pair }, [[3], [0]], [[3], []]]
  ]
  for (const [mark, valid, invalid] of cases) {
    const result = convert([{ frets: valid, techniques: [mark] }])
    assert.deepEqual(result.reviews, [], mark.type)
    assert.deepEqual(result.counts, [1])
    const [item] = result.items
    assert.equal(item.type, mark.type)
    if ('fromNoteId' in item) assert.equal(item.fromNoteId, 'note-2-1')
    if ('toNoteId' in item) assert.equal(item.toNoteId, 'note-2-2')
    if (item.type === 'trill') assert.equal(item.auxiliaryFret, 5)
    if (item.type === 'bend') assert.equal(item.semitones, 2)
    if (item.type === 'pickStroke') assert.equal(item.stroke, 'up')
    const rejected = convert([{ frets: invalid, techniques: [mark] }])
    assert.deepEqual(rejected.items, [], mark.type)
    assert.deepEqual(rejected.counts, [0])
    assert.equal(rejected.reviews.length, 1, mark.type)
    assert.equal(rejected.reviews[0].beat, mark.beat)
  }
  const arrows = convert([
    {
      chord: 'C',
      frets: [[], []],
      techniques: [arc, strum, { ...arrow, beat: 2 }]
    }
  ])
  assert.deepEqual(arrows.reviews, [])
  assert.deepEqual(arrows.counts, [3])
  assert.deepEqual(
    new Set([
      ...cases.map(([item]) => item.type),
      ...arrows.items.map(({ type }) => type)
    ]),
    new Set(LXM_TECHNIQUE_TYPES)
  )
  assert.throws(
    () => convert([{ frets: [[]], techniques: [{ ...arrow, maxString: 7 }] }]),
    /第 1 小节的琶音弦区间无效。/
  )
  const rejected = convert([
    { frets: [[], []], techniques: [arc, { ...strum, minString: 0 }] }
  ])
  assert.deepEqual(rejected.counts, [0])
  assert.equal(rejected.reviews.length, 2)
})

it('BUG-114 两个纯箭头使用前页指法，第二拍延续五弦，区间技巧不得经过这些空拍', () => {
  const { track, counts, reviews } = convert(
    [{ chord: 'C', frets: [[0]] }],
    [
      {
        frets: [[], []],
        techniques: [
          arc,
          arrow,
          { ...arrow, beat: 2 },
          { type: 'palmMute', ...pair },
          { type: 'letRing', ...pair }
        ]
      }
    ]
  )
  assert.deepEqual(counts, [0, 3])
  assert.deepEqual(
    reviews.map(({ measure, beat }) => [measure, beat]),
    [
      [2, 1],
      [2, 1]
    ]
  )
  assert.ok(reviews.every(({ message }) => message.includes('休止')))
  const bar = track.measures[1]
  assert.ok(
    bar.beats.every((beat) => beat.kind === 'rest' && !beat.notes.length)
  )
  const sounds = createPlaybackPlan(track).sounds.filter(
    (sound) => sound.measureId === bar.id
  )
  assert.deepEqual(
    sounds.map(({ midi }) => midi),
    [50, 54, 57, 62, 66]
  )
  assert.ok(
    sounds.every(
      (sound) =>
        sound.beatId === bar.beats[0].id &&
        sound.noteId === null &&
        sound.endTick === 4320 &&
        sound.techniques.includes('traversalTie')
    )
  )
})

it('一端为纯箭头时保留拍间弧线，两端逐弦音只连接交集内同音，展开仍只计一处', () => {
  const techniques = [arrow, { ...strum, beat: 2 }, arc]
  for (const frets of [
    [[], [0]],
    [[0], []]
  ] as ILXMFret[][][]) {
    const { items, track } = convert([{ chord: 'C', frets, techniques }])
    assert.equal(items[1].type, 'traversalTie')
    assert.deepEqual(
      track.measures[0].beats.map((beat) => beat.notes.map(({ fret }) => fret)),
      frets
    )
  }
  const { items, counts, reviews } = convert([
    {
      chord: 'C',
      frets: [
        ['x', 'x', 3, 1, 0, 2],
        [0, 1, 2, 2, 1, 2]
      ],
      techniques
    }
  ])
  assert.deepEqual(reviews, [])
  assert.deepEqual(counts, [3])
  assert.deepEqual(
    items.flatMap((item) =>
      item.type === 'tie' ? [[item.fromNoteId, item.toNoteId]] : []
    ),
    [
      ['note-2-1', 'note-2-7'],
      ['note-2-2', 'note-2-8']
    ]
  )
})

it('指法不清、换和弦变音、箭头无交集或不相邻时不猜连接，保留箭头及原音', () => {
  const link = { ...arc, toMeasure: 2, toBeat: 1 }
  for (const [first, second] of [
    [{ frets: [[]] }, { frets: [[]] }],
    [
      { chord: 'C', frets: [['x']] },
      { chord: 'G', frets: [['x']] }
    ],
    [{ chord: 'C', frets: [[], []] }, { frets: [[]] }],
    [{ chord: 'C', frets: [[2]] }, { frets: [[]] }]
  ] as [Bar, Bar][]) {
    const { track, counts, reviews } = convert([
      { ...first, techniques: [arrow, link] },
      { ...second, techniques: [arrow] }
    ])
    assert.deepEqual(counts, [1, 1])
    assert.equal(reviews.length, 1)
    assert.deepEqual(
      track.measures.map((bar) =>
        bar.beats.map((beat) => beat.notes.map(({ fret }) => fret))
      ),
      [first.frets, second.frets]
    )
  }
  const separate = convert([
    {
      chord: 'C',
      frets: [[], []],
      techniques: [
        { ...arrow, maxString: 2 },
        { ...arrow, beat: 2, minString: 3 },
        arc
      ]
    }
  ])
  assert.deepEqual(separate.counts, [2])
  assert.equal(separate.reviews.length, 1)
})

it('弧线跳过推弦已变音的弦，保留未变音的其他弦，逐弦延音失败时给出复核', () => {
  const bend = { type: 'bend', ...note, semitones: 2 } as const
  const { items, track } = convert([
    {
      frets: [
        [3, 1],
        [3, 1]
      ],
      techniques: [arrow, { ...arrow, beat: 2 }, arc, bend]
    }
  ])
  const ties = items.filter((item) => item.type === 'tie')
  assert.equal(ties.length, 1)
  assert.ok(ties[0].type === 'tie')
  assert.equal(ties[0].fromNoteId, track.measures[0].beats[0].notes[1].id)
  assert.deepEqual(
    createPlaybackPlan(track)
      .sounds.map((sound) => sound.string)
      .sort(),
    [1, 1, 2]
  )
  const rejected = convert([
    {
      frets: [[3], [3]],
      techniques: [bend, { type: 'tie', string: 1, ...pair }]
    }
  ])
  assert.deepEqual(rejected.counts, [1])
  assert.equal(rejected.reviews.length, 1)
})

it('跨页只连接相邻页首尾唯一同类同弦端点，反复跳回时重新起音', () => {
  const out = { type: 'tie', ...note, edge: 'outgoing' } as const
  const incoming = { ...out, edge: 'incoming' } as const
  const start: Bar = { frets: [[2]], techniques: [out] }
  const end: Bar = {
    frets: [[2]],
    techniques: [incoming],
    barline: 'repeatEnd'
  }
  const valid = convert([start], [end])
  assert.deepEqual(valid.counts, [1, 1])
  assert.equal(valid.items.length, 1)
  assert.deepEqual(
    createPlaybackPlan(valid.track).sounds.map(({ startTick, endTick }) => [
      startTick,
      endTick
    ]),
    [
      [0, 2880],
      [2880, 5760]
    ]
  )
  for (const rejected of [
    convert([start], [{ ...end, techniques: [incoming, incoming] }]),
    convert([start], [{ ...end, techniques: [{ ...incoming, string: 2 }] }]),
    convert([start], [{ ...end, frets: [[3]] }]),
    convert([start], [{ frets: [[2]] }], [end]),
    convert([{ ...start, pad: true }], [end]),
    convert(
      [start],
      [{ ...end, frets: [[2], [2]], techniques: [{ ...incoming, beat: 2 }] }]
    )
  ]) {
    assert.deepEqual(rejected.items, [])
    assert.ok(rejected.reviews.length >= 2)
  }
})

it('跨页纯箭头匹配在补音之前，歧义时两端均保留空拍并提示复核', () => {
  const out = { type: 'traversalTie', beat: 1, edge: 'outgoing' } as const
  const incoming = { ...out, edge: 'incoming' } as const
  const first: Bar = { chord: 'C', frets: [[]], techniques: [arrow, out] }
  const second: Bar = { frets: [[]], techniques: [incoming, arrow] }
  const matched = convert([first], [second])
  assert.deepEqual(matched.counts, [2, 2])
  assert.deepEqual(
    matched.items.map((item) => item.type),
    ['arpeggio', 'traversalTie', 'arpeggio']
  )
  const ambiguous = convert(
    [first],
    [{ ...second, techniques: [incoming, incoming, arrow] }]
  )
  assert.deepEqual(ambiguous.counts, [1, 1])
  assert.ok(
    ambiguous.track.measures.every(({ beats }) => !beats[0].notes.length)
  )
  assert.equal(ambiguous.reviews.length, 3)
})

it('BUG-104 只给目标音的击弦沿用跨页同弦前音，反复起点不阻断首次演奏', () => {
  const { items, reviews, track } = convert(
    [{ frets: [[0]], barline: 'repeatStart' }],
    [
      {
        frets: [[3], [0]],
        barline: 'repeatEnd',
        techniques: [
          { ...hammer, beat: 1 },
          { ...arrow, beat: 2 }
        ]
      }
    ]
  )
  assert.deepEqual(reviews, [])
  assert.deepEqual(items[0], {
    id: 'technique-2-1',
    type: 'hammerOn',
    fromNoteId: 'note-2-1',
    toNoteId: 'note-2-2'
  })
  assert.equal(items[1].type, 'arpeggio')
  assert.deepEqual(
    createPlaybackPlan(track)
      .sounds.filter((sound) => sound.noteId === 'note-2-2')
      .map((sound) => sound.attack),
    ['hammerOn', 'pluck']
  )
})

it('BUG-104 预留重复及无效项编号，保留越界错误和无连接补音文案', () => {
  const target = { ...hammer, beat: 1 }
  const result = convert(
    [{ frets: [[0]], pad: true }],
    [
      {
        frets: [[2], []],
        techniques: [
          { ...arrow, beat: 2 },
          target,
          target,
          { ...arrow, beat: 2 }
        ]
      }
    ]
  )
  assert.deepEqual(
    result.items.map(({ id }) => id),
    ['technique-2-3']
  )
  assert.deepEqual(result.counts, [0, 1])
  assert.ok(result.reviews.every((review) => review.measure === 2))
  assert.deepEqual(
    new Set(result.reviews.map(({ message }) => message)),
    new Set([
      '第 1 弦有重复的击弦标记，已忽略重复项，请核对。',
      '第 1 弦缺少先低后高的两个确定品位，已保留原音符，请核对并补标击弦。',
      '琶音缺少起音，已在第 1、2、3、4、5 弦补入 x，请核对和弦指法。',
      '同拍有重复的琶音标记，已保留第一个，请核对弦区间和方向。'
    ])
  )
  assert.throws(
    () => convert([{ frets: [[0]], pad: true, techniques: [hammer] }]),
    /第 1 小节的演奏技巧指向不存在的节拍。/
  )
  assert.throws(
    () => convert([{ frets: [[0]], techniques: [{ ...target, string: 0 }] }]),
    /第 1 小节的击弦弦号无效。/
  )
})

it('不合法的参数、重复泛音、越界终点与跨休止滑音逐项复核，不影响后续技巧', () => {
  const { reviews, items, counts } = convert([
    {
      frets: [[7], [], [9]],
      techniques: [
        { type: 'bend', ...note, semitones: 3 },
        { type: 'trill', ...note, auxiliaryFret: 1.5 },
        { type: 'trill', ...note, auxiliaryFret: 25 },
        { type: 'naturalHarmonic', ...note },
        { type: 'artificialHarmonic', ...note },
        { type: 'slideDown', ...note, toMeasure: 1, toBeat: 3 },
        { type: 'letRing', beat: 1, toMeasure: 2, toBeat: 1 },
        { type: 'vibrato', beat: 3, string: 1 }
      ]
    }
  ])
  assert.equal(reviews.length, 6)
  assert.deepEqual(counts, [2])
  assert.deepEqual(
    items.map(({ type }) => type),
    ['naturalHarmonic', 'vibrato']
  )
})
