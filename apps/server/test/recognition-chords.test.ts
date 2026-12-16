import assert from 'node:assert/strict'
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync
} from 'node:fs'
import { it } from 'node:test'
import { pathToFileURL } from 'node:url'
import {
  CURRENT_SCHEMA_VERSION,
  SCORE_DOCUMENT_SCHEMA,
  createDocumentIdFactory,
  createPlaybackPlan,
  createTuningPreset,
  decodeScoreFile,
  type GuitarTuningPreset,
  type ILXMDocument,
  type ILXMMeasure,
  type ILXMNote,
  type ILXMTrack
} from '@liuxianmao/lxm-editor'
import { diagramSchema } from '../dist/image-to-lxmscore/model/diagram.js'
import { buildScore } from '../dist/image-to-lxmscore/score/build.js'
import { applyChords } from '../dist/image-to-lxmscore/score/chords.js'
import {
  loadChordCatalog,
  verifyChordCatalog
} from '../dist/image-to-lxmscore/score/chord-catalog.js'
import type { RecognizedDiagram } from '../src/image-to-lxmscore/model/diagram.ts'
import type { RecognizedMeasure } from '../src/image-to-lxmscore/model/types.ts'

function image(
  frets: RecognizedDiagram['frets'],
  overrides: Partial<RecognizedDiagram> = {}
): RecognizedDiagram {
  return {
    id: 1,
    visibility: 'clear',
    order: '6-1',
    startFret: 1,
    frets,
    fingers: Array(6).fill(null),
    barres: [],
    ...overrides
  }
}
const openC = image(['x', 3, 2, 0, 1, 0])
const closedC = image([8, 8, 9, 10, 10, 8], {
  order: '1-6',
  startFret: 8,
  fingers: [1, 1, 2, 4, 3, 1],
  barres: [{ minString: 1, maxString: 6, fret: 8, finger: 1 }]
})
const bass = [{ string: 6, fret: 'x' as const }]
type Input = {
  chord?: string
  diagramRef?: number
  notes?: Omit<ILXMNote, 'id'>[]
  techniques?: RecognizedMeasure['techniques']
}

/** 每个输入对应一个完整 4/4 小节，隔离覆盖计数、提示及技巧补音，直接检查落谱快照。 */
function fixture(
  pages: { diagrams?: RecognizedDiagram[]; rows: Input[] }[],
  tuning: GuitarTuningPreset = 'standard'
) {
  const track: ILXMTrack = {
    id: 'guitar',
    name: '吉他',
    instrument: 'guitar',
    capo: 2,
    tuning: createTuningPreset(tuning),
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
      title: '离线校验',
      arranger: '',
      keySignature: null,
      meta: {},
      tracks: [track]
    }
  }
  const ids = createDocumentIdFactory(document)
  const counts: number[] = []
  const reviews: {
    pageNumber: number
    measureNumber: number
    beatNumber?: number
    message: string
  }[] = []
  const measures = pages.flatMap(({ diagrams, rows }, pageIndex) => {
    const page = {
      kind: 'tab' as const,
      diagrams,
      measures: rows.map(({ techniques, notes = [], chord, diagramRef }) => ({
        techniques,
        beats: [
          {
            notes,
            chord,
            diagramRef,
            rhythm: { base: 'whole' as const, dots: 0 }
          }
        ]
      }))
    }
    return page.measures.map((source, localIndex) => {
      const [{ notes, chord, rhythm }] = source.beats
      const beatId = ids.createBeatId()
      const measure: ILXMMeasure = {
        id: ids.createMeasureId(),
        timeSignature: { numerator: 4, denominator: 4 },
        barline: 'single',
        beats: [
          {
            id: beatId,
            tick: 0,
            rhythm,
            kind: notes.length ? 'notes' : 'rest',
            notes: notes.map((note) => ({ ...note, id: ids.createNoteId() }))
          }
        ],
        chordSymbols: chord
          ? [
              {
                id: ids.createChordSymbolId(),
                beatId,
                display: 'name',
                chord: { name: chord, diagram: null }
              }
            ]
          : [],
        lyrics: [],
        tuplets: [],
        numberedVoice: { events: [], tuplets: [] }
      }
      const measureNumber = track.measures.push(measure)
      const pageNumber = pageIndex + 1
      counts.push(0)
      return {
        page,
        source,
        measure,
        pageNumber,
        localNumber: localIndex + 1,
        measureNumber,
        invalid: (reason: string) => new Error(reason),
        count(layer: string) {
          assert.equal(layer, 'diagrams')
          counts[measureNumber - 1]++
        },
        review(message: string, beatNumber?: number) {
          reviews.push({ pageNumber, measureNumber, beatNumber, message })
        }
      }
    })
  })
  const symbol = (number: number) => track.measures[number - 1].chordSymbols[0]
  const diagram = (number: number) => symbol(number).chord.diagram
  return {
    context: { track, ids, measures },
    counts,
    reviews,
    document,
    symbol,
    diagram
  }
}

it('严格图结构要求显式空值，原图按页绑定并按出现次数计数，图号复用不共享可编辑快照', () => {
  assert.ok(diagramSchema.safeParse(openC).success)
  assert.ok(!diagramSchema.safeParse({ ...openC, order: undefined }).success)
  assert.ok(
    !diagramSchema.safeParse({
      ...closedC,
      barres: [{ ...closedC.barres[0], extra: true }]
    }).success
  )
  const marked = { chord: 'C', diagramRef: 1 }
  const { context, counts, reviews, diagram, symbol, document } = fixture([
    { diagrams: [openC], rows: [marked] },
    { diagrams: [closedC], rows: [marked, marked] }
  ])
  applyChords(context)
  assert.deepEqual(reviews, [])
  assert.deepEqual(counts, [1, 1, 1])
  assert.equal(symbol(1).display, 'nameAndDiagram')
  assert.deepEqual(
    diagram(1)?.strings.map((s) => s.fret),
    [0, 1, 0, 2, 3, 'x']
  )
  assert.ok(diagram(1)?.strings.every((s) => s.finger === null))
  assert.deepEqual(
    diagram(2)?.strings.map((s) => s.fret),
    closedC.frets
  )
  assert.deepEqual(diagram(2)?.barres, closedC.barres)
  assert.ok(decodeScoreFile(Buffer.from(JSON.stringify(document))).ok)
  diagram(2)!.strings[0].fret = 10
  diagram(2)!.barres[0].finger = null
  assert.equal(diagram(3)?.strings[0].fret, 8)
  assert.equal(diagram(3)?.barres[0].finger, 1)
  assert.equal(closedC.barres[0].finger, 1)
})

it('同曲候选跨页取后图，按生效期间的 x 筛选，同级歧义不降级，重复图去重', () => {
  const c = { chord: 'C' }
  const { context, counts, reviews, diagram } = fixture([
    { rows: [c] },
    {
      diagrams: [openC, { ...closedC, id: 2 }],
      rows: [
        { notes: bass },
        c,
        { ...c, diagramRef: 1 },
        { ...c, diagramRef: 2 },
        { ...c, diagramRef: 2 }
      ]
    }
  ])
  applyChords(context)
  assert.deepEqual(diagram(1), diagram(5))
  assert.equal(diagram(3), null)
  assert.match(reviews[0].message, /同曲.*推导/)
  assert.match(reviews[1].message, /多个/)
  assert.deepEqual(counts, [0, 0, 0, 1, 1, 1])
})

it('原图禁奏与续页 TAB 弹奏相冲突时定位实际小节，数字与延音不强制匹配', () => {
  const { context, diagram, reviews, counts } = fixture([
    {
      diagrams: [openC],
      rows: [{ chord: 'C', diagramRef: 1, notes: [{ string: 6, fret: 5 }] }]
    },
    { rows: [{ notes: [{ string: 6, fret: '-' }] }, { notes: bass }] }
  ])
  applyChords(context)
  assert.deepEqual(counts, [1, 0, 0])
  assert.equal(diagram(1)?.strings[5].fret, 'x')
  assert.deepEqual(
    context.track.measures[0].beats[0].notes.map((n) => n.fret),
    [5]
  )
  assert.deepEqual(
    reviews.map((r) => [r.pageNumber, r.measureNumber, r.beatNumber]),
    [[2, 3, 1]]
  )
  assert.match(reviews[0].message, /6 弦.*禁奏/)
})

it('纯箭头区间允许跳过禁奏弦，全部禁奏时不能选用该图，也不抢先补音', () => {
  const techniques = [
    { type: 'strum', beat: 1, stroke: 'down', minString: 6, maxString: 5 }
  ] as const
  const { context, diagram, reviews } = fixture([
    {
      rows: [
        { chord: 'C', techniques: [...techniques] },
        {
          chord: 'D',
          techniques: [
            {
              type: 'arpeggio',
              beat: 1,
              minString: 5,
              maxString: 6,
              direction: 'ascending'
            }
          ]
        }
      ]
    }
  ])
  applyChords(context)
  assert.equal(diagram(1)?.strings[5].fret, 'x')
  assert.equal(diagram(1)?.strings[4].fret, 3)
  assert.equal(diagram(2), null)
  assert.match(reviews[1].message, /多个/)
  assert.equal(reviews.length, 2)
  assert.ok(context.track.measures.every((m) => m.beats[0].notes.length === 0))
})

it('未知品位的占位 x 不能排除原图同名候选，用户原先的占位复核仍由补音流程负责', () => {
  const { context, diagram, reviews } = fixture([
    { rows: [{ chord: 'C', notes: bass }] }
  ])
  const source: RecognizedMeasure = context.measures[0].source
  source.beats[0].notes = [{ string: 6, fret: null }]
  applyChords(context)
  assert.equal(diagram(1)?.strings[5].fret, 'x')
  assert.match(reviews[0].message, /常用指法/)
})

it('未知图不能填成禁奏，非法横按、品位、指号、方向、缺弦、重复或越界引用均保留名称', () => {
  const invalid = [
    image([null, 3, 2, 0, 1, 0]),
    image(['x', 3, 2, 0, 1, 0], {
      barres: [{ minString: 2, maxString: 6, fret: 1, finger: 1 }]
    }),
    image([6, 3, 2, 0, 1, 0]),
    image(openC.frets, { fingers: [1, null, null, null, null, null] }),
    image(openC.frets, { order: null }),
    image([1, 2, 3]),
    image(Array(6).fill('x'))
  ]
  const marked = { chord: '自定义', diagramRef: 1 }
  const { context, counts, diagram, reviews, symbol } = fixture([
    ...invalid.map((d) => ({ diagrams: [d], rows: [marked] })),
    { diagrams: [openC, closedC], rows: [marked] },
    { rows: [marked] }
  ])
  applyChords(context)
  assert.equal(reviews.length, counts.length)
  for (const [index, count] of counts.entries()) {
    assert.equal(count, 0)
    assert.equal(diagram(index + 1), null)
    assert.equal(symbol(index + 1).display, 'name')
  }
})

it('非标准调弦只允许同曲原图，不能套用常用指法或完整库', () => {
  const { context, counts, reviews, diagram } = fixture(
    [
      {
        diagrams: [closedC],
        rows: [
          { chord: 'C' },
          { chord: 'C', diagramRef: 1 },
          { chord: 'Em' },
          { chord: 'C7' }
        ]
      }
    ],
    'dropD'
  )
  applyChords(context)
  assert.deepEqual(diagram(1), diagram(2))
  assert.equal(diagram(3), null)
  assert.equal(diagram(4), null)
  assert.deepEqual(counts, [0, 1, 0, 0])
  assert.equal(reviews.length, 3)
})

it('部分可见时按把位和按点筛选，不得将推导结果传给下一处歧义图', () => {
  // 当前库 G7 有两个把位。首处由可见按点选中开放把位，第二处仍须保留歧义。
  const partial = image([3, null, 0, 0, 0, 1], { visibility: 'partial' })
  const wrongWindow = { ...partial, id: 2, startFret: 10 }
  const { context, counts, diagram, reviews } = fixture([
    {
      diagrams: [partial, wrongWindow],
      rows: [
        { chord: 'G7', diagramRef: 1 },
        { chord: 'G7' },
        { chord: 'G7', diagramRef: 2 },
        { chord: 'C7' },
        { chord: 'C', notes: bass }
      ]
    }
  ])
  applyChords(context)
  assert.deepEqual(counts, [0, 0, 0, 0, 0])
  assert.deepEqual(
    diagram(1)?.strings.map((s) => s.fret),
    [1, 0, 0, 0, 2, 3]
  )
  assert.ok(diagram(1)?.strings.every((s) => s.finger === null))
  assert.equal(diagram(2), null)
  assert.equal(diagram(3), null)
  assert.equal(diagram(4)?.startFret, 3)
  assert.equal(diagram(5)?.strings[5].fret, 8)
  assert.match(reviews[0].message, /和弦库.*推导/)
  assert.match(reviews[1].message, /多个/)
  assert.match(reviews[2].message, /无法确认/)
})

it('同拍重复标记保留第一处并复核，拍序决定生效范围，缺名称的引用不能绑定到前一拍', () => {
  const { context, counts, reviews } = fixture([
    { diagrams: [openC], rows: [{ chord: 'C', diagramRef: 1 }] }
  ])
  const { measure, source } = context.measures[0]
  const first = measure.chordSymbols[0]
  const next = {
    ...first,
    id: 'next',
    beatId: 'second',
    chord: { name: 'G', diagram: null }
  }
  measure.chordSymbols = [next, first, { ...first, id: 'extra' }]
  measure.beats.push(
    { ...measure.beats[0], id: 'second' },
    { ...measure.beats[0], id: 'third' }
  )
  source.beats.push(
    { ...source.beats[0], chord: 'G', diagramRef: undefined },
    { ...source.beats[0], chord: undefined }
  )
  applyChords(context)
  assert.deepEqual(
    measure.chordSymbols.map((s) => s.chord.name),
    ['C', 'G']
  )
  assert.deepEqual(counts, [1])
  assert.ok(reviews.some((r) => r.beatNumber === 1 && /重复/.test(r.message)))
  assert.ok(reviews.some((r) => r.beatNumber === 3 && /名称/.test(r.message)))
})

it('合成两页 62 小节，按 23 个漏音位置逐个核对默认库与内嵌指法的第六弦实际起音', () => {
  const em = [3, 4, 11, 12, 19, 20, 26, 34, 43, 44, 51, 52, 59, 60]
  const g = [6, 15, 16, 23, 24, 30, 38, 46, 54]
  const rows = Array.from({ length: 62 }, (_, index) => {
    const chord = em.includes(index + 1)
      ? 'Em'
      : g.includes(index + 1)
        ? 'G'
        : undefined
    return chord ? { chord, notes: bass } : {}
  })
  const { context, document, counts, reviews } = fixture([
    { rows: rows.slice(0, 28) },
    { rows: rows.slice(28) }
  ])
  const catalog = verifyChordCatalog()
  // 先验证基线能复现静默漏音，防止用例在原输入有误时也能通过。
  const baseline = createPlaybackPlan(document, { chordCatalog: catalog })
  assert.deepEqual(baseline.warnings, [])
  assert.equal(baseline.sounds.length, 0)
  applyChords(context)
  assert.equal(reviews.length, 23)
  assert.ok(counts.every((count) => count === 0))
  const decoded = decodeScoreFile(Buffer.from(JSON.stringify(document)))
  assert.ok(decoded.ok)
  for (const chordCatalog of [undefined, catalog]) {
    const plan = createPlaybackPlan(decoded.document, { chordCatalog })
    assert.equal(plan.sounds.length, 23)
    for (const number of [...em, ...g]) {
      const measure = decoded.document.score.tracks[0].measures[number - 1]
      const beatId = measure.beats[0].id
      const fret = em.includes(number) ? 0 : 3
      assert.equal(measure.chordSymbols[0].chord.diagram?.strings[5].fret, fret)
      const sound = plan.sounds.find(
        (s) =>
          s.visitIndex === number - 1 && s.beatId === beatId && s.string === 6
      )
      assert.equal(sound?.midi, 42 + fret, `第 ${number} 小节，Capo 2`)
      assert.equal(sound?.startTick, plan.visits[number - 1].startTick)
    }
  }
})

it('整谱覆盖按同一图的两次实际出现计数，只有推导图时仍报告成组原图缺失', () => {
  const absent = { state: 'absent', count: 0 }
  const line = {
    first: 1,
    last: 2,
    diagrams: { state: 'present', count: 2 },
    numbered: absent,
    lyrics: absent,
    techniques: absent
  }
  const transcribe = (original: boolean) =>
    buildScore([
      {
        kind: 'tab',
        systems: [line],
        diagrams: original ? [openC] : [],
        measures: Array.from({ length: 2 }, () => ({
          beats: [
            {
              chord: 'C',
              diagramRef: original ? 1 : null,
              rhythm: { base: 'whole', dots: 0 },
              notes: [{ string: 5, fret: 'x' }]
            }
          ]
        }))
      }
    ])
  const original = transcribe(true)
  assert.deepEqual(original.issues, [])
  assert.deepEqual(original.reviews, [])
  const inferred = transcribe(false)
  assert.equal(inferred.issues.length, 1)
  assert.equal(inferred.issues[0].level, 'missing')
  assert.equal(inferred.issues[0].range.field, 'diagrams')
  const decoded = decodeScoreFile(inferred.bytes)
  assert.ok(decoded.ok)
  assert.equal(createPlaybackPlan(decoded.document).sounds.length, 2)
})

it('离线校验清单及完整内容，运行时按版本缓存，资源缺失或换版失败时安全降级', async (t) => {
  const assets = new URL('../dist/assets/chords/', import.meta.url)
  const manifest = JSON.parse(
    readFileSync(new URL('manifest.json', assets), 'utf8')
  )
  assert.equal(verifyChordCatalog().items.length, 192)
  assert.equal(loadChordCatalog()?.dataVersion, manifest.dataVersion)
  assert.equal(loadChordCatalog(), loadChordCatalog())

  // 在服务包内临时目录复制编译模块，保持依赖解析路径一致。不能删改其他并行用例正在读的 dist。
  const temp = mkdtempSync(new URL('../.test-chords-', import.meta.url))
  t.after(() => rmSync(temp, { recursive: true, force: true }))
  const base = pathToFileURL(`${temp}/`)
  const score = new URL('image-to-lxmscore/score/', base)
  const target = new URL('assets/chords/', base)
  mkdirSync(score, { recursive: true })
  mkdirSync(target, { recursive: true })
  for (const file of ['chords.js', 'chord-diagram.js', 'chord-catalog.js'])
    copyFileSync(
      new URL(`../dist/image-to-lxmscore/score/${file}`, import.meta.url),
      new URL(file, score)
    )
  const isolated = await import(new URL('chord-catalog.js', score).href)
  assert.throws(() => isolated.verifyChordCatalog(), /ENOENT/)
  const { context, diagram, reviews } = fixture([
    { rows: [{ chord: 'Em' }, { chord: 'C7' }] }
  ])
  const module = await import(new URL('chords.js', score).href)
  module.applyChords(context)
  assert.equal(diagram(1)?.strings[5].fret, 0)
  assert.equal(diagram(2), null)
  assert.match(reviews[1].message, /和弦库不可用/)

  const path = new URL('manifest.json', target)
  writeFileSync(
    path,
    JSON.stringify({ ...manifest, catalogUrl: '../catalog.json' })
  )
  assert.throws(() => isolated.verifyChordCatalog(), /文件名/)
  writeFileSync(path, JSON.stringify(manifest))
  assert.throws(() => isolated.verifyChordCatalog(), /ENOENT/)
  const file = new URL(manifest.catalogUrl, assets)
  copyFileSync(file, new URL(manifest.catalogUrl, target))
  assert.equal(isolated.loadChordCatalog().dataVersion, manifest.dataVersion)
  const changed = {
    ...manifest,
    dataVersion: '2000.01.01.1',
    catalogUrl: './catalog-2000.01.01.1.json'
  }
  writeFileSync(path, JSON.stringify(changed))
  copyFileSync(file, new URL(changed.catalogUrl, target))
  assert.throws(() => isolated.verifyChordCatalog(), /版本/)
  assert.equal(isolated.loadChordCatalog(), null)
})
