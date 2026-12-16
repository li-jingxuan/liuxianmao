import assert from 'node:assert/strict'
import { it } from 'node:test'
import {
  CURRENT_SCHEMA_VERSION,
  SCORE_DOCUMENT_SCHEMA,
  copyChordPreset,
  createDocumentIdFactory,
  createPlaybackPlan,
  createTuningPreset,
  decodeScoreFile,
  type ILXMBeat,
  type ILXMDocument,
  type ILXMFret,
  type ILXMMeasure,
  type ILXMTechnique,
  type ILXMTrack
} from '@liuxianmao/lxm-editor'
import type { ScoreContext } from '../src/image-to-lxmscore/score/context.ts'
import { reviewPlayback } from '../src/image-to-lxmscore/score/playback.ts'

/** 合成谱每小节独占一页，拍长固定为四分音符。短小节直接使用相应拍号，方便精确断言结束位置。 */
function beat(id: string, ...notes: [number, ILXMFret][]): ILXMBeat {
  return {
    id,
    tick: 0,
    rhythm: { base: 'quarter', dots: 0 },
    kind: notes.length ? 'notes' : 'rest',
    notes: notes.map(([string, fret]) => ({
      id: `${id}-${string}`,
      string,
      fret
    }))
  }
}

function bar(...beats: ILXMBeat[]): ILXMMeasure {
  return {
    id: `m-${beats[0].id}`,
    barline: 'single',
    timeSignature: { numerator: beats.length, denominator: 4 },
    beats: beats.map((item, index) => ({ ...item, tick: index * 960 })),
    chordSymbols: [],
    tuplets: [],
    lyrics: [],
    numberedVoice: { events: [], tuplets: [] }
  }
}

function chord(
  measure: ILXMMeasure,
  beatId: string,
  name: string,
  embedded = true
) {
  measure.chordSymbols.push({
    id: `chord-${beatId}`,
    beatId,
    display: embedded ? 'nameAndDiagram' : 'name',
    chord: embedded ? copyChordPreset(name)! : { name, diagram: null }
  })
}

function arrow(beatId: string, minString = 1, maxString = 6): ILXMTechnique {
  return {
    id: `arrow-${beatId}`,
    type: 'arpeggio',
    direction: 'ascending',
    beatId,
    minString,
    maxString
  }
}

function fixture(measures: ILXMMeasure[], techniques: ILXMTechnique[] = []) {
  const track: ILXMTrack = {
    id: 'guitar',
    name: '吉他',
    instrument: 'guitar',
    capo: 2,
    tuning: createTuningPreset('standard'),
    startBarline: 'none',
    measures,
    techniques,
    numberedMarks: []
  }
  const document: ILXMDocument = {
    schema: SCORE_DOCUMENT_SCHEMA,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    documentRevision: 1,
    score: {
      id: 'score',
      title: '',
      arranger: '',
      keySignature: null,
      meta: {},
      tracks: [track]
    }
  }
  const reviews: { page: number; beat?: number; message: string }[] = []
  const context: ScoreContext = {
    track,
    ids: createDocumentIdFactory(document),
    measures: measures.map((measure, index) => {
      // 保留补音前的独立快照，测试可以分别修改原图信息和实际成品。
      const source = {
        beats: measure.beats.map(({ rhythm, notes }) => ({
          rhythm,
          notes: notes.map(({ string, fret }) => ({ string, fret }))
        }))
      }
      return {
        measure,
        source,
        localNumber: 1,
        measureNumber: index + 1,
        pageNumber: index + 1,
        page: { kind: 'tab', measures: [source] },
        review: (message, beat) =>
          reviews.push({ page: index + 1, beat, message }),
        invalid: (message) => new Error(message),
        count: () => assert.fail('试听不得修改覆盖计数')
      }
    })
  }
  function check() {
    const bytes = JSON.stringify(document)
    const decoded = decodeScoreFile(Buffer.from(bytes))
    if (!decoded.ok) assert.fail(decoded.errors.join('、'))
    const before = JSON.stringify(decoded.document)
    reviewPlayback(decoded.document, context)
    assert.equal(JSON.stringify(decoded.document), before)
    assert.equal(JSON.stringify(document), bytes)
    return reviews
  }
  return { track, context, check }
}

it('反复到访同拍多弦，试听无警告也能定位跨页继承的禁奏弦，数字音仍独立发声', () => {
  const first = bar(beat('a', [1, 'x']))
  const second = bar(beat('b', [6, 3]), beat('c', [1, 'x'], [6, 'x']))
  chord(first, 'a', 'C')
  second.barline = 'repeatEnd'
  const { track, check } = fixture([first, second])
  assert.deepEqual(createPlaybackPlan(track).warnings, [])
  const reviews = check()
  assert.equal(reviews.length, 1)
  assert.equal(reviews[0].page, 2)
  assert.equal(reviews[0].beat, 2)
  assert.match(reviews[0].message, /第 6 弦.*未发声.*复核/)
})

it('仅有名称时标准调弦可试奏 Core 预设，变调夹不影响选图，特殊调弦不套用预设', () => {
  const measure = bar(beat('a', [6, 'x']), beat('b', [6, 'x']))
  chord(measure, 'a', 'Em', false)
  chord(measure, 'b', 'G')
  assert.deepEqual(fixture([measure]).check(), [])
  const { track, check } = fixture([measure])
  track.tuning = createTuningPreset('dropD')
  assert.deepEqual(
    check().map(({ beat }) => beat),
    [1]
  )
})

it('纯箭头按弦区取音，跨页同音续到短横结束，变音弦重新起音，禁奏弦不要求弹响', () => {
  const first = bar(beat('a'))
  const second = bar(beat('b'), beat('c', [3, '-']))
  chord(first, 'a', 'C')
  chord(second, 'b', 'Am')
  const { check, track } = fixture(
    [first, second],
    [
      arrow('a'),
      {
        id: 'strum',
        type: 'strum',
        stroke: 'down',
        beatId: 'b',
        minString: 1,
        maxString: 6
      },
      { id: 'link', type: 'traversalTie', fromBeatId: 'a', toBeatId: 'b' }
    ]
  )
  const { sounds } = createPlaybackPlan(track)
  assert.ok(sounds.every(({ noteId }) => noteId === null))
  assert.deepEqual(
    sounds.filter(({ beatId }) => beatId === 'b').map(({ string }) => string),
    [5, 3]
  )
  assert.equal(sounds.find(({ string }) => string === 1)?.endTick, 2880)
  assert.deepEqual(check(), [])
})

it('弦区全禁奏的纯箭头须复核，真正的休止拍不要求发声', () => {
  const measure = bar(beat('a'), beat('b'))
  chord(measure, 'a', 'D')
  const reviews = fixture([measure], [arrow('a', 5, 6)]).check()
  assert.equal(reviews.length, 1)
  assert.equal(reviews[0].beat, 1)
  assert.match(reviews[0].message, /箭头.*复核/)
})

it('箭头一端写有逐弦音，弦区外同音和推高的弦都要重新起音', () => {
  const measure = bar(beat('a', [1, 0], [2, 1], [3, 0]), beat('b'))
  chord(measure, 'a', 'C')
  const { track, check } = fixture(
    [measure],
    [
      arrow('a', 2, 3),
      arrow('b', 1, 3),
      { id: 'bend', type: 'bend', fromNoteId: 'a-2', semitones: 2 },
      { id: 'link', type: 'traversalTie', fromBeatId: 'a', toBeatId: 'b' }
    ]
  )
  const attacks = createPlaybackPlan(track).sounds.filter(
    ({ beatId }) => beatId === 'b'
  )
  assert.deepEqual(
    attacks.map(({ string }) => string),
    [2, 1]
  )
  assert.deepEqual(check(), [])
})

it('单弦音高超出试听范围时，其他弦的起音不能掩盖缺音', () => {
  const measure = bar(beat('a', [1, 3], [2, 0]))
  const { track, check } = fixture([measure])
  track.tuning.strings[0] = { index: 1, pitch: 'G9', midi: 127 }
  const reviews = check()
  assert.equal(reviews.length, 1)
  assert.match(reviews[0].message, /第 1 弦.*起音.*复核/)
})

it('第二遍跳回才缺少前音，不能借用第一遍的声音，也不能清空反复小节内部的前音', () => {
  const first = bar(beat('a', [4, 2]))
  const second = bar(
    beat('b', [3, '-']),
    beat('c', [2, 1]),
    beat('d', [3, '-'])
  )
  first.barline = 'repeatStart'
  second.barline = 'repeatEnd'
  const reviews = fixture([first, second]).check()
  assert.deepEqual(
    reviews.map(({ page, beat }) => [page, beat]),
    [[2, 1]]
  )
  assert.match(reviews[0].message, /延音.*反复/)
})

it('反复段首的箭头只在首次到访延音，跳回后按书写位置继承指法并重新起音', () => {
  const first = bar(beat('a'))
  const second = bar(beat('b'), beat('c', [6, 'x']))
  first.barline = 'repeatStart'
  second.barline = 'repeatEnd'
  chord(first, 'a', 'C')
  chord(second, 'c', 'G')
  const { track, check } = fixture(
    [first, second],
    [
      arrow('a'),
      arrow('b'),
      { id: 'link', type: 'traversalTie', fromBeatId: 'a', toBeatId: 'b' }
    ]
  )
  // 第一遍五根弦都来自 a，第二遍不能延续段末的 G，也不能把第二遍的起音算到第一遍。
  const attacks = createPlaybackPlan(track).sounds.filter(
    ({ beatId }) => beatId === 'b'
  )
  assert.equal(attacks.length, 5)
  assert.ok(
    attacks.every(({ visitIndex, string }) => visitIndex === 2 && string !== 6)
  )
  assert.deepEqual(check(), [])
})

it('混合拍只延续指定弦，已结束的前音和休止后的孤立短横分别提示', () => {
  const measure = bar(
    beat('a', [1, 0], [2, 1]),
    beat('b', [1, '-'], [4, 2]),
    beat('c', [1, '-'], [2, '-'], [3, 2]),
    beat('d'),
    beat('e', [3, '-'])
  )
  const reviews = fixture([measure]).check()
  assert.deepEqual(
    reviews.map(({ beat }) => beat),
    [3, 5]
  )
  assert.match(reviews[0].message, /第 2 弦.*续音/)
})

it('连续滑音、逐弦延音和泛音按实际音高核对，不将合并的声音误判为漏音', () => {
  const measure = bar(
    beat('a', [1, 0], [2, 7]),
    beat('b', [1, 2]),
    beat('c', [1, 2]),
    beat('d', [1, 4], [2, 3])
  )
  const { check } = fixture(
    [measure],
    [
      { id: 'natural', type: 'naturalHarmonic', fromNoteId: 'a-2' },
      { id: 'artificial', type: 'artificialHarmonic', fromNoteId: 'd-2' },
      { id: 'slide1', type: 'slideUp', fromNoteId: 'a-1', toNoteId: 'b-1' },
      { id: 'tie', type: 'tie', fromNoteId: 'b-1', toNoteId: 'c-1' },
      { id: 'slide2', type: 'slideUp', fromNoteId: 'c-1', toNoteId: 'd-1' }
    ]
  )
  assert.deepEqual(check(), [])
})

it('滑音与击弦共用琶音末弦，滑音斜坡起止点均在目标拍内时仍能正确定位', () => {
  const measure = bar(
    beat('a', [1, 0]),
    beat('b', [1, 2], [2, 0], [3, 0], [4, 0], [5, 0], [6, 0]),
    beat('c', [1, 0])
  )
  const { check } = fixture(
    [measure],
    [
      arrow('b'),
      { id: 'slide', type: 'slideUp', fromNoteId: 'a-1', toNoteId: 'b-1' },
      { id: 'hammer', type: 'hammerOn', fromNoteId: 'a-1', toNoteId: 'b-1' },
      { id: 'pull', type: 'pullOff', fromNoteId: 'b-1', toNoteId: 'c-1' }
    ]
  )
  assert.deepEqual(check(), [])
})

it('逐弦延音线两端均为 x，换和弦后实际音高改变时提示连接未生效', () => {
  const measure = bar(beat('a', [3, 'x']), beat('b', [3, 'x']))
  chord(measure, 'a', 'C')
  chord(measure, 'b', 'Am')
  const reviews = fixture(
    [measure],
    [{ id: 'tie', type: 'tie', fromNoteId: 'a-3', toNoteId: 'b-3' }]
  ).check()
  assert.equal(reviews.length, 1)
  assert.equal(reviews[0].beat, 2)
  assert.match(reviews[0].message, /第 3 弦.*连线.*音高/)
})

it('BUG-104 已提示的琶音补弦、全延音和未知品位不再重复提示，原始 x 仍独立检查', () => {
  const measure = bar(
    beat('a', [1, 'x'], [2, 'x']),
    beat('b', [1, '-'], [2, '-']),
    beat('c', [1, 'x'], [2, 'x'])
  )
  const { check, context } = fixture(
    [measure],
    [arrow('a', 1, 2), arrow('b', 1, 2)]
  )
  const { beats } = context.measures[0].source
  beats[0].notes = []
  beats[2].notes[0].fret = null
  const reviews = check()
  assert.equal(reviews.length, 1)
  assert.equal(reviews[0].beat, 3)
  assert.match(reviews[0].message, /第 2 弦/)
})
