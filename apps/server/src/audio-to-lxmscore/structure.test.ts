// @env node
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  applyScoreCommand,
  createPlaybackPlan,
  createTuningPreset,
  decodeScoreFile,
  LXMScoreCommandEnum,
  serializeScoreFile,
  type AudioIssue,
  type ILXMTrack
} from '@liuxianmao/lxm-editor'
import type { LayerAnalysis } from './integration-contract.ts'
import { tabGrid } from './tab-grid.ts'
import { detectStructure, foldStructure, reviewStructure } from './structure.ts'
import { compileLayeredScore } from './tab.ts'
import { verifyWrittenStructure } from './structure-verify.ts'
import {
  checkStructureVisits,
  verifyStructureRoute
} from './structure-route.ts'

/** 合成互不相同的两音练习，每个字母仅代表一节；不使用任务录音、谱例、
 * 原词或原曲音高。各遍 ID、帧区间都不同，固定和声不能帮助区分乐句。 */
function exercise(
  pattern: string,
  sections: [number, string][] = [[0, 'verse']],
  offset = 0
) {
  const frame = (i: number) => offset + i * 16000
  const endFrame = frame(pattern.length)
  const analysis: LayerAnalysis = {
    schemaVersion: 1,
    source: {
      fileSha256: '0'.repeat(64),
      sampleRate: 8000,
      startFrame: offset,
      endFrame,
      validFrames: endFrame
    },
    layers: { melody: 'available', chords: 'available' },
    sections: sections.map(([i, role], k) => ({
      role,
      label: role,
      id: `s${i}`,
      startFrame: frame(i),
      endFrame: frame(sections[k + 1]?.[0] ?? pattern.length)
    })),
    anchors: Array.from({ length: pattern.length + 1 }, (_, i) => ({
      frame: frame(i),
      quarter: 4 * i,
      measure: i + 1,
      tick: 0,
      meter: [4, 4],
      bpm: 120
    })),
    keyRegions: [
      { startFrame: offset, endFrame, tonic: 'C', mode: 'major', oneMidi: 60 }
    ],
    chords: [
      { startFrame: offset, endFrame, root: 'C', quality: 'major', bass: 'C' }
    ],
    melody: [...pattern].flatMap((letter, i) =>
      [0, 1].map((j) => ({
        noteId: `n${i}-${j}`,
        voice: 'lead' as const,
        soundingMidi: 55 + (letter.charCodeAt(0) % 17) + j,
        startFrame: frame(i) + j * 8000,
        endFrame: frame(i) + j * 8000 + 4000
      }))
    ),
    performance: {
      lyrics: [],
      accompaniment: [{ startFrame: offset, endFrame, kind: 'pluck' }]
    }
  }
  const grid = tabGrid(analysis)
  const track: ILXMTrack = {
    id: 'g',
    name: '练习',
    instrument: 'guitar',
    tuning: createTuningPreset('standard'),
    capo: 0,
    startBarline: 'none',
    techniques: [],
    numberedMarks: [],
    measures: grid.bars.map((bar, i) => ({
      id: `m${i + 1}`,
      timeSignature: { numerator: 4, denominator: 4 },
      barline: i + 1 === pattern.length ? 'final' : 'single',
      beats: [
        {
          id: `b${i}`,
          tick: 0,
          rhythm: { base: 'whole', dots: 0 },
          kind: 'notes',
          notes: [{ id: `t${i}`, string: 1, fret: 0 }]
        }
      ],
      numberedVoice: {
        events: [
          {
            id: `e${i}`,
            tick: 0,
            rhythm: { base: 'whole', dots: 0 },
            kind: 'notes',
            items: [{ id: `item${i}`, token: '1' }]
          }
        ],
        tuplets: []
      },
      lyrics: [],
      tuplets: [],
      chordSymbols: []
    }))
  }
  const issues: AudioIssue[] = []
  const candidates = () =>
    detectStructure(track, grid, analysis, issues).candidates
  const review = () => reviewStructure(track, grid, issues, analysis)
  return { track, grid, analysis, issues, candidates, review }
}

test('相邻原样小节独立到访；有词、跨节、跨段、换奏法或缺口均不建议简写', () => {
  const s = exercise('aa', undefined, 8000)
  const [p] = s.candidates()
  assert.equal(p.kind, 'measure')
  assert.deepEqual(
    p.visits.map((v) => v.measureId),
    ['m1', 'm2']
  )
  s.review()
  s.review()
  assert.equal(s.issues.length, 1)
  assert.equal(s.issues[0].startFrame, 24000)
  assert.match(s.issues[0].reason, /小节重复/)
  const t = s.track
  t.techniques.push({
    id: 'tie',
    type: 'tie',
    fromNoteId: 't0',
    toNoteId: 't1'
  })
  assert.deepEqual(s.candidates(), [])
  t.techniques = [{ id: 'b', type: 'bend', fromNoteId: 't0', semitones: 1 }]
  assert.deepEqual(s.candidates(), [])
  t.techniques = []
  t.numberedMarks.push({
    id: 'v',
    type: 'tie',
    fromItemId: 'item0',
    toItemId: 'item1'
  })
  assert.deepEqual(s.candidates(), [])
  t.numberedMarks = []
  t.measures[1].lyrics.push({ id: 'l', eventId: 'e1', verse: 1, text: '乙' })
  assert.deepEqual(s.candidates(), [])
  t.measures[1].lyrics = []
  s.issues.push({
    id: 'gap',
    kind: 'gap',
    startFrame: 25000,
    endFrame: 26000,
    reason: '缺失'
  })
  assert.deepEqual(s.candidates(), [])
  assert.deepEqual(
    exercise('aa', [
      [0, 'verse'],
      [1, 'chorus']
    ]).candidates(),
    []
  )
})

test('只有固定和弦、模板或孤立长音无结构；同唱腔异词保留旧提示且不重复追加', () => {
  const s = exercise('abab')
  s.grid.lead = []
  assert.deepEqual(s.candidates(), [])
  const v = exercise('aa')
  v.grid.lead = v.grid.lead.filter((_, i) => i % 2 === 0)
  assert.deepEqual(v.candidates(), [])
  for (const [i, m] of v.track.measures.entries())
    m.lyrics.push({ id: `l${i}`, eventId: `e${i}`, verse: 1, text: String(i) })
  v.review()
  v.review()
  assert.equal(v.issues.length, 1)
  assert.equal(v.issues[0].id, 'tab-repeat-2')
  assert.match(v.issues[0].reason, /遍次/)
})

test('相邻反复逐节比较实听时值，容差不覆盖重起、声部、和声、技巧或歌词变化', () => {
  const s = exercise('cababd')
  const [p] = s.candidates()
  assert.equal(p.kind, 'repeat')
  assert.deepEqual(p.changes, [])
  assert.deepEqual(
    p.visits.map((v) => v.measureId),
    ['m1', 'm2', 'm3', 'm2', 'm3', 'm6']
  )
  s.grid.lead[6].start += 120
  s.analysis.performance.techniques = [
    { startFrame: 48000, endFrame: 51000, kind: 'palmMute' }
  ]
  s.analysis.chords[0].endFrame = 48000
  s.track.measures[3].lyrics.push({
    id: 'l',
    eventId: 'e3',
    verse: 1,
    text: '甲'
  })
  const before = JSON.stringify([s.track, s.grid, s.analysis])
  s.review()
  assert.equal(s.issues.length, 1)
  for (const reason of ['反复线', '技巧', '唱词', '和声', '时值', '不能合并'])
    assert.ok(s.issues[0].reason.includes(reason))
  assert.equal(JSON.stringify([s.track, s.grid, s.analysis]), before)
  s.grid.lead[6].start += 120
  assert.deepEqual(s.candidates(), [])
  s.grid.lead[6].start -= 240
  s.grid.instruments.push({ ...s.grid.lead[6], voice: 'instrumental' })
  assert.deepEqual(s.candidates(), [])
})

test('反复房子：共享段到访两次，尾音与随后段各播一次，按本遍绑定原音', () => {
  const s = exercise('abcabde')
  const [p] = s.candidates()
  assert.equal(p.kind, 'endings')
  assert.deepEqual(
    p.visits.map((v) => v.writtenMeasure),
    [1, 2, 3, 1, 2, 4, 5]
  )
  assert.deepEqual(
    p.visits.map((v) => v.measureId),
    ['m1', 'm2', 'm3', 'm1', 'm2', 'm6', 'm7']
  )
  assert.deepEqual(
    p.visits.map((v) => v.startFrame),
    s.grid.bars.map((b) => b.frame)
  )
  assert.deepEqual(
    p.visits.map((v) => v.endFrame),
    s.grid.bars.map((b) => b.endFrame)
  )
  s.review()
  assert.match(s.issues[0].reason, /房子.*1 房 3.*2 房 6/)
  assert.equal(s.issues[0].endFrame, s.grid.bars[5].endFrame)
  const three = exercise('abcabdabef').candidates()[0]
  assert.equal(three.third, 6)
  assert.deepEqual(
    three.visits.map((v) => v.measureId),
    ['m1', 'm2', 'm3', 'm1', 'm2', 'm6', 'm1', 'm2', 'm9', 'm10']
  )
  assert.deepEqual(exercise('abcab').candidates(), [])
})

test('房子主体的第二遍改词、改技巧仍保留原音；换扫向不能单独充当尾音', () => {
  const s = exercise('abcabd')
  s.track.measures[3].lyrics.push({
    id: 'l',
    eventId: 'e3',
    verse: 1,
    text: '乙'
  })
  s.track.techniques.push({ id: 'v', type: 'vibrato', fromNoteId: 't4' })
  const before = structuredClone(s.track)
  s.review()
  assert.equal(s.issues.length, 1)
  assert.match(s.issues[0].reason, /房子.*唱词.*技巧.*不能合并/)
  assert.deepEqual(s.track, before)
  s.grid.lead = s.grid.lead.filter((_, i) => i % 6 < 4)
  s.analysis.performance.accompaniment = [
    { startFrame: 32000, endFrame: 35000, kind: 'strum', direction: 'down' },
    { startFrame: 80000, endFrame: 83000, kind: 'strum', direction: 'up' }
  ]
  assert.ok(!s.candidates().some((p) => p.kind === 'endings'))
})

test('D.S. / D.C. 首次经过出口继续，回跳后才在 Fine 停止或经 To Coda 转入尾奏', () => {
  for (const segno of [false, true])
    for (const coda of [false, true]) {
      const start = Number(segno)
      const sections: [number, string][] = [
        [start, 'verse'],
        [start + 2, 'bridge'],
        [start + 4, 'verse']
      ]
      if (segno) sections.unshift([0, 'intro'])
      if (coda) sections.push([start + 6, 'outro'])
      const s = exercise(
        (segno ? 'h' : '') + 'abcdab' + (coda ? 'e' : ''),
        sections
      )
      const [p] = s.candidates()
      assert.equal(p.kind, `${segno ? 'ds' : 'dc'}Al${coda ? 'Coda' : 'Fine'}`)
      assert.deepEqual(
        p.visits.map((v) => v.measureId),
        s.track.measures.map((m, i) =>
          i === start + 4 || i === start + 5 ? s.track.measures[i - 4].id : m.id
        )
      )
      s.review()
      assert.match(s.issues[0].reason, segno ? /D\.S\..*Segno/ : /D\.C\..*曲首/)
      assert.match(s.issues[0].reason, coda ? /To Coda.*小节 Coda/ : /Fine/)
    }
})

test('多解落点、截断曲尾、非曲首选区及没有尾奏证据时不推断跳转', () => {
  const sections: [number, string][] = [
    [0, 'verse'],
    [2, 'bridge'],
    [4, 'verse']
  ]
  assert.deepEqual(exercise('abcdab', sections, 8000).candidates(), [])
  assert.deepEqual(exercise('abcdabe', sections).candidates(), [])
  const cut = exercise('abcdab', sections)
  cut.analysis.source.validFrames++
  assert.deepEqual(cut.candidates(), [])
  const many = exercise('abcdabefab', [
    ...sections,
    [6, 'bridge'],
    [8, 'verse']
  ])
  assert.deepEqual(many.candidates(), [])
})

test('拒绝环路、悬空出口、缺房、错序、漏播、多播及帧区间复用', () => {
  const { track, grid } = exercise('abcdab')
  const expected = track.measures.map((m) => m.id)
  const check = (plan = createPlaybackPlan(track)) =>
    checkStructureVisits(plan, expected, grid)
  const plan = createPlaybackPlan(track)
  assert.ok(check(plan))
  assert.equal(check({ ...plan, visits: plan.visits.slice(1) }), undefined)
  assert.equal(
    check({ ...plan, visits: [...plan.visits, ...plan.visits] }),
    undefined
  )
  assert.equal(
    check({ ...plan, visits: [...plan.visits].reverse() }),
    undefined
  )
  assert.equal(
    verifyStructureRoute(track, grid, {
      kind: 'repeat',
      first: 1,
      second: 1,
      length: 2
    }),
    undefined
  )
  assert.equal(
    verifyStructureRoute(track, grid, {
      kind: 'endings',
      first: 0,
      second: 4,
      length: 2
    }),
    undefined
  )
  track.measures[3].jumpMarks = [
    { id: 'jump', kind: 'dsAlCoda', segnoId: 'missing' }
  ]
  assert.equal(check(), undefined)
  assert.equal(
    verifyStructureRoute(track, grid, {
      kind: 'dcAlFine',
      first: 0,
      second: 4,
      length: 2
    }),
    undefined
  )
  track.measures[3].jumpMarks = []
  track.measures[1].jumpMarks = [
    { id: 'exit', kind: 'toCoda', codaId: 'missing' }
  ]
  track.measures[3].jumpMarks = [
    { id: 'jump', kind: 'dcAlCoda', toCodaId: 'exit' }
  ]
  assert.equal(check(), undefined)
  track.measures[1].jumpMarks = []
  track.measures[3].jumpMarks = []
  track.repeatEndingGroups = [
    {
      id: 'missing',
      startMeasureId: 'm1',
      sharedEndMeasureId: 'm2',
      endMeasureId: 'm4',
      passCount: 2,
      endings: [
        {
          id: 'only-first',
          startMeasureId: 'm3',
          endMeasureId: 'm3',
          passes: [1]
        }
      ]
    }
  ]
  assert.ok(createPlaybackPlan(track).repeatEndingIssue)
  assert.equal(check(), undefined)
  grid.bars[4].frame = grid.bars[0].frame
  assert.equal(check(plan), undefined)
})

/** 真实旧编谱器先生成独立的线性基准；折叠前后都通过项目文件解码器。
 * 仅合成节奏等长的练习，不读取验收产物，也不把候选试走轨当成实际谱面。 */
function linearExercise(
  pattern: string,
  sections?: [number, string][],
  words = true
) {
  const { analysis } = exercise(pattern, sections)
  analysis.chords = [...pattern].map((letter, i) => {
    const root = letter.charCodeAt(0) % 2 ? 'C' : 'G'
    return {
      root,
      bass: root,
      quality: 'major',
      startFrame: analysis.anchors[i].frame,
      endFrame: analysis.anchors[i + 1].frame
    }
  })
  if (words)
    analysis.performance.lyrics = analysis.melody.map((n, i) => ({
      noteId: n.noteId,
      text: pattern[Math.floor(i / 2)]
    }))
  const linear = compileLayeredScore(analysis, [], 'layered-1')
  const loaded = decodeScoreFile(Buffer.from(linear.baseLxmText))
  assert.ok(loaded.ok)
  const { document } = loaded
  const grid = tabGrid(linear.analysis)
  const fold = () =>
    foldStructure(
      document,
      grid,
      linear.bindings,
      linear.issues,
      linear.analysis
    )
  return { document, grid, linear, fold }
}

test('小节重复写入原生快照，不换拍位或绑定，编辑器可展开再保存', () => {
  const s = linearExercise('baaa', undefined, false)
  const folded = s.fold()
  assert.ok(
    folded,
    s.linear.issues
      .filter((q) => q.id.startsWith('tab-structure'))
      .map((q) => q.reason)
      .join('；')
  )
  const [track] = folded.document.score.tracks
  const repeated = track.measures.find((m) => m.measureRepeat)
  assert.ok(repeated)
  assert.equal(track.measures.length, s.grid.bars.length)
  assert.deepEqual(folded.bindings, s.linear.bindings)
  const expanded = applyScoreCommand(folded.document, {
    type: LXMScoreCommandEnum.ExpandMeasureRepeat,
    trackId: track.id,
    measureId: repeated.id
  })
  assert.ok(
    expanded.ok && expanded.changed && serializeScoreFile(expanded.document).ok
  )
  assert.deepEqual(
    createPlaybackPlan(expanded.document),
    createPlaybackPlan(s.document)
  )
})

test('真实反复线按录音到访重映射片段，字位独立复核，原文件及绑定保持不变', () => {
  const s = linearExercise('ababc')
  const original = JSON.stringify([s.document, s.linear.bindings])
  const folded = s.fold()
  assert.ok(folded)
  const issues = JSON.stringify(s.linear.issues)
  assert.deepEqual(s.fold(), folded)
  assert.equal(JSON.stringify(s.linear.issues), issues)
  assert.equal(original, JSON.stringify([s.document, s.linear.bindings]))
  const reopened = decodeScoreFile(Buffer.from(folded.baseLxmText))
  assert.ok(reopened.ok)
  const [t] = reopened.document.score.tracks
  assert.equal(t.startBarline, 'repeatStart')
  assert.equal(t.measures[1].barline, 'repeatEnd')
  assert.deepEqual(
    folded.structureVisits.map((v) => v.writtenMeasure),
    [1, 2, 1, 2, 3]
  )
  assert.deepEqual(
    folded.structureVisits.map((v) => v.startFrame),
    s.grid.bars.map((b) => b.frame)
  )
  const first = folded.bindings[0],
    again = folded.bindings.find((b) => b.measure === 3)!
  assert.equal(first.numberedItemId, again.numberedItemId)
  assert.notEqual(first.noteId, again.noteId)
  const expected = folded.structureVisits.map((v) => v.measureId)
  const check = () =>
    verifyWrittenStructure(
      s.document,
      reopened.document,
      expected,
      s.grid,
      s.linear.bindings
    )
  assert.ok(check())
  const lyric = t.measures[0].lyrics[0]
  lyric.text += 'x'
  assert.equal(check(), undefined)
  lyric.text = lyric.text.slice(0, -1)
  t.measures[0].numberedVoice.events[0].items[0].token = '0'
  assert.equal(check(), undefined)
  s.linear.bindings.pop()
  assert.equal(s.fold(), undefined)
  assert.ok(s.linear.issues.some((q) => q.reason.includes('绑定未能')))
})

test('相接两段共用双向反复边界，不多播第一段；所有定位仍按录音序号', () => {
  const s = linearExercise('ababcdcd')
  const folded = s.fold()
  assert.ok(folded)
  assert.equal(
    folded.document.score.tracks[0].measures[1].barline,
    'repeatBoth'
  )
  assert.deepEqual(
    folded.structureVisits.map((v) => v.writtenMeasure),
    [1, 2, 1, 2, 3, 4, 3, 4]
  )
  assert.deepEqual(
    folded.bindings.map((b) => b.measure),
    s.linear.bindings.map((b) => b.measure)
  )
  const expected = folded.structureVisits.map((v) => v.measureId)
  const check = () =>
    verifyWrittenStructure(
      s.document,
      folded.document,
      expected,
      s.grid,
      s.linear.bindings
    )
  const [track] = folded.document.score.tracks
  track.measures[1].barline = 'repeatEnd'
  assert.equal(check(), undefined)
  track.measures[1].barline = 'repeatBoth'
  track.measures[0].chordSymbols[0].chord.name += '-changed'
  assert.equal(check(), undefined)
})

test('原生二房与三房保留每房独立唱词，重开后实际播放到访恰好覆盖各遍', () => {
  for (const [pattern, count] of [
    ['abcabd', 2],
    ['abcabdabef', 3]
  ] as const) {
    const s = linearExercise(pattern)
    const result = s.fold()
    assert.ok(
      result,
      s.linear.issues
        .filter((q) => q.id.startsWith('tab-structure'))
        .map((q) => q.reason)
        .join('；')
    )
    const group = result.document.score.tracks[0].repeatEndingGroups?.[0]
    assert.equal(group?.passCount, count)
    const plan = createPlaybackPlan(result.document)
    assert.equal(plan.visits.length, pattern.length)
    assert.equal(plan.repeatEndingIssue, undefined)
    assert.equal(plan.durationTicks, s.grid.total)
    assert.deepEqual(
      plan.visits.map((v) => v.measureId),
      result.structureVisits.map((v) => v.measureId)
    )
    assert.deepEqual(
      plan.visits.map((v) =>
        result.document.score.tracks[0].measures[v.measureIndex].lyrics.map(
          (l) => l.text
        )
      ),
      s.document.score.tracks[0].measures.map((m) =>
        m.lyrics.map((l) => l.text)
      )
    )
  }
})

test('D.S. / D.C. 原生记号与对应出口只执行一次，悬空引用不能通过复核', () => {
  for (const segno of [false, true])
    for (const coda of [false, true]) {
      const start = Number(segno)
      const sections: [number, string][] = [
        [start, 'verse'],
        [start + 2, 'bridge'],
        [start + 4, 'verse']
      ]
      if (segno) sections.unshift([0, 'intro'])
      if (coda) sections.push([start + 6, 'outro'])
      const s = linearExercise(
        (segno ? 'h' : '') + 'abcdab' + (coda ? 'e' : ''),
        sections
      )
      const result = s.fold()
      assert.ok(result)
      const marks = result.document.score.tracks[0].measures.flatMap(
        (m) => m.jumpMarks ?? []
      )
      assert.equal(
        marks.some((m) => m.kind === 'segno'),
        segno
      )
      const plan = createPlaybackPlan(result.document)
      assert.equal(plan.visits.filter((v) => v.jump).length, coda ? 2 : 1)
      assert.equal(plan.jumpEnd?.kind, coda ? 'scoreEnd' : 'fine')
      const exit = marks.find((m) => m.kind === (coda ? 'toCoda' : 'fine'))!
      exit.id += '-moved'
      assert.equal(
        verifyWrittenStructure(
          s.document,
          result.document,
          result.structureVisits.map((v) => v.measureId),
          s.grid,
          s.linear.bindings
        ),
        undefined
      )
    }
})

test('仅跨线零宽和声边缘可忽略，实际占拍、技巧及异词都阻止共享', () => {
  const s = linearExercise('abab')
  const { chords, performance } = s.linear.analysis
  const frame = chords[1].startFrame
  chords[0].endFrame = chords[1].startFrame = frame - 1
  assert.ok(s.fold())
  chords[0].endFrame = chords[1].startFrame = frame - 1000
  assert.equal(s.fold(), undefined)
  assert.ok(!s.linear.issues.some((q) => q.reason.includes('已自动写入')))
  chords[0].endFrame = chords[1].startFrame = frame
  performance.techniques = [
    { kind: 'palmMute', startFrame: frame, endFrame: frame + 1000 }
  ]
  assert.equal(s.fold(), undefined)
  performance.techniques = []
  s.document.score.tracks[0].measures[2].lyrics[0].text += 'x'
  assert.equal(s.fold(), undefined)
})
