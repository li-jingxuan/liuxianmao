import assert from 'node:assert/strict'
import { it } from 'node:test'
import { buildScore } from '../dist/image-to-lxmscore/score/build.js'
import { reviewScore } from '../dist/image-to-lxmscore/review.js'
import { ModelQueue } from '../dist/image-to-lxmscore/model-queue.js'
import type { RecognizedTabPage } from '../src/image-to-lxmscore/model/types.ts'
import type { RecognitionModel } from '../src/image-to-lxmscore/types.ts'

const absent = { state: 'absent', count: 0 } as const
const rhythm = { base: 'whole', dots: 0 } as const
const beat = { rhythm, notes: [{ string: 1, fret: 1 }] }
const original = { verse: 1, text: '甲' }
const extra = { verse: 2, text: '乙' }
const patch = {
  field: 'lyrics',
  measure: 1,
  event: 1,
  lyrics: [original, extra]
} as const
const page: RecognizedTabPage = {
  kind: 'tab',
  systems: [
    {
      first: 1,
      last: 1,
      diagrams: absent,
      techniques: absent,
      numbered: { state: 'present', count: 1 },
      lyrics: { state: 'present', count: 3 }
    }
  ],
  measures: [
    {
      beats: [beat],
      numberedEvents: [
        { kind: 'notes', rhythm, tokens: ['1'], lyrics: [original] }
      ]
    }
  ]
}

// 验证复核只在副本上试合谱，成功与失败两条路径都不能污染后续批次的首轮输入。
function fixture(pages: RecognizedTabPage[] = [page]) {
  const images = pages.map((_, index) => ({
    pageNumber: index + 1,
    mediaType: 'image/png',
    data: Buffer.from('test')
  }))
  const first = buildScore(pages)
  const controller = new AbortController()
  const model: RecognitionModel = async () => assert.fail('不能再次请求首轮')
  const queue = new ModelQueue()
  const run = (review: RecognitionModel['review'], remaining = 3_600_000) => {
    model.review = review
    return reviewScore(
      first,
      pages,
      images,
      model,
      queue,
      controller.signal,
      Date.now() + remaining
    )
  }
  return { first, run, controller, queue }
}

it('复核只补回部分段落也能减少缺口，更新行提示，保留已有歌词与原始输入', async () => {
  const { first, run } = fixture()
  const result = await run(async () => ({ pageNumber: 1, changes: [patch] }))
  assert.notEqual(result, first)
  assert.match(first.reviews[0].message, /识得 1 处/)
  assert.match(result.reviews[0].message, /识得 2 处/)
  assert.deepEqual(
    JSON.parse(result.bytes).score.tracks[0].measures[0].lyrics.map(
      (l) => l.text
    ),
    ['甲', '乙']
  )
  assert.deepEqual(page.measures[0].numberedEvents[0].lyrics, [original])
})

it('纯歌词行只允许补带时值的空白位置，不能借机编造旋律', async () => {
  const source = structuredClone(page)
  source.systems[0].numbered = absent
  source.systems[0].lyrics.count = 1
  source.measures[0].numberedEvents = []
  const { first, run } = fixture([source])
  const correction = (kind) => async () => ({
    pageNumber: 1,
    changes: [
      {
        field: 'numbered',
        measure: 1,
        marks: [],
        events: [
          {
            kind,
            rhythm,
            tokens: kind === 'gap' ? [] : ['1'],
            lyrics: [original]
          }
        ]
      }
    ]
  })
  assert.equal(await run(correction('notes')), first)
  const result = await run(correction('gap'))
  assert.deepEqual(result.issues, [])
  assert.equal(result.counts.lyrics, 1)
  assert.equal(result.counts.numbered, 0)
})

it('补回简谱漏项时不能改写前音、挪动歌词或删除通向未授权谱行的弧线', async () => {
  const half = { base: 'half', dots: 0 }
  const firstNote = {
    kind: 'notes',
    rhythm: half,
    tokens: ['1'],
    lyrics: [original]
  }
  const nextNote = { ...firstNote, tokens: ['2'], lyrics: [] }
  const mark = {
    type: 'slur',
    from: { measure: 1, event: 1 },
    to: { measure: 2, event: 1 }
  }
  const line = { ...page.systems[0], lyrics: { state: 'present', count: 1 } }
  const { first, run } = fixture([
    {
      kind: 'tab',
      systems: [
        { ...line, numbered: { state: 'present', count: 2 } },
        { ...line, first: 2, last: 2 }
      ],
      measures: [
        { beats: [beat], numberedEvents: [firstNote], numberedMarks: [mark] },
        page.measures[0]
      ]
    }
  ])
  const change = {
    field: 'numbered',
    measure: 1,
    events: [firstNote, nextNote],
    marks: [mark]
  }
  for (const bad of [
    { ...change, marks: [] },
    { ...change, events: [{ ...firstNote, tokens: ['3'] }, nextNote] },
    {
      ...change,
      events: [
        { ...firstNote, lyrics: [] },
        { ...nextNote, lyrics: [original] }
      ]
    },
    {
      ...change,
      events: [
        { ...firstNote, rhythm: { base: 'quarter', dots: 0 } },
        { ...nextNote, rhythm: { base: 'half', dots: 1 } }
      ]
    }
  ])
    assert.equal(
      await run(async () => ({ pageNumber: 1, changes: [bad] })),
      first
    )
  const accepted = await run(async () => ({ pageNumber: 1, changes: [change] }))
  assert.deepEqual(accepted.issues, [])
  const track = JSON.parse(accepted.bytes).score.tracks[0]
  assert.equal(
    track.numberedMarks[0].toEventId,
    track.measures[1].numberedVoice.events[0].id
  )
})

it('复核补技巧时不能删除已有技巧，不能添加超出本行的连接', async () => {
  const pick = { type: 'pickStroke', beat: 1, stroke: 'down' }
  const added = { type: 'vibrato', beat: 1, string: 1 }
  const tie = { type: 'tie', beat: 1, string: 1, toMeasure: 2, toBeat: 1 }
  const line = {
    first: 1,
    last: 1,
    lyrics: absent,
    numbered: absent,
    diagrams: absent,
    techniques: absent
  }
  const { first, run } = fixture([
    {
      kind: 'tab',
      systems: [
        { ...line, techniques: { state: 'present', count: 2 } },
        { ...line, first: 2, last: 2 }
      ],
      measures: [{ beats: [beat], techniques: [pick] }, { beats: [beat] }]
    }
  ])
  const submit = (techniques) =>
    run(async () => ({
      pageNumber: 1,
      changes: [{ field: 'techniques', measure: 1, techniques }]
    }))
  assert.equal(await submit([pick, tie]), first)
  assert.equal(await submit([{ ...pick, stroke: 'up' }, added]), first)
  assert.deepEqual((await submit([added, pick])).issues, [])
})

it('复核新增击弦时，只有目标拍在授权范围内也不能借用上一行的起音', async () => {
  const line = {
    first: 1,
    last: 1,
    lyrics: absent,
    numbered: absent,
    diagrams: absent,
    techniques: absent
  }
  const { first, run } = fixture([
    {
      kind: 'tab',
      systems: [
        line,
        {
          ...line,
          first: 2,
          last: 2,
          techniques: { state: 'present', count: 1 }
        }
      ],
      measures: [
        { beats: [beat] },
        { beats: [{ rhythm, notes: [{ string: 1, fret: 3 }] }] }
      ]
    }
  ])
  const change = {
    field: 'techniques',
    measure: 2,
    techniques: [{ type: 'hammerOn', beat: 1, string: 1 }]
  }
  assert.equal(
    await run(async () => ({ pageNumber: 1, changes: [change] })),
    first
  )
})

it('错页、越界、篡改原文、重复项、越权改拍号和引入新冲突均整组拒绝', async () => {
  const { first, run } = fixture()
  for (const correction of [
    { pageNumber: 2, changes: [patch] },
    { pageNumber: 1, changes: [patch, { ...patch, measure: 2 }] },
    {
      pageNumber: 1,
      changes: [{ ...patch, lyrics: [{ verse: 1, text: '丙' }, extra] }]
    },
    { pageNumber: 1, changes: [patch, patch] },
    {
      pageNumber: 1,
      changes: [{ ...patch, timeSignature: { numerator: 3, denominator: 4 } }]
    },
    { pageNumber: 1, changes: [{ ...patch, lyrics: [original, extra, extra] }] }
  ])
    assert.equal(await run(async () => correction), first)
})

it('跨页漏音回查原和弦的拍位，优先于前页局部问题，换图不修改共享图或绑定悬空引用', async () => {
  const diagram = {
    id: 2,
    visibility: 'clear',
    order: '6-1',
    startFret: 1,
    frets: ['x', 2, 2, 0, 0, 0],
    fingers: Array(6).fill(null),
    barres: []
  }
  const chord = { ...beat, chord: 'Em', diagramRef: 2 }
  const source = {
    kind: 'tab',
    diagrams: [diagram],
    measures: [
      { beats: [chord] },
      { beats: [{ ...chord, diagramRef: 1 }] },
      {
        beats: [
          { ...beat, rhythm: { base: 'half', dots: 0 } },
          { ...chord, rhythm: { base: 'half', dots: 0 } }
        ]
      }
    ]
  }
  const next = {
    kind: 'tab',
    measures: [{ beats: [{ rhythm, notes: [{ string: 6, fret: 'x' }] }] }]
  }
  const { first, run } = fixture([page, source, next])
  const change = {
    field: 'diagrams',
    measure: 3,
    beat: 2,
    chord: 'Em',
    diagram: { ...diagram, frets: [0, 2, 2, 0, 0, 0] }
  }
  assert.equal(
    await run(async () => ({
      pageNumber: 2,
      changes: [change, { ...change, beat: 1 }]
    })),
    first
  )
  const result = await run(async () => ({ pageNumber: 2, changes: [change] }))
  assert.notEqual(result, first)
  const bars = JSON.parse(result.bytes).score.tracks[0].measures
  const sixth = (i) => bars[i].chordSymbols[0].chord.diagram?.strings[5].fret
  assert.deepEqual([sixth(1), sixth(2), sixth(3)], ['x', undefined, 0])
  assert.equal(chord.diagramRef, 2)
  assert.equal(result.issues.length, 1)
  assert.equal(result.issues[0].range.field, 'lyrics')
})

it('预算不足时跳过，复核超时后不采纳晚到补丁，上游忽略取消也能终止整批', async (t) => {
  const { first, run, controller } = fixture()
  let calls = 0
  const pending = Promise.withResolvers()
  const ignore = async () => {
    calls++
    return pending.promise
  }
  assert.equal(await run(ignore, 24000), first)
  assert.equal(calls, 0)
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] })
  const timers = t.mock.method(globalThis, 'setTimeout')
  const timed = run(ignore, 40000)
  t.mock.timers.tick(30_000)
  assert.equal(await timed, first)
  pending.resolve({ pageNumber: 1, changes: [patch] })
  assert.equal(timers.mock.calls[0].arguments[1], 30_000)
  assert.equal(first.issues[0].distance, 2)
  const stop = new Error('整批中止')
  const interrupted = run(async () => {
    controller.abort(stop)
    return new Promise(() => {})
  })
  await assert.rejects(interrupted, stop)
  assert.equal(timers.mock.calls[1].arguments[1], 90_000)
})

it('排队耗尽复核预算时保留首轮，出队时不足 15 秒也不再调用模型', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] })
  for (const elapsed of [90_000, 75_001]) {
    const { first, run, queue, controller } = fixture()
    const hold = Promise.withResolvers<void>()
    const pages = Array.from({ length: 30 }, () =>
      queue.run(
        new AbortController().signal,
        Date.now() + 3_600_000,
        () => hold.promise
      )
    )
    const review = t.mock.fn(async () => ({ pageNumber: 1, changes: [patch] }))
    const result = run(review)
    t.mock.timers.tick(elapsed)
    if (elapsed === 90_000) assert.equal(await result, first)
    hold.resolve()
    await Promise.all(pages)
    assert.equal(await result, first)
    assert.equal(review.mock.callCount(), 0)
    assert.equal(controller.signal.aborted, false)
  }
})

it('复核局部超时通知底层取消，忽略取消的复核真正结束前不为后续首轮补位', async (t) => {
  t.mock.timers.enable({ apis: ['Date', 'setTimeout'] })
  const { first, run, queue } = fixture()
  const delayed = Promise.withResolvers<void>()
  const hold = Promise.withResolvers<void>()
  const review = t.mock.fn(async () => {
    await delayed.promise
    return { pageNumber: 1, changes: [patch] }
  })
  const result = run(review)
  const page = t.mock.fn(() => hold.promise)
  const pages = Array.from({ length: 30 }, () =>
    queue.run(new AbortController().signal, Date.now() + 3_600_000, page)
  )
  t.mock.timers.tick(90_000)
  assert.equal(await result, first)
  assert.equal(review.mock.calls[0].arguments[3].aborted, true)
  assert.equal(page.mock.callCount(), 29)
  delayed.resolve()
  hold.resolve()
  await Promise.all(pages)
  assert.equal(page.mock.callCount(), 30)
})
