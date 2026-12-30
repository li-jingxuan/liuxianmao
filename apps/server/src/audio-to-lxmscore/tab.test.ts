// @env node
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  A4_CONTENT_WIDTH,
  applyScoreCommand,
  buildLayout,
  createPlaybackPlan,
  decodeScoreFile,
  LXMScoreCommandEnum,
  serializeScoreFile
} from '@liuxianmao/lxm-editor'
import type { LayerAnalysis } from './integration-contract.ts'
import {
  compileLayeredScore,
  tabPulseFrames,
  validateLayeredScore
} from './tab.ts'

/** 合成单音练习。选区非零，人声从反拍起，换和弦落在延音内部。 */
function fixture(): LayerAnalysis {
  return {
    schemaVersion: 1,
    source: {
      fileSha256: 'a'.repeat(64),
      sampleRate: 8000,
      validFrames: 48000,
      startFrame: 8000,
      endFrame: 40000
    },
    layers: { melody: 'available', chords: 'available' },
    keyRegions: [
      {
        startFrame: 8000,
        endFrame: 40000,
        tonic: 'A',
        mode: 'major',
        oneMidi: 57
      }
    ],
    anchors: [8000, 24000, 40000].map((frame, i) => ({
      frame,
      quarter: i * 4,
      measure: i + 1,
      tick: 0,
      meter: [4, 4],
      bpm: 120
    })),
    sections: [
      {
        startFrame: 8000,
        endFrame: 24000,
        id: 'a',
        label: '前奏',
        role: 'intro'
      },
      {
        startFrame: 24000,
        endFrame: 40000,
        id: 'b',
        label: '副歌',
        role: 'chorus'
      }
    ],
    melody: [
      {
        noteId: 'i',
        voice: 'instrumental',
        soundingMidi: 63,
        startFrame: 8000,
        endFrame: 10000
      },
      {
        noteId: 'v',
        voice: 'lead',
        soundingMidi: 61,
        startFrame: 26000,
        endFrame: 32000
      }
    ],
    chords: [
      {
        startFrame: 8000,
        endFrame: 28000,
        root: 'A',
        bass: 'A',
        quality: 'major'
      },
      { startFrame: 28000, endFrame: 40000, root: 'B', bass: 'B', quality: 'm' }
    ],
    performance: {
      lyrics: [{ noteId: 'v', text: '甲' }],
      accompaniment: [
        { startFrame: 8000, endFrame: 24000, kind: 'pluck' },
        { startFrame: 24000, endFrame: 40000, kind: 'strum' }
      ]
    }
  }
}

test('分层回读：人声休止、附点与逐字绑定独立于和声，夹位只作用一次', () => {
  const result = compileLayeredScore(fixture(), [])
  validateLayeredScore(result)
  const file = decodeScoreFile(Buffer.from(result.baseLxmText))
  assert.ok(file.ok)
  assert.ok(serializeScoreFile(file.document).ok)
  const [track] = file.document.score.tracks
  const [intro, sung] = track.measures
  assert.equal(file.document.score.keySignature, 'A')
  assert.equal(track.capo, 2)
  assert.equal(intro.chordSymbols[0].chord.name, 'G')
  assert.equal(intro.numberedVoice.events.length, 1)
  assert.equal(intro.numberedVoice.events[0].kind, 'rest')
  assert.equal(intro.beats.length, 8)
  const vocal = sung.numberedVoice.events.filter((e) => e.kind === 'notes')
  assert.equal(vocal.length, 1)
  assert.deepEqual(vocal[0].rhythm, { base: 'quarter', dots: 1 })
  assert.equal(vocal[0].tick, 480)
  assert.equal(sung.lyrics[0].eventId, vocal[0].id)
  assert.equal(sung.lyrics[0].text, '甲')
  assert.equal(result.bindings.find((b) => b.noteId === 'v')?.tabNoteId, '')
  const played = createPlaybackPlan(file.document)
  assert.deepEqual(played.warnings, [])
  assert.equal(played.durationTicks, 7680)
  assert.ok(played.sounds.some((s) => s.midi === 63 && s.startTick === 0))
  const crosses = intro.beats.flatMap((b) =>
    b.notes.filter((n) => n.fret === 'x')
  )
  assert.ok(crosses.length >= 7)
  for (const n of crosses)
    assert.ok(played.sounds.some((s) => s.noteId === n.id))
  for (const stroke of ['up', 'down']) {
    const sweep = track.techniques.find(
      (t) => t.type === 'strum' && t.stroke === stroke
    )
    assert.ok(sweep?.type === 'strum')
    const strings = played.sounds.filter((s) => s.beatId === sweep.beatId)
    assert.ok(strings.length >= 2)
    assert.equal(strings[0].string < strings[1].string, stroke === 'up')
  }
})

test('孤立拨弦跨和声只起一次，孤立上扫不扩成节型；其他空白不靠混音峰或段落名续弹', () => {
  const a = fixture()
  a.performance.pulseFrames = Array.from(
    { length: 16 },
    (_, i) => 8000 + i * 2000
  )
  a.performance.accompaniment = [
    { startFrame: 24000, endFrame: 30000, kind: 'pluck', midi: 64 },
    { startFrame: 32000, endFrame: 38000, kind: 'strum', direction: 'up' }
  ]
  const result = compileLayeredScore(a, [])
  const f = decodeScoreFile(Buffer.from(result.baseLxmText))
  assert.ok(f.ok)
  const plan = createPlaybackPlan(f.document)
  const held = plan.sounds.filter((s) => s.startTick === 3840)
  assert.equal(held.length, 1)
  assert.equal(held[0].midi, 64)
  assert.equal(held[0].endTick, 5280)
  assert.equal(plan.sounds.filter((s) => s.startTick < 3840).length, 1)
  const strums = f.document.score.tracks[0].techniques.filter(
    (t) => t.type === 'strum'
  )
  assert.equal(strums.length, 1)
  assert.equal(strums[0].stroke, 'up')
})

test('跨小节续音只绑首字，连续同音重起仍可单独改词并保存重开', () => {
  const a = fixture()
  const lead = a.melody[1]
  lead.startFrame = 22000
  lead.endFrame = 26000
  a.melody.push({ ...lead, noteId: 'v2', startFrame: 26000, endFrame: 28000 })
  a.performance.lyrics.push(
    { noteId: 'v', text: '乙' },
    { noteId: 'v2', text: '丙' }
  )
  const result = compileLayeredScore(a, [])
  const f = decodeScoreFile(Buffer.from(result.baseLxmText))
  assert.ok(f.ok)
  const [t] = f.document.score.tracks
  assert.equal(t.numberedMarks.filter((t) => t.type === 'tie').length, 1)
  assert.deepEqual(
    t.measures.flatMap((m) => m.lyrics.map((l) => l.text)),
    ['甲乙', '丙']
  )
  const m = t.measures[1]
  const changed = applyScoreCommand(f.document, {
    type: LXMScoreCommandEnum.SetLyric,
    trackId: t.id,
    measureId: m.id,
    eventId: m.lyrics[0].eventId,
    verse: 1,
    text: '丁'
  })
  assert.ok(changed.ok && changed.changed)
  const saved = serializeScoreFile(changed.document)
  assert.ok(saved.ok)
  const opened = decodeScoreFile(Buffer.from(saved.text))
  assert.ok(opened.ok)
  assert.equal(opened.document.score.tracks[0].measures[1].lyrics[0].text, '丁')
  assert.deepEqual(
    createPlaybackPlan(opened.document),
    createPlaybackPlan(f.document)
  )
  // 用户另存的文件可编辑，但不能拿来冒充编译时那份冻结成品。
  assert.throws(() =>
    validateLayeredScore({ ...result, baseLxmText: saved.text })
  )
  assert.throws(() =>
    validateLayeredScore({ ...result, bindings: result.bindings.slice(1) })
  )
})

test('同一演奏和唱腔的不同遍次各自绑定，未确认的反复和跳转不驱动试听', () => {
  const a = fixture()
  const lead = a.melody[1]
  a.melody = [
    { ...lead, noteId: 'other', startFrame: 10000, endFrame: 16000 },
    lead
  ]
  a.performance.lyrics.unshift({ noteId: 'other', text: '乙' })
  a.performance.accompaniment = [
    { startFrame: 8000, endFrame: 40000, kind: 'pluck' }
  ]
  a.chords = [{ ...a.chords[0], endFrame: 40000 }]
  const result = compileLayeredScore(a, [])
  const f = decodeScoreFile(Buffer.from(result.baseLxmText))
  assert.ok(f.ok)
  const [t] = f.document.score.tracks
  assert.deepEqual(
    t.measures.flatMap((m) => m.lyrics.map((l) => l.text)),
    ['乙', '甲']
  )
  assert.deepEqual(
    createPlaybackPlan(f.document).visits.map((v) => v.measureIndex),
    [0, 1]
  )
  assert.ok(
    result.issues.some((q) => q.kind === 'layer' && q.reason.includes('遍次'))
  )
})

test('确认来源：静音、只有和弦、孤立峰与器乐错绑不能生成完整弹唱谱', () => {
  const a = fixture()
  const pcm = Buffer.alloc(64000)
  assert.deepEqual(tabPulseFrames(a, pcm), [])
  pcm.writeInt16LE(16000, 8000)
  const pulses = tabPulseFrames(a, pcm)
  assert.deepEqual(pulses, [12000])
  const wrong = structuredClone(a)
  wrong.performance.lyrics[0].noteId = 'i'
  assert.throws(() => compileLayeredScore(wrong, []), /主唱/)
  a.performance.accompaniment = []
  assert.throws(() => compileLayeredScore(a, []), /伴奏证据不足/)
  a.performance.pulseFrames = pulses
  assert.throws(() => compileLayeredScore(a, []), /伴奏证据不足/)
})

test('收音与同音重起共用一个源帧时，不为对齐网格虚增休止', () => {
  const a = fixture()
  const n = a.melody[1]
  a.melody = [
    { ...n, startFrame: 24000, endFrame: 25500 },
    { ...n, noteId: 'again', startFrame: 25500, endFrame: 27700 }
  ]
  const f = decodeScoreFile(Buffer.from(compileLayeredScore(a, []).baseLxmText))
  assert.ok(f.ok)
  const [t] = f.document.score.tracks
  assert.deepEqual(
    t.measures[1].numberedVoice.events.slice(0, 2).map((e) => e.kind),
    ['notes', 'notes']
  )
  assert.equal(t.numberedMarks.length, 0)
})

test('分层版本与冻结证据严格配对，线性谱禁止额外遍次映射，旧稿不按新版重建', () => {
  const a = fixture()
  a.performance.lyrics = []
  a.performance.alignments = []
  const old = compileLayeredScore(a, [], 'layered-1')
  assert.equal(old.compilerVersion, 'layered-1')
  assert.throws(() => compileLayeredScore(a, [], 'layered-2'), /版本/)
  assert.throws(() => validateLayeredScore({ ...old, structureVisits: [] }))
  const next = structuredClone(a)
  next.performance.revision = 2
  const r = compileLayeredScore(next, [])
  assert.equal(r.compilerVersion, 'layered-2')
  assert.ok(!('structureVisits' in r))
  assert.equal(r.baseLxmText, old.baseLxmText)
  validateLayeredScore(old)
  validateLayeredScore(r)
  assert.throws(() => compileLayeredScore(next, [], 'layered-1'), /版本/)
  assert.throws(
    () => validateLayeredScore({ ...r, compilerVersion: 'layered-1' }),
    /版本/
  )
  assert.throws(() => validateLayeredScore({ ...r, structureVisits: [] }))
  assert.throws(() =>
    validateLayeredScore({ ...r, bindings: r.bindings.slice(1) })
  )
})

test('器乐长音优先：可选伴奏不切断实际填花，保持原始时长与音高', () => {
  const a = fixture()
  a.melody[0].endFrame = 14000
  const result = compileLayeredScore(a, [])
  const f = decodeScoreFile(Buffer.from(result.baseLxmText))
  assert.ok(f.ok)
  const source = result.bindings.filter((b) => b.noteId === 'i')
  assert.equal(source.length, 1)
  const played = createPlaybackPlan(f.document).sounds.find(
    (s) => s.noteId === source[0].tabNoteId
  )
  assert.equal(played?.endTick, 1440)
  assert.equal(played?.midi, 63)
  assert.deepEqual(f.document.score.tracks[0].measures[0].beats[0].rhythm, {
    base: 'quarter',
    dots: 1
  })
})

test('同音按独立字音证据分片，连线保持唯一源起音；缺边界不等分、不拆英文', () => {
  const a = fixture()
  a.performance.lyrics = [{ noteId: 'v', text: '甲乙丙' }]
  a.performance.alignments = [26000, 27500, 30500].map((startFrame, index) => ({
    windowId: 0,
    index,
    startFrame,
    endFrame: [27500, 30500, 32000][index],
    noteIds: ['v'],
    lyricNoteIds: ['v']
  }))
  function read() {
    const r = compileLayeredScore(a, [])
    const f = decodeScoreFile(Buffer.from(r.baseLxmText))
    assert.ok(f.ok)
    return {
      track: f.document.score.tracks[0],
      bindings: r.bindings.filter((b) => b.noteId === 'v')
    }
  }
  const { track, bindings } = read()
  assert.deepEqual(
    track.measures[1].lyrics.map((l) => l.text),
    ['甲', '乙', '丙']
  )
  assert.deepEqual(
    bindings.map((b) => b.tick),
    [480, 840, 1560]
  )
  assert.equal(track.numberedMarks.filter((m) => m.type === 'tie').length, 2)
  a.performance.lyrics[0].text = 'abc'
  assert.deepEqual(
    read().track.measures[1].lyrics.map((l) => l.text),
    ['abc']
  )
  a.performance.lyrics[0].text = '甲乙丙'
  a.performance.alignments.pop()
  assert.deepEqual(
    read().track.measures[1].lyrics.map((l) => l.text),
    ['甲乙丙']
  )
  a.performance.lyrics[0].text = '乙丙'
  a.performance.alignments = [27500, 30500].map((startFrame, index) => ({
    windowId: 0,
    index,
    startFrame,
    endFrame: index ? 32000 : 30500,
    noteIds: ['v'],
    lyricNoteIds: ['v']
  }))
  const late = read()
  assert.deepEqual(
    late.bindings.map((b) => b.tick),
    [480, 840, 1560]
  )
  assert.deepEqual(
    late.track.measures[1].lyrics.map((l) => l.eventId),
    ['m2v840', 'm2v1560']
  )
})

test('二期跨节同音只借已有延音落字，外文按独立音节原样写入、编辑和回读', () => {
  const a = fixture()
  a.performance.revision = 2
  Object.assign(a.melody[1], { startFrame: 22000, endFrame: 26000 })
  a.performance.lyrics = [{ noteId: 'v', text: 'moru' }]
  a.performance.alignments = [22000, 24100].map((startFrame, index) => ({
    startFrame,
    endFrame: index ? 26000 : 24100,
    windowId: 0,
    index,
    noteIds: ['v'],
    lyricNoteIds: ['v'],
    lyricUnits: [index ? 'ru' : 'mo']
  }))
  const result = compileLayeredScore(a, [], 'layered-2')
  const f = decodeScoreFile(Buffer.from(result.baseLxmText))
  assert.ok(f.ok)
  const [track] = f.document.score.tracks
  assert.deepEqual(
    track.measures.map((m) => m.lyrics.map((l) => l.text)),
    [['mo'], ['ru']]
  )
  assert.equal(track.numberedMarks.length, 1)
  assert.deepEqual(
    result.bindings
      .filter((b) => b.noteId === 'v')
      .map((b) => [b.measure, b.tick]),
    [
      [1, 3360],
      [2, 0]
    ]
  )
  validateLayeredScore(result)
  const m = track.measures[1]
  const change = applyScoreCommand(f.document, {
    type: LXMScoreCommandEnum.SetLyric,
    trackId: track.id,
    measureId: m.id,
    eventId: m.lyrics[0].eventId,
    verse: 1,
    text: 'ri'
  })
  assert.ok(change.ok && change.changed)
  const saved = serializeScoreFile(change.document)
  assert.ok(saved.ok)
  const opened = decodeScoreFile(Buffer.from(saved.text))
  assert.ok(opened.ok)
  assert.deepEqual(
    opened.document.score.tracks[0].measures.map((m) => m.lyrics[0].text),
    ['mo', 'ri']
  )
  assert.deepEqual(
    createPlaybackPlan(f.document),
    createPlaybackPlan(opened.document)
  )
  assert.throws(() =>
    validateLayeredScore({ ...result, baseLxmText: saved.text })
  )
})

test('二期两个字可直接落在已有跨节延音时，不为更近的格点多加连线', () => {
  const a = fixture()
  a.performance.revision = 2
  Object.assign(a.melody[1], { startFrame: 22000, endFrame: 25000 })
  a.performance.lyrics = [{ noteId: 'v', text: '甲乙' }]
  a.performance.alignments = [22000, 23300].map((startFrame, i) => ({
    windowId: 0,
    index: i,
    startFrame,
    endFrame: i ? 25000 : 23300,
    noteIds: ['v'],
    lyricNoteIds: ['v'],
    lyricUnits: [i ? '乙' : '甲']
  }))
  const r = compileLayeredScore(a, [])
  const f = decodeScoreFile(Buffer.from(r.baseLxmText))
  assert.ok(f.ok)
  const track = f.document.score.tracks[0]
  assert.equal(track.numberedMarks.length, 1)
  assert.deepEqual(
    track.measures.map((m) => m.lyrics.map((l) => l.text)),
    [['甲'], ['乙']]
  )
})

test('二期独立字明显晚入只借原音的已有后片，首片空唱且不改变演奏或绑定', () => {
  const a = fixture()
  a.performance.revision = 2
  // 此持续音原本须写成两片。拖腔延续到下一起音，字首只属于前音；
  // 对照组只把时间证据改回起音，比较实际回读的节奏、连线、绑定和播放。
  Object.assign(a.melody[1], { startFrame: 25000, endFrame: 30000 })
  a.melody.push({
    ...a.melody[1],
    noteId: 'tail',
    startFrame: 30000,
    endFrame: 33000
  })
  const run = (startFrame: number) => {
    a.performance.alignments = [
      {
        windowId: 0,
        index: 0,
        startFrame,
        endFrame: 33000,
        noteIds: ['v', 'tail'],
        lyricNoteIds: ['v'],
        lyricUnits: ['甲']
      }
    ]
    const result = compileLayeredScore(a, [])
    const f = decodeScoreFile(Buffer.from(result.baseLxmText))
    assert.ok(f.ok)
    const [track] = f.document.score.tracks
    const m = track.measures[1]
    assert.equal(m.lyrics.length, 1)
    const tick = m.numberedVoice.events.find(
      (e) => e.id === m.lyrics[0].eventId
    )?.tick
    return {
      result,
      tick,
      marks: track.numberedMarks,
      voice: m.numberedVoice,
      play: createPlaybackPlan(f.document)
    }
  }
  const early = run(25000)
  const late = run(28400)
  assert.equal(early.tick, 240)
  assert.equal(late.tick, 960)
  assert.equal(late.marks.length, 1)
  assert.deepEqual(late.marks, early.marks)
  assert.deepEqual(late.voice, early.voice)
  assert.deepEqual(late.result.bindings, early.result.bindings)
  assert.deepEqual(late.play, early.play)
  validateLayeredScore(late.result)
  assert.throws(() =>
    validateLayeredScore({
      ...late.result,
      baseLxmText: early.result.baseLxmText
    })
  )
  // 后片距实测字首超过容差，或时值已能一笔写完，都不得为独字新切一片。
  assert.equal(run(29500).tick, 240)
  a.melody[1].endFrame = 29000
  const unbroken = run(28100)
  assert.equal(unbroken.tick, 240)
  assert.equal(unbroken.marks.length, 0)
})

test('二期字首只能在实测区间内分片，不拆合写、不造短音、不跨休止，并拒绝错序证据', () => {
  const a = fixture()
  a.performance.revision = 2
  const n = a.melody[1]
  n.endFrame = 28000
  a.performance.lyrics = [{ noteId: 'v', text: '甲乙' }]
  const one = {
    windowId: 0,
    index: 0,
    startFrame: 26000,
    endFrame: 27000,
    noteIds: ['v'],
    lyricNoteIds: ['v'],
    lyricUnits: ['甲']
  }
  const two = {
    ...one,
    index: 1,
    startFrame: 27000,
    endFrame: 28000,
    lyricUnits: ['乙']
  }
  const text = () => {
    const r = compileLayeredScore(a, [])
    const f = decodeScoreFile(Buffer.from(r.baseLxmText))
    assert.ok(f.ok)
    return f.document.score.tracks[0].measures.flatMap((m) =>
      m.lyrics.map((l) => l.text)
    )
  }
  a.performance.alignments = [one, two]
  assert.deepEqual(text(), ['甲', '乙'])
  a.performance.alignments = [{ ...one, lyricUnits: ['甲乙'] }]
  assert.deepEqual(text(), ['甲乙'])
  n.endFrame = 27000
  a.performance.alignments = [
    { ...one, endFrame: 26500 },
    { ...two, startFrame: 26500 }
  ]
  assert.deepEqual(text(), ['甲乙'])
  n.endFrame = 28100
  a.performance.alignments = [
    { ...one, endFrame: 28000 },
    { ...two, startFrame: 28010, endFrame: 28800 }
  ]
  assert.deepEqual(text(), ['甲乙'])
  a.performance.alignments = [two, one]
  assert.throws(text)
  a.performance.alignments = [one, { ...two, lyricUnits: ['丙'] }]
  assert.throws(text)
  a.performance.alignments = [
    { ...one, lyricUnits: ['甲乙'] },
    { ...two, lyricUnits: [''] }
  ]
  assert.throws(text)
  a.performance.alignments = [one, two]
  delete a.performance.revision
  assert.throws(text)
})

test('二期可逆反复：真实书写缩短，逐遍时间、源音和试听不变，伪造第二遍映射须拒收', () => {
  // 四个合成小节，两节为一组。每一遍的源 ID 和绝对帧互异，不能按书写小节
  // 覆盖第二遍的校对位置。第二遍改词后必须回退到线性稿。
  const a = fixture()
  a.source.endFrame = a.source.validFrames = 72000
  a.keyRegions[0].endFrame = 72000
  a.anchors = Array.from({ length: 5 }, (_, i) => ({
    ...a.anchors[0],
    measure: i + 1,
    quarter: i * 4,
    frame: 8000 + i * 16000
  }))
  a.sections = [{ ...a.sections[0], role: 'verse', endFrame: 72000 }]
  a.chords = Array.from({ length: 4 }, (_, i) => ({
    ...a.chords[i % 2],
    startFrame: 8000 + i * 16000,
    endFrame: 24000 + i * 16000
  }))
  a.melody = Array.from({ length: 8 }, (_, i) => ({
    ...a.melody[1],
    noteId: `s${i}`,
    soundingMidi: 60 + (i % 4),
    startFrame: 8000 + i * 8000,
    endFrame: 12000 + i * 8000
  }))
  a.performance = {
    revision: 2,
    accompaniment: [{ kind: 'pluck', startFrame: 8000, endFrame: 72000 }],
    lyrics: a.melody.map((n) => ({ noteId: n.noteId, text: '甲' })),
    alignments: a.melody.map(({ noteId, startFrame, endFrame }, index) => ({
      windowId: 0,
      index,
      startFrame,
      endFrame,
      noteIds: [noteId],
      lyricNoteIds: [noteId],
      lyricUnits: ['甲']
    }))
  }
  const result = compileLayeredScore(a, [])
  const file = decodeScoreFile(Buffer.from(result.baseLxmText))
  assert.ok(file.ok)
  assert.equal(file.document.score.tracks[0].measures.length, 2)
  assert.deepEqual(
    createPlaybackPlan(file.document).visits.map((v) => v.measureIndex),
    [0, 1, 0, 1]
  )
  assert.deepEqual(
    result.structureVisits?.map((v) => [
      v.writtenMeasure,
      v.measure,
      v.startFrame
    ]),
    [
      [1, 1, 8000],
      [2, 2, 24000],
      [1, 3, 40000],
      [2, 4, 56000]
    ]
  )
  assert.equal(
    result.bindings[0].numberedItemId,
    result.bindings[4].numberedItemId
  )
  assert.deepEqual(
    result.bindings.map((b) => b.noteId),
    a.melody.map((n) => n.noteId)
  )
  validateLayeredScore(result)
  const wrong = structuredClone(result)
  wrong.structureVisits![2].startFrame++
  assert.throws(() => validateLayeredScore(wrong))
  assert.throws(() =>
    validateLayeredScore({ ...result, structureVisits: undefined })
  )
  const swapped = structuredClone(result)
  swapped.bindings[4].measure = 1
  assert.throws(() => validateLayeredScore(swapped))
  a.performance.lyrics[4].text = '乙'
  a.performance.alignments![4].lyricUnits = ['乙']
  const linear = compileLayeredScore(a, [])
  assert.ok(!('structureVisits' in linear))
  validateLayeredScore(linear)
})

test('真实上扫与填花共拍保留独立起音，缺指型时按原始帧留疑点', () => {
  const a = fixture()
  a.performance.accompaniment[0] = {
    kind: 'strum',
    startFrame: 8000,
    endFrame: 10000,
    direction: 'up'
  }
  const r = compileLayeredScore(a, [])
  const f = decodeScoreFile(Buffer.from(r.baseLxmText))
  assert.ok(f.ok)
  const sounds = createPlaybackPlan(f.document).sounds.filter(
    (s) => s.startTick < 480
  )
  assert.ok(
    sounds.some(
      (s) =>
        s.midi === 63 && s.startTick === 0 && !s.techniques.includes('strum')
    )
  )
  assert.ok(sounds.filter((s) => s.techniques.includes('strum')).length >= 2)
  a.chords[0].startFrame = 12000
  const conflict = compileLayeredScore(a, [])
  assert.ok(
    conflict.issues.some(
      (q) =>
        q.startFrame === 8000 &&
        q.endFrame === 10000 &&
        q.reason.includes('扫弦')
    )
  )
  validateLayeredScore(conflict)
})

test('按实录弦号、绝对品与独立帧核验技巧，错位保留定位疑点，不从模板推算', () => {
  for (const kind of [
    'hammerOn',
    'pullOff',
    'slideUp',
    'slideDown',
    'bend',
    'palmMute',
    'harmonic'
  ] as const) {
    const a = fixture()
    const down = kind === 'pullOff' || kind === 'slideDown'
    const pair = down || kind === 'slideUp' || kind === 'hammerOn'
    const midi = kind === 'harmonic' ? 78 : down ? 69 : 68
    const target = down ? 68 : 69
    a.performance.accompaniment = [
      { kind: 'pluck', midi, startFrame: 12000, endFrame: 14000 },
      { kind: 'pluck', midi: target, startFrame: 14000, endFrame: 16000 }
    ]
    const e = {
      kind,
      startFrame: 12000,
      endFrame: pair ? 16000 : 14000,
      string: 1,
      midi,
      fret: midi - 64,
      ...(pair
        ? { targetMidi: target, targetFret: target - 64 }
        : kind === 'bend'
          ? { targetMidi: midi + 2 }
          : {})
    }
    a.performance.techniques = [e]
    const r = compileLayeredScore(a, [])
    const f = decodeScoreFile(Buffer.from(r.baseLxmText))
    assert.ok(f.ok)
    const type = kind === 'harmonic' ? 'naturalHarmonic' : kind
    assert.ok(
      createPlaybackPlan(f.document).sounds.some((s) =>
        s.techniques.includes(type)
      ),
      kind
    )
    e.startFrame++
    const other = compileLayeredScore(a, [])
    assert.ok(
      other.issues.some(
        (q) => q.startFrame === 12001 && q.endFrame === e.endFrame
      )
    )
    assert.ok(!other.baseLxmText.includes(`"${type}"`))
  }
})

test('长练习按实际谱行分配指型，段首多保留一种，名称模式也能播放和编辑', () => {
  // 合成单音变和弦练习。每个八分换一次指型，迫使全显布局触发投影预算；
  // 小节数不参与断行断言，断行始终以公开布局结果为准。
  const a = fixture()
  const bars = 120
  const endFrame = a.source.startFrame + bars * 16000
  a.source.endFrame = a.source.validFrames = endFrame
  a.keyRegions[0].oneMidi = 60
  a.keyRegions[0].tonic = 'C'
  a.keyRegions[0].endFrame = endFrame
  a.sections = [{ ...a.sections[0], endFrame }]
  a.melody = [a.melody[1]]
  a.performance.accompaniment = [{ startFrame: 8000, endFrame, kind: 'pluck' }]
  a.anchors = Array.from({ length: bars + 1 }, (_, i) => ({
    ...a.anchors[0],
    frame: 8000 + i * 16000,
    quarter: i * 4,
    measure: i + 1
  }))
  const shapes = [
    ['C', 'major'],
    ['E', 'm'],
    ['A', '7'],
    ['D', '7']
  ]
  a.chords = Array.from({ length: bars * 8 }, (_, i) => {
    const [root, quality] = shapes[i % shapes.length]
    return {
      root,
      bass: root,
      quality,
      startFrame: 8000 + i * 2000,
      endFrame: 10000 + i * 2000
    }
  })
  const file = decodeScoreFile(
    Buffer.from(compileLayeredScore(a, []).baseLxmText)
  )
  assert.ok(file.ok)
  const track = file.document.score.tracks[0]
  const { systems } = buildLayout(file.document, {
    systemWidth: A4_CONTENT_WIDTH,
    density: 'compact'
  })
  for (const [i, system] of systems.entries()) {
    const symbols = system.measures.flatMap(
      (m) => track.measures[m.index].chordSymbols
    )
    assert.ok(symbols.every((s) => s.chord.diagram))
    const visible = symbols.filter((s) => s.display === 'nameAndDiagram')
    assert.equal(visible.length, i === 0 ? 4 : 3)
    assert.equal(new Set(visible.map((s) => s.chord.name)).size, visible.length)
  }
  const plan = createPlaybackPlan(file.document)
  assert.equal(plan.sounds.length, bars * 8)
  assert.deepEqual(plan.warnings, [])
  const edited = applyScoreCommand(file.document, {
    type: LXMScoreCommandEnum.SetLyric,
    trackId: track.id,
    measureId: track.measures[1].id,
    eventId: track.measures[1].lyrics[0].eventId,
    verse: 1,
    text: '乙'
  })
  assert.ok(
    edited.ok && edited.changed && serializeScoreFile(edited.document).ok
  )
})
