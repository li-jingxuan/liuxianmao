import assert from 'node:assert/strict'
import { it } from 'node:test'
import {
  CURRENT_SCHEMA_VERSION,
  SCORE_DOCUMENT_SCHEMA,
  createDocumentIdFactory,
  createTuningPreset,
  decodeScoreFile,
  type ILXMDocument,
  type ILXMMeasure,
  type ILXMRhythm,
  type ILXMTrack
} from '@liuxianmao/lxm-editor'
import {
  numberedEventSchema,
  numberedMarkSchema,
  type RecognizedNumberedEvent,
  type RecognizedNumberedMark
} from '../src/image-to-lxmscore/model/numbered.ts'
import { applyNumbered } from '../src/image-to-lxmscore/score/numbered.ts'

const quarter = { base: 'quarter', dots: 0 } as const
const dotted = { base: 'quarter', dots: 1 } as const
const eighth = { base: 'eighth', dots: 0 } as const
const half = { base: 'half', dots: 0 } as const
const whole = { base: 'whole', dots: 0 } as const
const lyric = (text: string | null, verse = 1) => ({ verse, text })
const at = (event: number, measure = 1) => ({ measure, event })
const tone = (event: number, item = 1, measure = 1) => ({
  ...at(event, measure),
  item
})
const note = (
  token: string,
  rhythm: ILXMRhythm | null = quarter,
  lyrics: RecognizedNumberedEvent['lyrics'] = []
): RecognizedNumberedEvent => ({
  kind:
    token === '0'
      ? 'rest'
      : token === '-'
        ? 'continuation'
        : token
          ? 'notes'
          : 'gap',
  tokens: token ? token.split('+') : [],
  rhythm,
  lyrics
})

interface Input {
  numberedEvents?: RecognizedNumberedEvent[]
  numberedMarks?: RecognizedNumberedMark[]
  barline?: ILXMMeasure['barline']
  sixEight?: boolean
  short?: boolean
}

/** 使用真实 ID 工厂和 v8 解码器。TAB 在合谱前已经定长，简谱与歌词不得改变它的起点、拍数或时值。 */
function transcribe(...pages: Input[][]) {
  const track: ILXMTrack = {
    id: 'guitar',
    name: '吉他',
    instrument: 'guitar',
    capo: 0,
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
      title: '简谱回读',
      arranger: '',
      keySignature: null,
      meta: {},
      tracks: [track]
    }
  }
  const ids = createDocumentIdFactory(document)
  const counts: { numbered: number; lyrics: number }[] = []
  const reviews: {
    pageNumber: number
    measureNumber: number
    message: string
  }[] = []
  const measures = pages.flatMap((inputs, pageIndex) => {
    const page = {
      kind: 'tab' as const,
      measures: inputs.map(({ sixEight, short, ...source }) => ({
        ...source,
        beats: (short ? [quarter] : sixEight ? [dotted, dotted] : [whole]).map(
          (rhythm) => ({ rhythm, notes: [] })
        )
      }))
    }
    return page.measures.map((source, i) => {
      const { sixEight, short } = inputs[i]
      const measure: ILXMMeasure = {
        id: ids.createMeasureId(),
        timeSignature: sixEight
          ? { numerator: 6, denominator: 8 }
          : { numerator: 4, denominator: 4 },
        barline: source.barline ?? 'single',
        ...(short ? { actualDurationTicks: 960 } : {}),
        beats: source.beats.map(({ rhythm }, j) => ({
          id: ids.createBeatId(),
          tick: j * 1440,
          rhythm,
          notes: [],
          kind: 'rest'
        })),
        chordSymbols: [],
        lyrics: [],
        tuplets: [],
        numberedVoice: { events: [], tuplets: [] }
      }
      const pageNumber = pageIndex + 1
      const measureNumber = track.measures.push(measure)
      const count = { numbered: 0, lyrics: 0 }
      counts.push(count)
      return {
        page,
        source,
        measure,
        pageNumber,
        localNumber: i + 1,
        measureNumber,
        invalid(reason: string): never {
          throw new Error(reason)
        },
        review(message: string, beatNumber?: number) {
          assert.equal(beatNumber, undefined)
          reviews.push({ pageNumber, measureNumber, message })
        },
        count(layer: string, amount = 1) {
          assert.ok(layer === 'numbered' || layer === 'lyrics')
          count[layer] += amount
        }
      }
    })
  })
  const tab = structuredClone(track.measures.map(({ beats }) => beats))
  applyNumbered({ track, ids, measures })
  const decoded = decodeScoreFile(Buffer.from(JSON.stringify(document)))
  if (!decoded.ok) assert.fail(decoded.errors.join('、'))
  const [result] = decoded.document.score.tracks
  assert.deepEqual(
    result.measures.map(({ beats }) => beats),
    tab
  )
  return {
    measures: result.measures,
    marks: result.numberedMarks,
    reviews,
    counts
  }
}

it('简谱单项使用封闭对象，要求显式集合和跨页端点，拒绝额外字段或外来 ID', () => {
  const event = note('2', quarter, [lyric('字')])
  const mark = { type: 'tie', from: tone(1), to: null }
  assert.deepEqual(numberedEventSchema.parse(event), event)
  assert.deepEqual(numberedMarkSchema.parse(mark), mark)
  for (const bad of [
    { ...event, lyrics: undefined },
    { ...event, tick: 0 },
    { ...event, rhythm: { ...quarter, id: 'id' } },
    { ...event, lyrics: [{ ...lyric('字'), eventId: 'id' }] }
  ])
    assert.equal(numberedEventSchema.safeParse(bad).success, false)
  for (const bad of [
    { ...mark, from: at(1) },
    { ...mark, to: undefined },
    { ...mark, from: { ...tone(1), page: 2 } },
    { ...mark, type: 'slur' },
    { type: 'fermata', at: at(1), to: null }
  ])
    assert.equal(numberedMarkSchema.safeParse(bad).success, false)
})

it('6/8 前奏附点休止照录，第 8 小节样例在两拍 TAB 上绑定三个简谱事件及多段歌词', () => {
  const { measures, reviews, counts } = transcribe([
    {},
    { sixEight: true, numberedEvents: [note('0', dotted), note('0', dotted)] },
    {
      sixEight: true,
      numberedEvents: [
        note('0', dotted),
        note('5', quarter, [lyric(' 第二 ', 2), lyric('当')]),
        note('3', eighth, [lyric('你')])
      ]
    }
  ])
  assert.deepEqual(reviews, [])
  assert.deepEqual(counts, [
    { numbered: 0, lyrics: 0 },
    { numbered: 2, lyrics: 0 },
    { numbered: 3, lyrics: 3 }
  ])
  assert.deepEqual(measures[0].numberedVoice.events, [])
  const {
    numberedVoice: { events },
    lyrics
  } = measures[2]
  assert.deepEqual(
    events.map((e) => [e.kind, e.tick, e.items[0]?.token]),
    [
      ['rest', 0, '0'],
      ['notes', 1440, '5'],
      ['notes', 2400, '3']
    ]
  )
  assert.deepEqual(
    lyrics.map((l) => [l.eventId, l.verse, l.text]),
    [
      [events[1].id, 1, '当'],
      [events[1].id, 2, '第二'],
      [events[2].id, 1, '你']
    ]
  )
})

it('仅歌词的 gap 不算简谱，坏字、越界段号和同段重复均局部复核，不挪用后续位置', () => {
  const { measures, reviews, counts } = transcribe(
    [
      {
        numberedEvents: [
          note('', quarter, [lyric(' e\u0301 ', 4)]),
          note('', quarter, [lyric(null)]),
          note('', quarter, [lyric('后')])
        ]
      }
    ],
    [
      {
        numberedEvents: [
          note('#1..', dotted, [
            lyric('保留'),
            lyric('冲突'),
            lyric('   ', 2),
            lyric('控制\n', 3),
            lyric('字'.repeat(65), 4)
          ]),
          note("b3'''", eighth, [
            lyric('错', 0),
            lyric('错', 5),
            lyric('错', 1.5),
            lyric('😀'.repeat(64), 3)
          ]),
          note('0', quarter, [lyric('休止')]),
          note('n2', quarter, [lyric('最后')])
        ]
      }
    ]
  )
  assert.deepEqual(counts, [
    { numbered: 0, lyrics: 2 },
    { numbered: 4, lyrics: 3 }
  ])
  const [first, second] = measures
  assert.ok(
    first.numberedVoice.events.every((e) => e.kind === 'gap' && !e.items.length)
  )
  assert.deepEqual(
    first.lyrics.map((l) => [l.eventId, l.text]),
    [
      [first.numberedVoice.events[0].id, 'é'],
      [first.numberedVoice.events[2].id, '后']
    ]
  )
  assert.deepEqual(
    second.lyrics.map((l) => l.text),
    ['保留', '😀'.repeat(64), '最后']
  )
  assert.equal(second.lyrics[2].eventId, second.numberedVoice.events[3].id)
  assert.deepEqual(
    second.numberedVoice.events.map((e) => [e.items[0]?.token, e.tick]),
    [
      ['#1..', 0],
      ["b3'''", 1440],
      ['0', 1920],
      ['n2', 2880]
    ]
  )
  assert.equal(reviews.length, 9)
  assert.ok(
    reviews
      .slice(1)
      .every(
        (r) =>
          r.pageNumber === 2 &&
          r.measureNumber === 2 &&
          /简谱第 \d+ 个事件/.test(r.message)
      )
  )
  assert.doesNotMatch(JSON.stringify(reviews), /保留原文|冲突|😀/)
})

it('跨页短横按新拍号分母占 480 ticks，反复、休止、缺失前音和实际留白切断延音', () => {
  const dash = note('-', null)
  const { measures, counts, reviews } = transcribe(
    [
      {
        numberedEvents: [dash, note('5', quarter), note('6', half)],
        barline: 'double'
      }
    ],
    [
      {
        sixEight: true,
        numberedEvents: [
          dash,
          note('-', dotted, [lyric('延音')]),
          note('0', eighth),
          dash,
          note('5')
        ],
        barline: 'repeatEnd'
      },
      { numberedEvents: [dash, note('1'), note('', quarter), dash] },
      { numberedEvents: [note('5')] },
      { numberedEvents: [dash, note('5'), note('6', half)] }
    ]
  )
  assert.deepEqual(
    measures[1].numberedVoice.events.map((e) => [e.tick, e.kind, e.rhythm]),
    [
      [0, 'continuation', eighth],
      [480, 'continuation', eighth],
      [960, 'rest', eighth],
      [1920, 'notes', quarter]
    ]
  )
  assert.deepEqual(
    counts.map((c) => c.numbered),
    [2, 4, 1, 1, 2]
  )
  assert.ok(counts.every((c) => c.lyrics === 0))
  assert.deepEqual(
    reviews
      .filter((r) => /连续的前音/.test(r.message))
      .map((r) => r.measureNumber),
    [1, 2, 3, 3, 5]
  )
  assert.ok(
    reviews.some((r) => r.measureNumber === 4 && /总时长/.test(r.message))
  )
  assert.ok(
    reviews.some((r) => r.measureNumber === 2 && /不能挂接歌词/.test(r.message))
  )
})

it('弱起、短尾取实际时长，未知时长和非法附点只中断本小节，不能把歌词挤到前一个事件', () => {
  const { measures, reviews, counts } = transcribe([
    { short: true, numberedEvents: [note('1'), note('2')] },
    {
      numberedEvents: [
        note('3'),
        note('', null, [lyric('不清')]),
        note('4', quarter, [lyric('悬空')])
      ]
    },
    { numberedEvents: [note('5', { base: 'quarter', dots: 3 })] },
    { short: true, numberedEvents: [note('6', quarter, [lyric('尾')])] }
  ])
  assert.deepEqual(
    counts.map((c) => c.numbered),
    [1, 1, 0, 1]
  )
  assert.deepEqual(
    measures.flatMap((m) => m.lyrics.map((l) => l.text)),
    ['尾']
  )
  assert.deepEqual(
    reviews.map((r) => r.measureNumber),
    [1, 2, 3]
  )
  assert.match(reviews[0].message, /实际时长/)
  assert.match(reviews[1].message, /第 2 个事件.*时值不明/)
})

it('局部坏音级保留时长和原始音项序号，歌词仍可定位，跨行弧线和延音线指向原始端点', () => {
  const { measures, reviews, counts, marks } = transcribe([
    {
      numberedEvents: [
        note('8'),
        note('9', quarter, [lyric('可辨')]),
        note('2+?+5'),
        note('n5')
      ],
      numberedMarks: [
        { type: 'tie', from: tone(3, 2), to: tone(4) },
        { type: 'tie', from: tone(3, 3), to: tone(4) },
        { type: 'slur', from: at(3), to: at(2, 2) },
        { type: 'fermata', at: at(1) }
      ]
    },
    {
      numberedEvents: [note('0', half), note('1', half)],
      numberedMarks: [{ type: 'fermata', at: at(1, 2) }]
    }
  ])
  const [first, second] = measures.map((m) => m.numberedVoice.events)
  assert.deepEqual(
    first.map((e) => [e.tick, e.kind]),
    [
      [960, 'gap'],
      [1920, 'notes'],
      [2880, 'notes']
    ]
  )
  assert.equal(measures[0].lyrics[0].eventId, first[0].id)
  assert.deepEqual(counts, [
    { numbered: 2, lyrics: 1 },
    { numbered: 2, lyrics: 0 }
  ])
  assert.equal(reviews.length, 5)
  assert.deepEqual(marks, [
    {
      id: marks[0].id,
      type: 'tie',
      fromItemId: first[1].items[1]?.id,
      toItemId: first[2].items[0]?.id
    },
    {
      id: marks[1].id,
      type: 'slur',
      fromEventId: first[1].id,
      toEventId: second[1].id
    },
    { id: marks[2].id, type: 'fermata', eventId: second[0].id }
  ])
})

it('跨页配对按相邻页和原音高区分，连音线允许跨多个音，延音线严格贴合分页时刻', () => {
  const { marks, measures, reviews } = transcribe(
    [
      {},
      {
        numberedEvents: [note('3', half), note('1+5', half)],
        numberedMarks: [
          { type: 'tie', from: tone(2, 2, 2), to: null },
          { type: 'tie', from: tone(2, 1, 2), to: null },
          { type: 'slur', from: at(1, 2), to: null },
          { type: 'tie', from: tone(1, 1, 2), to: null }
        ]
      }
    ],
    [
      {
        numberedEvents: [note('n1+5', half), note('7', half)],
        numberedMarks: [
          { type: 'tie', from: null, to: tone(1) },
          { type: 'slur', from: null, to: at(2) },
          { type: 'tie', from: null, to: tone(1, 2) }
        ]
      },
      {}
    ]
  )
  const [, a, b] = measures.map((m) => m.numberedVoice.events)
  assert.equal(reviews.length, 1)
  assert.equal(reviews[0].measureNumber, 2)
  assert.deepEqual(marks, [
    {
      id: marks[0].id,
      type: 'tie',
      fromItemId: a[1].items[1]?.id,
      toItemId: b[0].items[1]?.id
    },
    {
      id: marks[1].id,
      type: 'tie',
      fromItemId: a[1].items[0]?.id,
      toItemId: b[0].items[0]?.id
    },
    { id: marks[2].id, type: 'slur', fromEventId: a[0].id, toEventId: b[1].id }
  ])
})

it('重复端点、无端点、不同音高、非相邻页、跨反复的弧线均不猜配，逐处提示', () => {
  const outgoing = { type: 'slur', from: at(1), to: null } as const
  const incoming = { type: 'slur', from: null, to: at(1) } as const
  const { marks, reviews } = transcribe(
    [
      {
        numberedEvents: [note('1', whole)],
        numberedMarks: [
          outgoing,
          outgoing,
          { type: 'tie', from: tone(1), to: null }
        ]
      }
    ],
    [
      {
        numberedEvents: [note('2', whole)],
        barline: 'repeatEnd',
        numberedMarks: [
          incoming,
          { type: 'tie', from: null, to: tone(1) },
          outgoing
        ]
      }
    ],
    [
      {
        numberedEvents: [note('1', whole)],
        numberedMarks: [
          incoming,
          outgoing,
          { type: 'slur', from: null, to: null }
        ]
      }
    ],
    [{}],
    [{ numberedEvents: [note('1', whole)], numberedMarks: [incoming] }]
  )
  assert.deepEqual(marks, [])
  assert.equal(reviews.length, 10)
  assert.deepEqual(
    reviews.filter((r) => /反复/.test(r.message)).map((r) => r.pageNumber),
    [2, 3]
  )
  assert.equal(reviews.filter((r) => /唯一匹配/.test(r.message)).length, 7)
})

it('同页坏标记逐条回退，不丢弃之前或之后的合法弧线和延长记号', () => {
  const { marks, reviews } = transcribe([
    {
      numberedEvents: [note('1'), note('2'), note('1'), note('')],
      numberedMarks: [
        { type: 'slur', from: at(1), to: at(3) },
        { type: 'slur', from: at(2), to: at(1, 2) },
        { type: 'tie', from: tone(1), to: tone(2) },
        { type: 'tie', from: tone(1), to: tone(3) },
        { type: 'fermata', at: at(4) },
        { type: 'slur', from: at(1), to: at(3) },
        { type: 'slur', from: at(1), to: at(5) },
        { type: 'fermata', at: at(2) }
      ]
    },
    { numberedEvents: [note('2', whole)] }
  ])
  assert.deepEqual(
    marks.map((m) => m.type),
    ['slur', 'fermata']
  )
  assert.equal(reviews.length, 6)
  for (const reason of ['交叉', '音高', '相邻音', '延长记号', '重复', '终点']) {
    assert.ok(reviews.some((r) => r.message.includes(reason)))
  }
})
