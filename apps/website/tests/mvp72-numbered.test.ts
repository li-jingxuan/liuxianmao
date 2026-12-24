import { websiteEditorSession } from '../app/website-editor-session'
import { describe, expect, it } from 'vitest'
import {
  A4_CONTENT_WIDTH,
  buildLayout,
  hitTestNumbered,
  loadDocument,
  parseNumberedSequence,
  layoutParagraphFocus,
  collectMusicTextMeasureRequests,
  copyChordPreset
} from '@liuxianmao/lxm-editor'
import {
  EXAMPLE_MVP_7_2_DOCUMENT,
  DEFAULT_MOCK_DOCUMENT
} from '../../../packages/lxm-editor/example/fixtures'
import { getMeasureContentBottom } from '../../../packages/lxm-editor/src/layout/rhythm/rhythm-bounds'
import { createEditorSessionStore as createEditorSession } from '../../../packages/lxm-editor-react/src/stores/editor-store'
import { buildScoreScene } from '@liuxianmao/lxm-editor'
import { createNumberedWithLyrics } from '../../../packages/lxm-editor/tests/fixtures/numbered-with-lyrics'

describe('简谱八度语法边界', () => {
  it.each(['1..', '#4..', 'n6..', "b7'''", "♯2'''", "1..+3'''"])(
    '接受低两八度和高三八度：%s',
    (raw) => expect(parseNumberedSequence(raw).ok).toBe(true)
  )

  it.each(['1...', '#4...', 'n6...', "1''''", '1..+3...', "1.'"])(
    '拒绝超出边界或混合八度：%s',
    (raw) => {
      expect(parseNumberedSequence(raw)).toEqual({
        ok: false,
        message: expect.stringContaining(
          "高音用 '（最多 3 个），低音用 .（最多 2 个）"
        )
      })
    }
  )

  it('文档加载拒绝低三八度并保留高三八度', () => {
    const document = structuredClone(EXAMPLE_MVP_7_2_DOCUMENT)
    document.score.tracks[0]!.measures[0]!.numberedVoice.events[0]!.items[0]!.token =
      '1...'
    expect(loadDocument(JSON.stringify(document)).ok).toBe(false)
    document.score.tracks[0]!.measures[0]!.numberedVoice.events[0]!.items[0]!.token =
      "1'''"
    expect(loadDocument(JSON.stringify(document)).ok).toBe(true)
  })
})

/** 验证首页默认谱，另用独立节奏夹具覆盖布局、会话和导出投影。 */
describe('MVP v7.2 简谱 mock', () => {
  it('首页通过正式加载器默认加载四十二小节《理想》', () => {
    const loaded = loadDocument(JSON.stringify(DEFAULT_MOCK_DOCUMENT))
    expect(loaded.ok, JSON.stringify(loaded)).toBe(true)
    expect(websiteEditorSession.getDocument()).toEqual(DEFAULT_MOCK_DOCUMENT)
    // 通过修订号确认首页会话读到的是用户导出的新版《理想》。
    expect(DEFAULT_MOCK_DOCUMENT.documentRevision).toBe(799)
    expect(DEFAULT_MOCK_DOCUMENT.score).toMatchObject({
      title: '理想',
      keySignature: 'G',
      meta: { 'lxm:tonality': { version: 1, tonic: 'G', mode: 'major' } }
    })
    const track = DEFAULT_MOCK_DOCUMENT.score.tracks[0]!
    expect(track.measures).toHaveLength(42)
    expect(track.measures.map((measure) => measure.timeSignature)).toEqual(
      Array.from({ length: 42 }, () => ({ numerator: 4, denominator: 4 }))
    )
    expect(track.measures.map((m) => m.numberedVoice.events.length)).toEqual([
      4, 4, 4, 4, 4, 4, 4, 4, 12, 12, 11, 5, 12, 10, 13, 5, 10, 4, 10, 5, 11,
      10, 10, 7, 11, 11, 12, 9, 8, 12, 12, 6, 5, 11, 6, 5, 4, 12, 5, 14, 5, 4
    ])
    expect(track.measures.flatMap((m) => m.numberedVoice.events)).toHaveLength(
      331
    )
    expect(track.techniques).toHaveLength(196)
    expect(
      track.measures.flatMap((m) => m.chordSymbols.map((c) => c.chord.name))
    ).toEqual([
      'G',
      'C',
      'Asus2',
      'G',
      'G',
      'Am',
      'D',
      'G',
      'G',
      'Gadd9',
      'Asus2',
      'Dsus2',
      'Gadd9',
      'G',
      'Asus2',
      'Dsus2',
      'Gadd9',
      'C',
      'G',
      'C',
      'G',
      'C',
      'Bm',
      'E',
      'Am',
      'C',
      'Am',
      'D',
      'C',
      'G',
      'Am',
      'D',
      'G',
      'G7',
      'C',
      'Bm',
      'E',
      'Am',
      'C',
      'Dsus4',
      'D',
      'C',
      'C',
      'Dsus4',
      'D',
      'C',
      'G',
      'C',
      'D7',
      'G'
    ])
    for (const measure of track.measures.slice(0, 8)) {
      expect(
        measure.numberedVoice.events.map((event) => ({
          tick: event.tick,
          rhythm: event.rhythm,
          kind: event.kind,
          tokens: event.items.map((item) => item.token)
        }))
      ).toEqual(
        [0, 960, 1920, 2880].map((tick) => ({
          tick,
          rhythm: { base: 'quarter', dots: 0 },
          kind: 'rest',
          tokens: ['0']
        }))
      )
    }
    const ninth = track.measures[8]!
    expect(
      ninth.numberedVoice.events.flatMap((event) =>
        event.items.map((item) => item.token)
      )
    ).toEqual(['0', '3', '2', '3', '3', '2', '3', '5', '3', '3', '2', '1'])
    expect(ninth.lyrics.map((lyric) => lyric.text).join('')).toBe(
      '一个人住在这城市为了'
    )
    const tenth = track.measures[9]!
    expect(tenth.lyrics.map((lyric) => lyric.text).join('')).toBe(
      '填饱肚子就已精疲力还'
    )
    expect(
      tenth.numberedVoice.events.slice(0, 8).map((event) => ({
        tick: event.tick,
        rhythm: event.rhythm,
        tokens: event.items.map((item) => item.token)
      }))
    ).toEqual(
      Array.from({ length: 8 }, (_, i) => ({
        tick: i * 240,
        rhythm: { base: 'sixteenth', dots: 0 },
        tokens: ['1']
      }))
    )
    expect(track.measures[10]!.beats.map((beat) => beat.tick)).toEqual([
      0, 480, 720, 960, 1200, 1440, 1680, 1920, 2400, 2640, 2880, 3120, 3360,
      3600
    ])
    expect(
      track.measures[10]!.beats.every((beat) => beat.notes[0]?.fret === 'x')
    ).toBe(true)
    const fifteenth = track.measures[14]!
    expect(
      fifteenth.numberedVoice.events.flatMap((event) =>
        event.items.map((item) => item.token)
      )
    ).toEqual(['1', '2', '2', '1', '2', '2', '1', '6', '5', '5', '5', '3', '2'])
    expect(fifteenth.lyrics.map((lyric) => lyric.text).join('')).toBe(
      '想哭就把泪咽进一腔热血的胸'
    )
    expect(track.measures[15]!.barline).toBe('repeatStart')
    expect(track.measures[32]!.barline).toBe('repeatEnd')
  })

  it('正式加载无曲名歌词的节奏夹具时保留特殊符号、空拍与技巧', () => {
    const loaded = loadDocument(JSON.stringify(EXAMPLE_MVP_7_2_DOCUMENT))
    if (!loaded.ok) throw new Error(loaded.errors.join('；'))
    expect(loaded.document.documentRevision).toBe(
      EXAMPLE_MVP_7_2_DOCUMENT.documentRevision
    )
    expect(loaded.document.score.title).toBe('')
    const track = loaded.document.score.tracks[0]!
    expect(track.measures).toHaveLength(8)
    expect(track.measures.flatMap((m) => m.lyrics)).toEqual([])
    const events = track.measures.flatMap((m) => m.numberedVoice.events)
    expect(events).toHaveLength(29)
    expect(track.techniques.map((technique) => technique.type)).toEqual([
      'hammerOn',
      'slideUp',
      'tie',
      'bend',
      'trill',
      'arpeggio',
      'strum',
      'palmMute',
      'letRing'
    ])
    expect(track.measures.map((m) => m.chordSymbols)).toEqual(
      EXAMPLE_MVP_7_2_DOCUMENT.score.tracks[0]!.measures.map(
        (m) => m.chordSymbols
      )
    )
    expect(
      track.measures[5]!.numberedVoice.events.some(
        (e) => e.tick === track.measures[5]!.beats[1]!.tick
      )
    ).toBe(false)
    expect(track.measures[6]!.numberedVoice.events).toEqual([])
    expect(events.flatMap((e) => e.items.map((i) => i.token))).toEqual(
      expect.arrayContaining(['0', '-', "#4'", 'b7.', "1''", '6..'])
    )
  })

  it('简谱有空拍时，加载器拒绝指向已删除事件的歌词', () => {
    const fixture = createNumberedWithLyrics()
    const measure = fixture.score.tracks[0]!.measures[1]!
    const event = measure.numberedVoice.events.find(
      (item) => item.tick === 2400
    )!
    measure.numberedVoice.events = measure.numberedVoice.events.filter(
      (item) => item !== event
    )
    expect(loadDocument(JSON.stringify(fixture)).ok).toBe(false)
    measure.lyrics = measure.lyrics.filter(
      (lyric) => lyric.eventId !== event.id
    )
    const loaded = loadDocument(JSON.stringify(fixture))
    if (!loaded.ok) throw new Error(loaded.errors.join('；'))
    expect(
      loaded.document.score.tracks[0]!.measures.flatMap(
        (item) => item.numberedVoice.events
      )
    ).toHaveLength(28)
  })

  it.each(['compact', 'comfortable'] as const)(
    '%s 布局保留八度点、可命中的音符及图片图元，左线停在首行歌词上缘',
    (density) => {
      const layout = buildLayout(createNumberedWithLyrics(), {
        systemWidth: A4_CONTENT_WIDTH,
        density
      })
      const scene = buildScoreScene(layout)
      let notationCount = 0
      let dotCount = 0
      for (const system of layout.systems) {
        const items = scene.systems.find((s) => s.index === system.index)!.items
        const lyrics = system.measures.flatMap((m) => m.lyrics ?? [])
        const tabBottom = Math.max(
          ...system.measures.map(getMeasureContentBottom),
          ...system.techniques.map(
            (t) => t.visualBounds.y + t.visualBounds.height
          )
        )
        if (lyrics.length) {
          const firstVerse = Math.min(...lyrics.map((l) => l.verse))
          expect(system.leftEdge![0]!.y2).toBeCloseTo(
            Math.min(
              ...lyrics
                .filter((l) => l.verse === firstVerse)
                .map((l) => l.bounds.y)
            )
          )
        }
        for (const measure of system.measures) {
          for (const notation of measure.numberedNotation ?? []) {
            notationCount++
            dotCount += notation.dots.length
            const bounds = notation.bounds
            expect(
              hitTestNumbered(layout, {
                x: bounds.x + bounds.width / 2,
                y: bounds.y + bounds.height / 2
              })
            ).toMatchObject({
              kind: 'numberedEvent',
              eventId: notation.eventId
            })
            expect(bounds.y).toBeGreaterThan(tabBottom)
            if (lyrics.length)
              expect(bounds.y + bounds.height).toBeLessThan(
                Math.min(...lyrics.map((l) => l.bounds.y))
              )
            expect(bounds.y + bounds.height).toBeLessThanOrEqual(
              system.y + system.height
            )
            for (const glyph of notation.labels)
              expect(
                items.some(
                  (p) =>
                    p.kind === 'text' &&
                    p.text === glyph.text &&
                    p.x === glyph.x &&
                    p.y === glyph.y
                )
              ).toBe(true)
            for (const dot of notation.dots)
              expect(items).toContainEqual({
                ...dot,
                kind: 'circle',
                fill: '#1d2025'
              })
          }
        }
      }
      expect(notationCount).toBe(29)
      expect(dotCount).toBe(12)
      // 无简谱与歌词的小节单独成行时不创建简谱占位，竖线仅到横梁。
      const isolated = structuredClone(EXAMPLE_MVP_7_2_DOCUMENT)
      isolated.score.tracks[0]!.measures = [
        isolated.score.tracks[0]!.measures[6]!
      ]
      const emptySystem = buildLayout(isolated, { density, systemWidth: 420 })
        .systems[0]!
      const emptyMeasure = emptySystem.measures[0]!
      expect(emptyMeasure.numberedNotation).toEqual([])
      expect(emptySystem.leftEdge![0]!.y2).toBeCloseTo(
        Math.max(...emptyMeasure.beamSegments.map((b) => b.y))
      )
    }
  )

  it('和弦名称与指法图匹配且快照独立，显示开关只改变布局', () => {
    const chords = EXAMPLE_MVP_7_2_DOCUMENT.score.tracks[0]!.measures.flatMap(
      (m) => m.chordSymbols
    )
    expect(chords).toHaveLength(8)
    expect(chords.map((symbol) => symbol.chord.name)).toEqual([
      'C',
      'G',
      'C',
      'G',
      'C',
      'G',
      'C',
      'G'
    ])
    for (const symbol of chords) {
      expect(symbol.display).toBe('nameAndDiagram')
      expect(symbol.chord).toEqual(copyChordPreset(symbol.chord.name))
    }
    expect(chords[0]!.chord.diagram).not.toBe(chords[2]!.chord.diagram)
    const visible = buildLayout(EXAMPLE_MVP_7_2_DOCUMENT, {
      showChordDiagrams: true
    })
    const hidden = buildLayout(EXAMPLE_MVP_7_2_DOCUMENT, {
      showChordDiagrams: false
    })
    expect(
      visible.systems
        .flatMap((s) => s.measures.flatMap((m) => m.chordSymbols ?? []))
        .every((c) => c.diagram)
    ).toBe(true)
    expect(
      hidden.systems
        .flatMap((s) => s.measures.flatMap((m) => m.chordSymbols ?? []))
        .every((c) => !c.diagram)
    ).toBe(true)
    expect(chords.every((c) => c.chord.diagram)).toBe(true)
  })

  it('段落说明不参与绘制和度量，空简谱焦点在正文下方且不改变正式布局', () => {
    const document = structuredClone(EXAMPLE_MVP_7_2_DOCUMENT)
    const before = buildLayout(document)
    const requests = collectMusicTextMeasureRequests(document)
    for (const measure of document.score.tracks[0]!.measures) {
      expect(requests.some((r) => r.text.includes(measure.sectionLabel!))).toBe(
        false
      )
      delete measure.sectionLabel
    }
    expect(buildLayout(document)).toEqual(before)
    document.score.tracks[0]!.measures = [
      document.score.tracks[0]!.measures[6]!
    ]
    const layout = buildLayout(document)
    const m = layout.systems[0]!.measures[0]!
    const focus = layoutParagraphFocus(layout, {
      trackId: document.score.tracks[0]!.id,
      measureId: m.id,
      beatId: m.beats[0]!.id,
      kind: 'numbered'
    })
    expect(focus!.y).toBeGreaterThan(getMeasureContentBottom(m))
    expect(buildLayout(document)).toEqual(layout)
  })

  it('跨小节连续录入需确认覆盖，跳拍保留原内容，TAB 不变且历史只有一条', () => {
    const fixture = createNumberedWithLyrics()
    const second = fixture.score.tracks[0]!.measures[1]!
    const following = second.numberedVoice.events.find(
      (event) => event.tick === 2400
    )!
    // 第三拍后半已有音和词，完整一拍的延音不能覆盖它；再留出半拍，复用同一串输入验证确认成功。
    const original = createEditorSession(fixture)
    const parsed = parseNumberedSequence("6 _ 1+3+5 0 1' -")
    if (!parsed.ok) throw Error(parsed.message)
    const origin = fixture.score.tracks[0]!.measures[0]!
    expect(
      original
        .getState()
        .execute({
          type: 'numbered.sequence.set',
          trackId: fixture.score.tracks[0]!.id,
          measureId: origin.id,
          eventId: origin.numberedVoice.events[3]!.id,
          items: parsed.items,
          allowOverwrite: true
        })
    ).toMatchObject({
      ok: false,
      message: expect.stringMatching(/歌词|后续简谱事件/)
    })
    expect(original.getState().historyDepth.past).toBe(0)
    second.numberedVoice.events = second.numberedVoice.events.filter(
      (event) => event.id !== following.id
    )
    second.lyrics = second.lyrics.filter(
      (lyric) => lyric.eventId !== following.id
    )
    const session = createEditorSession(fixture)
    const before = session.getState().document!
    const track = before.score.tracks[0]!
    const start = {
      trackId: track.id,
      measureId: track.measures[0]!.id,
      eventId: track.measures[0]!.numberedVoice.events[3]!.id
    }

    expect(
      session.getState().execute({
        type: 'numbered.sequence.set',
        ...start,
        items: parsed.items,
        allowOverwrite: false
      })
    ).toMatchObject({
      ok: false,
      message: expect.stringContaining('确认允许覆盖')
    })
    expect(session.getState().document).toBe(before)
    expect(
      session.getState().execute({
        type: 'numbered.sequence.set',
        ...start,
        items: parsed.items,
        allowOverwrite: true
      })?.ok
    ).toBe(true)
    const after = session.getState().document!
    expect(
      after.score.tracks[0]!.measures[1]!.numberedVoice.events.find(
        (event) => event.tick === 1920
      )
    ).toMatchObject({
      kind: 'continuation',
      rhythm: { base: 'quarter', dots: 0 }
    })
    expect(
      after.score.tracks[0]!.measures[1]!.numberedVoice.events[0]!.items.map(
        (i) => i.token
      )
    ).toEqual(['5'])
    expect(
      after.score.tracks[0]!.measures[1]!.numberedVoice.events[1]!.items.map(
        (i) => i.token
      )
    ).toEqual(['1', '3', '5'])
    // 比较完整拍点去掉简谱后的内容，捕获错误修改 TAB 音符、时值或休止的情况。
    const tabContent = (document: typeof before) =>
      document.score.tracks[0]!.measures.flatMap((m) => m.beats)
    expect(tabContent(after)).toEqual(tabContent(before))
    expect(session.getState().historyDepth.past).toBe(1)
    session.getState().undo()
    expect(session.getState().document).toEqual(before)
    session.getState().redo()
    expect(session.getState().document).toEqual(after)
  })

  it('空白时间补录及删除保持 TAB，并可撤销', () => {
    const session = createEditorSession(EXAMPLE_MVP_7_2_DOCUMENT),
      track = session.getState().document!.score.tracks[0]!
    const m = track.measures[6]!
    const tab = structuredClone(m.beats)
    const r = session.getState().execute({
      type: 'numbered.range.replace',
      trackId: track.id,
      measureId: m.id,
      startTick: 0,
      endTick: 480,
      items: [{ kind: 'set', tokens: ['2'] }],
      rhythms: [{ base: 'eighth', dots: 0 }],
      allowOverwrite: false
    })
    expect(r?.ok).toBe(true)
    const event =
      session.getState().document!.score.tracks[0]!.measures[6]!.numberedVoice
        .events[0]!
    expect(
      session.getState().execute({
        type: 'numbered.event.remove',
        trackId: track.id,
        measureId: m.id,
        eventId: event.id
      })?.ok
    ).toBe(true)
    expect(
      session.getState().document!.score.tracks[0]!.measures[6]!.numberedVoice
        .events
    ).toEqual([])
    session.getState().undo()
    expect(
      session
        .getState()
        .document!.score.tracks[0]!.measures[6]!.numberedVoice.events[0]!.items.map(
          (i) => i.token
        )
    ).toEqual(['2'])
    expect(
      session.getState().document!.score.tracks[0]!.measures[6]!.beats
    ).toEqual(tab)
  })
})
