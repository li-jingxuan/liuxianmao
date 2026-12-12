import { describe, expect, it } from 'vitest'
import {
  applyScoreCommand,
  LXMScoreCommandEnum as C
} from '../../src/core/commands/commands'
import {
  STANDARD_GUITAR_TUNING,
  TICKS_PER_QUARTER as Q
} from '../../src/core/constants'
import { LXMDocumentSchema } from '../../src/core/document/schema'
import { validateDocumentSemantics } from '../../src/core/document/semantic-validation'
import { loadDocument } from '../../src/core/document/loader'
import { calculateRhythmTicks } from '../../src/core/rhythm/rhythm'
import {
  getBeatStrumRhythmPatternTemplates,
  getMeasureRhythmPatternTemplates,
  getRhythmPatternTemplates,
  getStrumRhythmPatternTemplates,
  inferBeatStrumRhythmPatternTemplate,
  inferRhythmPatternTemplate,
  planRhythmPattern,
  RHYTHM_PATTERN_TEMPLATES,
  type RhythmPatternTarget
} from '../../src/core/rhythm/rhythm-pattern'
import type {
  ILXMBeat,
  ILXMDocument,
  ILXMNumberedEvent,
  ILXMRhythm
} from '../../src/core/types'
import { buildLayout } from '../../src/layout'

const rhythm = (
  base: ILXMRhythm['base'] = 'quarter',
  dots = 0
): ILXMRhythm => ({ base, dots })
const event = (
  id: string,
  tick: number,
  r = rhythm(),
  kind: ILXMNumberedEvent['kind'] = 'notes',
  tokens = ['1']
): ILXMNumberedEvent =>
  kind === 'gap'
    ? { id, tick, kind, rhythm: r, items: [] }
    : {
        id,
        tick,
        kind,
        rhythm: r,
        items: (kind === 'rest'
          ? ['0']
          : kind === 'continuation'
            ? ['-']
            : tokens
        ).map((token, i) => ({ id: `${id}-i${i}`, token }))
      }
const beat = (
  id: string,
  tick: number,
  r = rhythm(),
  frets: (number | '-')[] = []
): ILXMBeat => ({
  id,
  tick,
  kind: 'notes',
  rhythm: r,
  notes: frets.map((fret, i) => ({ id: `${id}-n${i}`, string: i + 1, fret }))
})
const fixture = () => {
  const document: ILXMDocument = {
    schema: 'lxm-tab-score',
    schemaVersion: 8,
    documentRevision: 1,
    score: {
      id: 'score',
      title: '节奏型',
      arranger: '',
      keySignature: 'C',
      meta: {},
      tracks: [
        {
          id: 'track',
          name: '吉他',
          instrument: 'guitar',
          tuning: { strings: STANDARD_GUITAR_TUNING.map((s) => ({ ...s })) },
          capo: 0,
          startBarline: 'none',
          techniques: [],
          numberedMarks: [],
          measures: [
            {
              id: 'measure',
              timeSignature: { numerator: 4, denominator: 4 },
              barline: 'single',
              lyrics: [],
              chordSymbols: [],
              tuplets: [],
              numberedVoice: {
                events: [
                  event('e0', 0),
                  event('e1', Q),
                  event('e2', Q * 2),
                  event('e3', Q * 3)
                ],
                tuplets: []
              },
              beats: [
                beat('b0', 0, rhythm(), [3]),
                beat('b1', Q, rhythm(), [3]),
                beat('b2', Q * 2),
                beat('b3', Q * 3)
              ]
            }
          ]
        }
      ]
    }
  }
  const track = document.score.tracks[0]!
  const measure = track.measures[0]!
  const target: RhythmPatternTarget = {
    layer: 'numbered',
    trackId: track.id,
    measureId: measure.id,
    startTick: 0,
    endTick: 0,
    focusTick: 0
  }
  return { document, track, measure, target }
}
const plan = (
  d: ILXMDocument,
  target: RhythmPatternTarget,
  templateId = 'eight-sixteen'
) => {
  const result = planRhythmPattern(d, target, templateId)
  if (!result.ok) throw new Error(`${result.code}: ${result.message}`)
  return result
}
const commit = (
  d: ILXMDocument,
  target: RhythmPatternTarget,
  templateId = 'eight-sixteen',
  allowRemoveMarks = false
) => {
  const p = plan(d, target, templateId)
  const result = applyScoreCommand(d, {
    type: C.ApplyRhythmPattern,
    target,
    templateId,
    expectedConfirmationKey: p.confirmationKey,
    allowRemoveMarks
  })
  if (!result.ok) throw new Error(`${result.code}: ${result.message}`)
  expect(LXMDocumentSchema.safeParse(result.document).success).toBe(true)
  expect(validateDocumentSemantics(result.document)).toEqual({ ok: true })
  return result
}

describe('BUG044 当前演奏拍节奏型识别', () => {
  it.each(['numbered', 'tab'] as const)(
    '%s支持全部模板、真实小节拍号、非首拍和窗口内任意短音焦点',
    (layer) => {
      for (const signature of [
        { numerator: 4, denominator: 4 },
        { numerator: 3, denominator: 4 },
        { numerator: 6, denominator: 8 }
      ]) {
        for (const template of getRhythmPatternTemplates(signature)) {
          const { document, target, measure } = fixture()
          measure.timeSignature = signature
          let tick = template.beatTicks
          const events = template.rhythms.map((r, i) => {
            const result =
              layer === 'numbered'
                ? event(`match-${i}`, tick, { ...r }, i % 2 ? 'gap' : 'rest')
                : beat(`match-${i}`, tick, { ...r }, i % 2 ? [] : [3, 5])
            tick += template.ticks[i]!
            return result
          })
          if (layer === 'numbered')
            measure.numberedVoice.events = events as ILXMNumberedEvent[]
          else measure.beats = events as ILXMBeat[]
          const snapshot = structuredClone(document)
          for (const selected of events) {
            const point = {
              ...target,
              layer,
              startTick: selected.tick,
              endTick: selected.tick,
              focusTick: selected.tick
            }
            expect(inferRhythmPatternTemplate(document, point)?.id).toBe(
              template.id
            )
            // 连续范围仍按焦点所在拍识别，不由范围首拍或另一谱层决定。
            expect(
              inferRhythmPatternTemplate(document, {
                ...point,
                startTick: 0,
                endTick: tick
              })?.id
            ).toBe(template.id)
          }
          expect(document).toEqual(snapshot)
        }
      }
    }
  )

  it.each(['numbered', 'tab'] as const)(
    '%s空白、缺口、错位、重叠和跨拍长音均不选第一个模板',
    (layer) => {
      const cases: [number, ILXMRhythm][][] = [
        [],
        [[0, rhythm('eighth')]],
        [
          [Q / 4, rhythm('eighth')],
          [(Q * 3) / 4, rhythm('eighth')]
        ],
        [
          [0, rhythm('eighth')],
          [Q / 4, rhythm('eighth')]
        ],
        [[0, rhythm('half')]],
        [
          [0, rhythm('eighth')],
          [Q / 2, rhythm('sixteenth')]
        ]
      ]
      for (const positions of cases) {
        const { document, target, measure } = fixture()
        if (layer === 'numbered')
          measure.numberedVoice.events = positions.map(([tick, r], i) =>
            event(`bad-${i}`, tick, r)
          )
        else
          measure.beats = positions.map(([tick, r], i) =>
            beat(`bad-${i}`, tick, r, [3])
          )
        expect(
          inferRhythmPatternTemplate(document, { ...target, layer })
        ).toBeNull()
      }
      const { document, target, measure } = fixture()
      if (layer === 'numbered')
        measure.numberedVoice.events = [
          event('entering', Q / 2, rhythm('quarter')),
          event('end', Q * 1.5, rhythm('eighth'))
        ]
      else
        measure.beats = [
          beat('entering', Q / 2, rhythm('quarter')),
          beat('end', Q * 1.5, rhythm('eighth'))
        ]
      expect(
        inferRhythmPatternTemplate(document, {
          ...target,
          layer,
          startTick: Q,
          endTick: Q,
          focusTick: Q
        })
      ).toBeNull()
    }
  )

  it.each(['numbered', 'tab'] as const)(
    '%s连音使用实际时值，三个八分三连音不误认6/8自然三个八分',
    (layer) => {
      const { document, target, measure } = fixture()
      measure.timeSignature = { numerator: 6, denominator: 8 }
      const ids = ['triplet-a', 'triplet-b', 'triplet-c']
      const group = { id: 'triplet', ratio: { actual: 3, normal: 2 } as const }
      if (layer === 'numbered') {
        measure.numberedVoice.events = ids.map((id, i) =>
          event(id, (i * Q) / 3, rhythm('eighth'))
        )
        measure.numberedVoice.tuplets = [{ ...group, eventIds: ids }]
      } else {
        measure.beats = ids.map((id, i) =>
          beat(id, (i * Q) / 3, rhythm('eighth'), [3])
        )
        measure.tuplets = [{ ...group, beatIds: ids }]
      }
      expect(
        inferRhythmPatternTemplate(document, { ...target, layer })
      ).toBeNull()
    }
  )

  it('无效目标和不支持拍号均不推断', () => {
    const { document, target, measure } = fixture()
    for (const changed of [
      { trackId: 'missing' },
      { measureId: 'missing' },
      { focusTick: -1 },
      { focusTick: Q * 4 },
      { startTick: -1 },
      { endTick: Q * 5 },
      { focusTick: 0.5 }
    ]) {
      expect(
        inferRhythmPatternTemplate(document, { ...target, ...changed })
      ).toBeNull()
    }
    measure.timeSignature = { numerator: 2, denominator: 4 }
    expect(inferRhythmPatternTemplate(document, target)).toBeNull()
  })
})

describe('短小节节奏型边界', () => {
  it('拍内模板可用于容得下的完整拍，不能把半拍窗口归齐到小节外', () => {
    const { document, target, measure } = fixture()
    measure.actualDurationTicks = Q * 1.75
    measure.numberedVoice.events = measure.numberedVoice.events.slice(0, 2)
    measure.beats = measure.beats.slice(0, 2)

    const valid = planRhythmPattern(document, target, 'eighths')
    expect(valid.ok).toBe(true)
    if (valid.ok) {
      expect(valid.scope.endTick).toBe(Q)
      const ends = valid.after.map((item) => {
        const duration = calculateRhythmTicks(item.rhythm)
        return duration.ok ? item.tick + duration.ticks : Infinity
      })
      expect(Math.max(...ends)).toBeLessThanOrEqual(Q * 2)
    }

    expect(
      planRhythmPattern(
        document,
        {
          ...target,
          startTick: Q + Q / 2,
          endTick: Q + Q / 2,
          focusTick: Q + Q / 2
        },
        'eighths'
      )
    ).toMatchObject({ ok: false })
  })

  it('整小节模板和一拍扫弦模板拒绝短小节，不生成越界计划', () => {
    const { document, target, measure } = fixture()
    measure.actualDurationTicks = Q * 1.75
    measure.numberedVoice.events = measure.numberedVoice.events.slice(0, 2)
    measure.beats = measure.beats.slice(0, 2)

    expect(
      planRhythmPattern(document, target, 'measure-44-eighths')
    ).toMatchObject({ ok: false, code: 'RHYTHM_PATTERN_TEMPLATE_MISMATCH' })
    expect(
      planRhythmPattern(
        document,
        { ...target, layer: 'tab', focusTick: Q + Q / 2 },
        'beat-strum-d'
      )
    ).toMatchObject({ ok: false })
    expect(
      planRhythmPattern(
        document,
        { ...target, layer: 'tab' },
        'strum-down-up-down-up'
      )
    ).toMatchObject({ ok: false, code: 'RHYTHM_PATTERN_TEMPLATE_MISMATCH' })
  })
})

describe('REQ045 整小节模板', () => {
  it.each([
    [4, 4, 14, 4],
    [3, 4, 10, 3],
    [6, 8, 10, 2]
  ])(
    '%s/%s 的 %s 条模板覆盖 %s 个演奏拍，焦点时值取自所在拍',
    (numerator, denominator, count, beatCount) => {
      const signature = { numerator, denominator }
      const templates = getMeasureRhythmPatternTemplates(signature)
      expect(templates).toHaveLength(count)
      for (const template of templates) {
        const { document, target, measure } = fixture()
        const beatTicks = denominator === 8 ? Q * 1.5 : Q
        const focusTick = beatTicks + Q / 4
        measure.timeSignature = signature
        measure.beats = Array.from({ length: beatCount }, (_, i) =>
          beat(
            `tab-${i}`,
            i * beatTicks,
            rhythm('quarter', denominator === 8 ? 1 : 0)
          )
        )
        measure.numberedVoice.events = []
        const point = {
          ...target,
          startTick: focusTick,
          endTick: focusTick,
          focusTick
        }
        const p = plan(document, point, template.id)
        expect(p.scope).toMatchObject({
          startTick: 0,
          endTick: beatCount * beatTicks,
          beatCount
        })
        expect(
          p.perBeat.map(({ after }) => after.map(({ rhythm }) => rhythm))
        ).toEqual(template.beats.map(({ rhythms }) => rhythms))
        expect(p.focus).toMatchObject({
          tick: beatTicks,
          endTick: beatTicks + template.beats[1]!.ticks[0]!
        })
        commit(document, point, template.id)
      }
    }
  )

  it('4/4 从四八交替开始收起，四分模板在 4/4 和 3/4 末尾', () => {
    const four = getMeasureRhythmPatternTemplates({
      numerator: 4,
      denominator: 4
    })
    expect(four.filter(({ collapsed }) => !collapsed).at(-1)?.id).toBe(
      'measure-44-eighth-sixteenth'
    )
    expect(four.find(({ collapsed }) => collapsed)?.id).toBe(
      'measure-44-quarter-eighth'
    )
    expect(four.at(-1)?.id).toBe('measure-44-quarters')
    expect(
      getMeasureRhythmPatternTemplates({ numerator: 3, denominator: 4 }).at(-1)
        ?.id
    ).toBe('measure-34-quarters')
  })
})

describe('REQ077 扫弦节奏模板', () => {
  const patterns = [
    '上·上·下···',
    '上·下·上·下·',
    '下···下上··',
    '下···下·下上',
    '下·下·上···',
    '下·上·下···',
    '下·上·下·上·',
    '下···上···'
  ]
  const names = [
    '上上下',
    '上下上下',
    '下-下上',
    '下-下下上',
    '下下上',
    '下上下',
    '下上下上',
    '下上'
  ]
  const targetId = 'strum-down-hold-down-up'
  const strumFixture = () => {
    const { document, target, track, measure } = fixture()
    measure.beats[0] = beat('b0', 0, rhythm(), [3, 5])
    return {
      document,
      target: { ...target, layer: 'tab' as const },
      track,
      measure
    }
  }

  it('八种模板的起音、上下扫和持续时值与原型一致，每次只写入一个 revision', () => {
    const { document, target, measure } = strumFixture()
    const templates = getStrumRhythmPatternTemplates(measure.timeSignature)
    expect(templates.map(({ name }) => name)).toEqual(names)
    expect(
      getStrumRhythmPatternTemplates({ numerator: 3, denominator: 4 })
    ).toEqual([])
    for (const [index, template] of templates.entries()) {
      expect(
        template.strokes
          .map((stroke) =>
            stroke === 'up' ? '上' : stroke === 'down' ? '下' : '·'
          )
          .join('')
      ).toBe(patterns[index])
      const point = { ...target, startTick: Q, endTick: Q, focusTick: Q }
      const p = plan(document, point, template.id)
      expect(p.scopes).toEqual([
        {
          measureId: measure.id,
          startTick: 0,
          endTick: 4 * Q,
          beatTicks: Q,
          beatCount: 4,
          firstBeat: 1,
          lastBeat: 4
        }
      ])
      const attacks = [...patterns[index]!].flatMap((stroke, slot) =>
        stroke === '·'
          ? []
          : [{ tick: (slot * Q) / 2, stroke: stroke === '上' ? 'up' : 'down' }]
      )
      const beats = p.track.measures[0]!.beats
      expect(beats.map(({ tick }) => tick)).toEqual(
        attacks.map(({ tick }) => tick)
      )
      for (const [attackIndex, attack] of attacks.entries()) {
        const output = beats[attackIndex]!
        expect(output.notes.map(({ string, fret }) => [string, fret])).toEqual([
          [1, 3],
          [2, 5]
        ])
        expect(calculateRhythmTicks(output.rhythm)).toEqual({
          ok: true,
          ticks: (attacks[attackIndex + 1]?.tick ?? 4 * Q) - attack.tick
        })
        expect(p.track.techniques[attackIndex]).toMatchObject({
          type: 'strum',
          beatId: output.id,
          minString: 1,
          maxString: 2,
          stroke: attack.stroke,
          showFrets: true
        })
      }
      const command = {
        type: C.ApplyRhythmPattern as const,
        target: point,
        templateId: template.id,
        expectedConfirmationKey: p.confirmationKey
      }
      expect(p.requiresConfirmation).toBe(true)
      expect(applyScoreCommand(document, command)).toMatchObject({
        ok: false,
        code: 'RHYTHM_PATTERN_OVERWRITE_CONFIRMATION_REQUIRED'
      })
      const result = applyScoreCommand(document, {
        ...command,
        allowOverwrite: true
      })
      expect(result).toMatchObject({
        ok: true,
        changed: true,
        document: { documentRevision: document.documentRevision + 1 }
      })
      if (!result.ok) throw new Error(result.message)
      expect(result.document.score.tracks[0]).toEqual(p.track)
      expect(LXMDocumentSchema.parse(result.document)).toEqual(result.document)
      expect(validateDocumentSemantics(result.document)).toEqual({ ok: true })
      const repeated = plan(result.document, point, template.id)
      expect(repeated).toMatchObject({
        changed: false,
        requiresConfirmation: false,
        removedMarks: []
      })
      expect(
        applyScoreCommand(result.document, {
          ...command,
          expectedConfirmationKey: repeated.confirmationKey
        })
      ).toMatchObject({ ok: true, changed: false })
    }
  })

  it('跨小节各取首拍并保留和弦、简谱与歌词，预览列出经过音和失效技巧', () => {
    const { document, target, track, measure } = strumFixture()
    measure.chordSymbols = [
      {
        id: 'chord-g',
        beatId: 'b0',
        display: 'name',
        chord: { name: 'G', diagram: null }
      }
    ]
    measure.lyrics = [{ id: 'lyric', eventId: 'e0', verse: 1, text: '词' }]
    const second = {
      ...measure,
      id: 'second',
      chordSymbols: [
        {
          id: 'chord-c',
          beatId: 'c0',
          display: 'name' as const,
          chord: { name: 'C', diagram: null }
        }
      ],
      lyrics: [],
      numberedVoice: { events: [], tuplets: [] },
      beats: [
        beat('c0', 0, rhythm(), [0, 1]),
        beat('pass', Q, rhythm(), [3]),
        beat('c2', 2 * Q),
        beat('c3', 3 * Q)
      ]
    }
    track.measures.push(second)
    track.techniques.push({
      id: 'pass-vibrato',
      type: 'vibrato',
      fromNoteId: 'pass-n0'
    })
    const original = structuredClone(document)
    const range = {
      ...target,
      startTick: 3 * Q,
      endMeasureId: second.id,
      endTick: Q,
      focusMeasureId: second.id,
      focusTick: Q / 2
    }
    const p = plan(document, range, targetId)
    expect(
      p.scopes.map(({ measureId, startTick, endTick }) => [
        measureId,
        startTick,
        endTick
      ])
    ).toEqual([
      [measure.id, 0, 4 * Q],
      [second.id, 0, 4 * Q]
    ])
    expect(p.focus).toMatchObject({
      measureId: second.id,
      tick: 0,
      endTick: 2 * Q,
      beatId: 'c0'
    })
    expect(
      p.track.measures[1]!.beats.map(({ notes }) =>
        notes.map(({ fret }) => fret)
      )
    ).toEqual([
      [0, 1],
      [0, 1],
      [0, 1]
    ])
    expect(p.track.measures[0]!.numberedVoice).toBe(measure.numberedVoice)
    expect(p.track.measures[0]!.lyrics).toBe(measure.lyrics)
    expect(p.track.measures[0]!.chordSymbols).toBe(measure.chordSymbols)
    expect(p.track.measures[1]!.chordSymbols).toBe(second.chordSymbols)
    expect(p.perBeat[5]).toMatchObject({
      discardedCount: 1,
      before: [{ id: 'pass' }],
      after: []
    })
    expect(p.removedMarks).toMatchObject([
      { id: 'pass-vibrato', type: 'vibrato', crossesScope: false }
    ])
    const command = {
      type: C.ApplyRhythmPattern as const,
      target: range,
      templateId: targetId,
      expectedConfirmationKey: p.confirmationKey
    }
    const impact = applyScoreCommand(document, command)
    expect(impact).toMatchObject({
      ok: false,
      code: 'RHYTHM_PATTERN_OVERWRITE_CONFIRMATION_REQUIRED',
      removedMarkIds: ['pass-vibrato']
    })
    expect(!impact.ok && impact.message).toContain('第 1–2 小节')
    expect(!impact.ok && impact.message).toContain('揉弦')
    expect(
      applyScoreCommand(document, { ...command, allowOverwrite: true })
    ).toMatchObject({ ok: false, code: 'RHYTHM_PATTERN_CONFIRMATION_REQUIRED' })
    const applied = applyScoreCommand(document, {
      ...command,
      allowOverwrite: true,
      allowRemoveMarks: true
    })
    if (!applied.ok) throw new Error(applied.message)
    expect(applied.document).toMatchObject({
      documentRevision: 2,
      score: { tracks: [p.track] }
    })
    const updated = {
      ...document,
      documentRevision: document.documentRevision + 1
    }
    expect(
      applyScoreCommand(updated, {
        ...command,
        allowOverwrite: true,
        allowRemoveMarks: true
      })
    ).toMatchObject({ ok: false, code: 'STALE_RHYTHM_PATTERN_PLAN' })
    expect(document).toEqual(original)
  })

  it('阻止简谱、拍号不适用、无首拍多弦音组和小节内换和弦', () => {
    const { document, target, track, measure } = strumFixture()
    expect(
      planRhythmPattern(document, { ...target, layer: 'numbered' }, targetId)
    ).toMatchObject({ ok: false, code: 'INVALID_RHYTHM_PATTERN_TARGET' })
    const second = {
      ...measure,
      id: 'second',
      timeSignature: { numerator: 3, denominator: 4 }
    }
    track.measures.push(second)
    const mixed = planRhythmPattern(
      document,
      { ...target, endMeasureId: second.id, endTick: Q },
      targetId
    )
    expect(mixed).toMatchObject({
      ok: false,
      code: 'UNSUPPORTED_TIME_SIGNATURE',
      message: expect.stringContaining('第 2 小节')
    })
    for (const notes of [[], [3], [3, '-']] as const) {
      measure.beats[0] = beat('b0', 0, rhythm(), [...notes])
      expect(planRhythmPattern(document, target, targetId)).toMatchObject({
        ok: false,
        code: 'STRUM_PATTERN_MISSING_VOICING'
      })
    }
    measure.beats[0] = beat('b0', 0, rhythm(), [3, 5])
    measure.chordSymbols.push({
      id: 'late-chord',
      beatId: 'b1',
      display: 'name',
      chord: { name: 'C', diagram: null }
    })
    expect(planRhythmPattern(document, target, targetId)).toMatchObject({
      ok: false,
      code: 'STRUM_PATTERN_CHORD_CHANGE'
    })
  })

  it('移除小节内会吞掉扫弦起音的连线，阻止跨区连线和 TAB 延音', () => {
    const { document, target, track, measure } = strumFixture()
    measure.beats[1] = beat('b1', Q, rhythm(), [3, 5])
    track.techniques.push({
      id: 'inside',
      type: 'tie',
      fromNoteId: 'b0-n0',
      toNoteId: 'b1-n0'
    })
    expect(
      plan(document, target, 'strum-down-up-down-up').removedMarks
    ).toMatchObject([{ id: 'inside', type: 'tie' }])
    const second = {
      ...measure,
      id: 'second',
      numberedVoice: { events: [], tuplets: [] },
      beats: [
        beat('c0', 0, rhythm(), [3, 5]),
        beat('c1', Q),
        beat('c2', 2 * Q),
        beat('c3', 3 * Q)
      ]
    }
    track.measures.push(second)
    measure.beats[3] = beat('b3', 3 * Q, rhythm(), [3])
    track.techniques.push({
      id: 'across',
      type: 'tie',
      fromNoteId: 'b3-n0',
      toNoteId: 'c0-n0'
    })
    expect(planRhythmPattern(document, target, targetId)).toMatchObject({
      ok: false,
      code: 'RHYTHM_PATTERN_CROSSING_CONTENT',
      message: expect.stringContaining('延音线')
    })
    track.techniques.pop()
    second.beats[0] = beat('c0', 0, rhythm(), ['-'])
    expect(planRhythmPattern(document, target, targetId)).toMatchObject({
      ok: false,
      code: 'RHYTHM_PATTERN_CROSSING_CONTENT',
      message: expect.stringContaining('第 2 小节')
    })
  })
})

describe('逐拍扫弦模板', () => {
  const approved = [
    ['d', '下', '四分音符', '下···'],
    ['ddu', '下下上', '前八后十六', '下·下上'],
    ['dudu', '下上下上', '四个十六分', '下上下上'],
    ['dud', '下上下', '前十六后八', '下上下·'],
    ['du', '下上', '两个八分', '下·上·'],
    ['dud-sync', '下上下', '小切分', '下上·下'],
    ['uud', '上上下', '前八后十六', '上·上下'],
    ['udud', '上下上下', '四个十六分', '上下上下'],
    ['ud', '上下', '两个八分', '上·下·'],
    ['uud-short', '上上下', '前十六后八', '上上下·'],
    ['du-dotted', '下上', '附点八分＋十六', '下··上'],
    ['ud-dotted', '上下', '十六＋附点八分', '上下··']
  ] as const
  const beatFixture = () => {
    const { document, target, track, measure } = fixture()
    measure.beats[0] = beat('b0', 0, rhythm(), [0])
    measure.beats[1] = beat('chord', Q, rhythm(), [0, 2, 2])
    measure.beats[2] = beat('b2', 2 * Q, rhythm(), [5])
    measure.chordSymbols = [
      {
        id: 'chord-am',
        beatId: 'chord',
        display: 'name',
        chord: { name: 'Am', diagram: null }
      }
    ]
    measure.lyrics = [{ id: 'lyric', eventId: 'e1', verse: 1, text: '词' }]
    track.techniques = [{ id: 'outside', type: 'vibrato', fromNoteId: 'b2-n0' }]
    return {
      document,
      track,
      measure,
      target: {
        ...target,
        layer: 'tab' as const,
        startTick: Q,
        endTick: Q,
        focusTick: Q
      }
    }
  }

  it.each([3, 4])(
    '%s/4 的十二个模板遵循参考图顺序、拍内方向与时值',
    (numerator) => {
      const { document, measure, target } = beatFixture()
      measure.timeSignature = { numerator, denominator: 4 }
      measure.beats = measure.beats.slice(0, numerator)
      measure.numberedVoice.events = measure.numberedVoice.events.slice(
        0,
        numerator
      )
      const templates = getBeatStrumRhythmPatternTemplates(
        measure.timeSignature
      )
      expect(
        templates.map(({ id, name, form, strokes }) => [
          id,
          name,
          form,
          strokes
            .map((stroke) =>
              stroke === 'up' ? '上' : stroke === 'down' ? '下' : '·'
            )
            .join('')
        ])
      ).toEqual(
        approved.map(([id, name, form, slots]) => [
          `beat-strum-${id}`,
          name,
          form,
          slots
        ])
      )
      for (const [index, template] of templates.entries()) {
        const p = plan(document, target, template.id)
        expect(p).toMatchObject({
          requiresConfirmation: false,
          removedMarks: [],
          scope: {
            startTick: Q,
            endTick: 2 * Q,
            beatCount: 1,
            firstBeat: 2,
            lastBeat: 2
          }
        })
        const attacks = [...approved[index]![3]].flatMap((stroke, slot) =>
          stroke === '·'
            ? []
            : [
                {
                  tick: Q + (slot * Q) / 4,
                  stroke: stroke === '上' ? 'up' : 'down'
                }
              ]
        )
        expect(p.after.map(({ tick }) => tick)).toEqual(
          attacks.map(({ tick }) => tick)
        )
        expect(p.after[0]).toMatchObject({
          id: 'chord',
          notes: measure.beats[1]!.notes
        })
        for (const [i, { tick, stroke }] of attacks.entries()) {
          const output = p.after[i]! as ILXMBeat
          expect(output.notes.map(({ fret }) => fret)).toEqual([0, 2, 2])
          expect(calculateRhythmTicks(output.rhythm)).toEqual({
            ok: true,
            ticks: (attacks[i + 1]?.tick ?? 2 * Q) - tick
          })
          expect(p.track.techniques[i + 1]).toMatchObject({
            type: 'strum',
            beatId: output.id,
            minString: 1,
            maxString: 3,
            stroke,
            showFrets: true
          })
        }
        const next = p.track.measures[0]!
        expect(next.beats[0]).toBe(measure.beats[0])
        expect(next.beats[attacks.length + 1]).toBe(measure.beats[2])
        expect(next.numberedVoice).toBe(measure.numberedVoice)
        expect(next.lyrics).toBe(measure.lyrics)
        expect(next.chordSymbols).toBe(measure.chordSymbols)
        const applied = commit(document, target, template.id).document
        expect(applied.documentRevision).toBe(document.documentRevision + 1)
        const reopened = LXMDocumentSchema.parse(
          JSON.parse(JSON.stringify(applied))
        )
        const tick = attacks.at(-1)!.tick
        const subdivision = {
          ...target,
          startTick: tick,
          endTick: tick,
          focusTick: tick
        }
        expect(inferBeatStrumRhythmPatternTemplate(reopened, subdivision)).toBe(
          template
        )
        const repeated = plan(reopened, subdivision, template.id)
        expect(repeated).toMatchObject({
          changed: false,
          requiresConfirmation: false,
          removedMarks: []
        })
        expect(repeated.track).toBe(reopened.score.tracks[0])
        expect(commit(reopened, subdivision, template.id).document).toBe(
          reopened
        )
      }
    }
  )

  it('从已有细分音处直接多次换型，保留相邻拍和已有首音，可无变更重试', () => {
    const { document, track, measure, target } = beatFixture()
    const original = structuredClone(document)
    const dense = commit(document, target, 'beat-strum-dudu')
    const subdivision = Q * 1.75
    const point = {
      ...target,
      startTick: subdivision,
      endTick: subdivision,
      focusTick: subdivision
    }
    const p = plan(dense.document, point, 'beat-strum-ud-dotted')
    expect(p).toMatchObject({
      requiresConfirmation: false,
      removedMarks: [],
      focus: { tick: 1.25 * Q, endTick: 2 * Q }
    })
    const sparse = commit(dense.document, point, 'beat-strum-ud-dotted')
    expect(sparse.nextFocus?.beatId).toBe(p.focus.beatId)
    expect(plan(sparse.document, point, 'beat-strum-ud-dotted')).toMatchObject({
      changed: false,
      removedMarks: []
    })
    const collapsed = commit(sparse.document, point, 'beat-strum-d')
    const nextTrack = collapsed.document.score.tracks[0]!
    const next = nextTrack.measures[0]!
    expect(next.beats).toEqual(measure.beats)
    expect(nextTrack.techniques).toMatchObject([
      track.techniques[0],
      { type: 'strum', beatId: 'chord', stroke: 'down' }
    ])
    expect(collapsed.document.documentRevision).toBe(
      document.documentRevision + 3
    )
    expect(document).toEqual(original)
  })

  it('识别实际扫弦，排除普通节奏、残缺扫弦与跨拍选区，保留重试前新增的连接', () => {
    const { document, target } = beatFixture()
    expect(inferBeatStrumRhythmPatternTemplate(document, target)).toBeNull()
    const applied = commit(document, target, 'beat-strum-du').document
    const track = applied.score.tracks[0]!
    const strum = track.techniques.pop()!
    expect(inferBeatStrumRhythmPatternTemplate(applied, target)).toBeNull()
    track.techniques.push(strum, {
      id: 'connected',
      type: 'tie',
      fromNoteId: 'b0-n0',
      toNoteId: 'chord-n0'
    })
    expect(validateDocumentSemantics(applied)).toEqual({ ok: true })
    expect(
      inferBeatStrumRhythmPatternTemplate(applied, {
        ...target,
        endTick: 3 * Q
      })
    ).toBeNull()
    expect(
      inferBeatStrumRhythmPatternTemplate(applied, {
        ...target,
        layer: 'numbered'
      })
    ).toBeNull()
    expect(inferBeatStrumRhythmPatternTemplate(applied, target)?.id).toBe(
      'beat-strum-du'
    )
    expect(commit(applied, target, 'beat-strum-du').document).toBe(applied)
  })

  it('分别给相邻拍套用扫弦，前一拍的音符和扫弦方向保持原样', () => {
    const { document, measure, target } = beatFixture()
    measure.beats[2] = beat('b2', 2 * Q, rhythm(), [2, 4])
    const left = commit(document, target, 'beat-strum-uud').document
    const leftTrack = left.score.tracks[0]!
    const rightTarget = {
      ...target,
      startTick: 2 * Q,
      endTick: 2 * Q,
      focusTick: 2 * Q
    }
    const both = commit(left, rightTarget, 'beat-strum-du-dotted').document
    const bothTrack = both.score.tracks[0]!
    expect(bothTrack.measures[0]!.beats.slice(0, 4)).toEqual(
      leftTrack.measures[0]!.beats.slice(0, 4)
    )
    expect(bothTrack.techniques.slice(0, leftTrack.techniques.length)).toEqual(
      leftTrack.techniques
    )
    expect(
      bothTrack.techniques.slice(leftTrack.techniques.length)
    ).toMatchObject([
      { type: 'strum', stroke: 'down' },
      { type: 'strum', stroke: 'up' }
    ])
  })

  it.each(['empty', 'rest', 'single', 'continuation'])(
    '直接覆盖 %s 并识别保存重开后的无品位扫弦',
    (source) => {
      const { document, track, measure, target } = beatFixture()
      measure.beats[1] =
        source === 'rest'
          ? { ...beat('chord', Q), kind: 'rest' }
          : beat(
              'chord',
              Q,
              rhythm(),
              source === 'single' ? [7] : source === 'continuation' ? ['-'] : []
            )
      const original = structuredClone(document)
      const dense = commit(document, target, 'beat-strum-dudu').document
      const result = loadDocument(JSON.stringify(dense))
      expect(result).toMatchObject({ ok: true, document: dense })
      if (!result.ok)
        throw new Error('Could not reopen the saved strum template')
      const reopened = result.document
      const p = plan(reopened, target, 'beat-strum-dudu')
      expect(p).toMatchObject({ changed: false, requiresConfirmation: false })
      expect(p.after).toHaveLength(4)
      expect(
        p.after.map((item) => [item.tick, item.kind, (item as ILXMBeat).notes])
      ).toEqual([0, 1, 2, 3].map((index) => [Q + (index * Q) / 4, 'rest', []]))
      const strokes = p.track.techniques.filter((mark) => mark.type === 'strum')
      expect(
        strokes.map(({ beatId, stroke, minString, maxString, showFrets }) => [
          beatId,
          stroke,
          minString,
          maxString,
          showFrets
        ])
      ).toEqual(
        p.after.map(({ id }, index) => [
          id,
          index % 2 ? 'up' : 'down',
          1,
          6,
          undefined
        ])
      )
      const subdivision = {
        ...target,
        startTick: Q * 1.75,
        endTick: Q * 1.75,
        focusTick: Q * 1.75
      }
      expect(
        inferBeatStrumRhythmPatternTemplate(reopened, subdivision)?.id
      ).toBe('beat-strum-dudu')
      expect(commit(reopened, subdivision, 'beat-strum-dudu').document).toBe(
        reopened
      )
      const sparse = commit(reopened, subdivision, 'beat-strum-d').document
      const next = sparse.score.tracks[0]!.measures[0]!
      expect(inferBeatStrumRhythmPatternTemplate(sparse, target)?.id).toBe(
        'beat-strum-d'
      )
      expect(sparse.documentRevision).toBe(document.documentRevision + 2)
      expect(next.beats).toMatchObject([
        measure.beats[0],
        { id: 'chord', tick: Q, kind: 'rest', notes: [] },
        ...measure.beats.slice(2)
      ])
      expect(next.numberedVoice).toEqual(measure.numberedVoice)
      expect(next.lyrics).toEqual(measure.lyrics)
      expect(next.chordSymbols).toEqual(measure.chordSymbols)
      expect(dense.score.tracks[0]!.techniques[0]).toBe(track.techniques[0])
      expect(document).toEqual(original)

      const system = buildLayout(reopened, { purpose: 'presentation' })
        .systems[0]!
      expect(
        system.techniques.filter((mark) => mark.type === 'strum' && mark.path)
      ).toHaveLength(4)
      expect(
        system.measures[0]!.restMarks.some((mark) =>
          p.after.some((beat) => beat.id === mark.beatId)
        )
      ).toBe(false)
    }
  )

  it('直接替换经过音与不再匹配的和弦，仍拒绝跨拍、简谱与不适用拍号', () => {
    const { document, track, measure, target } = beatFixture()
    const templateId = 'beat-strum-d'
    const passing = beat('passing', Q * 1.5, rhythm('eighth'), [5])
    measure.beats[1]!.rhythm = rhythm('eighth')
    measure.beats.splice(2, 0, passing)
    measure.chordSymbols.push({
      ...measure.chordSymbols[0]!,
      id: 'next-chord',
      beatId: passing.id
    })
    const p = plan(document, target, templateId)
    expect(p).toMatchObject({
      requiresConfirmation: false,
      discardedTextCount: 1,
      perBeat: [{ discardedCount: 1 }]
    })
    const applied = commit(document, target, templateId).document
    expect(applied.score.tracks[0]!.measures[0]!.chordSymbols).toEqual([
      measure.chordSymbols[0]
    ])

    expect(
      planRhythmPattern(document, { ...target, endTick: Q * 3 }, templateId)
    ).toMatchObject({ ok: false, code: 'INVALID_RHYTHM_PATTERN_TARGET' })
    expect(
      planRhythmPattern(document, { ...target, layer: 'numbered' }, templateId)
    ).toMatchObject({ ok: false, code: 'INVALID_RHYTHM_PATTERN_TARGET' })
    track.measures.push({ ...measure, id: 'second' })
    expect(
      planRhythmPattern(
        document,
        { ...target, endMeasureId: 'second', endTick: Q },
        templateId
      )
    ).toMatchObject({ ok: false, code: 'INVALID_RHYTHM_PATTERN_TARGET' })
    measure.timeSignature = { numerator: 6, denominator: 8 }
    expect(getBeatStrumRhythmPatternTemplates(measure.timeSignature)).toEqual(
      []
    )
    expect(planRhythmPattern(document, target, templateId)).toMatchObject({
      ok: false,
      code: 'UNSUPPORTED_TIME_SIGNATURE'
    })
  })

  it('拆分跨拍音符并保留拍外时值、音高和起点和弦', () => {
    const { document, track, measure, target } = beatFixture()
    const long = beat('chord', 0, rhythm('half', 1), [4])
    const end = measure.beats[3]!
    measure.beats = [long, end]
    track.techniques = [
      { id: 'outside', type: 'vibrato', fromNoteId: long.notes[0]!.id }
    ]
    const applied = commit(document, target, 'beat-strum-du').document
    const nextTrack = applied.score.tracks[0]!
    const next = nextTrack.measures[0]!
    expect(
      next.beats.map(({ tick, kind, rhythm, notes }) => [
        tick,
        kind,
        rhythm,
        notes.map((note) => note.fret)
      ])
    ).toEqual([
      [0, 'notes', rhythm(), [4]],
      [Q, 'rest', rhythm('eighth'), []],
      [Q * 1.5, 'rest', rhythm('eighth'), []],
      [2 * Q, 'notes', rhythm(), [4]],
      [3 * Q, 'notes', rhythm(), []]
    ])
    expect(next.beats[0]!.notes).toBe(long.notes)
    expect(next.beats.at(-1)).toBe(end)
    expect(next.chordSymbols).toBe(measure.chordSymbols)
    expect(nextTrack.techniques[0]).toBe(track.techniques[0])
    expect(next.numberedVoice).toBe(measure.numberedVoice)
  })

  it('拆分无法写成单一时值的拍外余音，并在换型时保留其延音线', () => {
    const { document, measure, target } = beatFixture()
    measure.beats = [
      measure.beats[0]!,
      beat('chord', Q, rhythm('thirtySecond')),
      beat('long', Q * 1.125, rhythm('quarter', 1), [4]),
      beat('outside-tail', Q * 2.625, rhythm('sixteenth', 1)),
      measure.beats[3]!
    ]
    document.score.tracks[0]!.techniques = []
    const dense = commit(document, target, 'beat-strum-dudu').document
    const sparse = commit(dense, target, 'beat-strum-d').document
    const track = sparse.score.tracks[0]!
    const tail = track.measures[0]!.beats.slice(2, 4)
    expect(tail.map(({ tick, rhythm }) => [tick, rhythm])).toEqual([
      [2 * Q, rhythm('eighth')],
      [2.5 * Q, rhythm('thirtySecond')]
    ])
    expect(track.techniques).toContainEqual(
      expect.objectContaining({
        type: 'tie',
        fromNoteId: tail[0]!.notes[0]!.id,
        toNoteId: tail[1]!.notes[0]!.id
      })
    )
    expect(tail[0]).toBe(dense.score.tracks[0]!.measures[0]!.beats[5])
  })

  it('直接覆盖完整拍内连音组，保留跨拍连音组', () => {
    const { document, track, measure, target } = beatFixture()
    const group = {
      id: 'tuplet',
      ratio: { actual: 3, normal: 2 } as const,
      beatIds: ['chord', 'triplet-1', 'triplet-2']
    }
    const triplets = (base: 'eighth' | 'quarter', ticks: number) =>
      group.beatIds.map((id, index) =>
        beat(id, Q + index * ticks, rhythm(base), [3])
      )
    measure.tuplets = [group]
    track.techniques = []
    const [first, , third, last] = measure.beats
    measure.beats = [first!, ...triplets('eighth', Q / 3), third!, last!]
    const applied = commit(document, target, 'beat-strum-du').document
    expect(applied.score.tracks[0]!.measures[0]!.tuplets).toEqual([])
    measure.beats = [first!, ...triplets('quarter', (Q * 2) / 3), last!]
    expect(validateDocumentSemantics(document)).toEqual({ ok: true })
    expect(planRhythmPattern(document, target, 'beat-strum-du')).toMatchObject({
      ok: false,
      code: 'RHYTHM_PATTERN_PARTIAL_TUPLET'
    })
  })

  it('直接替换拍内琶音，保护跨范围连线和后续 TAB 延音', () => {
    const { document, track, measure, target } = beatFixture()
    const templateId = 'beat-strum-du'
    const arpeggio = {
      id: 'arp',
      type: 'arpeggio',
      beatId: 'chord',
      direction: 'ascending',
      minString: 1,
      maxString: 3,
      showFrets: true
    } as const
    track.techniques.push(arpeggio)
    const p = plan(document, target, templateId)
    expect(p).toMatchObject({
      requiresConfirmation: false,
      removedMarks: [{ id: 'arp', type: 'arpeggio' }]
    })
    expect(
      commit(
        document,
        target,
        templateId
      ).document.score.tracks[0]!.techniques.some((mark) => mark.id === 'arp')
    ).toBe(false)
    track.techniques.push({
      id: 'across',
      type: 'tie',
      fromNoteId: 'b0-n0',
      toNoteId: 'chord-n0'
    })
    expect(planRhythmPattern(document, target, templateId)).toMatchObject({
      ok: false,
      code: 'RHYTHM_PATTERN_CROSSING_CONTENT'
    })
    track.techniques = []
    measure.beats[2] = beat('b2', 2 * Q, rhythm(), ['-'])
    const applied = commit(document, target, templateId).document
    expect(applied.score.tracks[0]!.measures[0]!.beats[3]).toBe(
      measure.beats[2]
    )
    measure.beats[1] = beat('chord', Q, rhythm(), [0])
    expect(planRhythmPattern(document, target, templateId)).toMatchObject({
      ok: false,
      code: 'RHYTHM_PATTERN_CROSSING_CONTENT'
    })
  })
})

describe('REQ043 逐拍纯 planner', () => {
  it('单音保留一次、补两个 gap，纯规划无副作用，范围外及另一谱层共享原结构', () => {
    const { document, target, track, measure } = fixture()
    const snapshot = structuredClone(document)
    const p = plan(document, target)
    expect(p.scope).toMatchObject({ startTick: 0, endTick: Q, beatCount: 1 })
    expect(p.after.map((e) => [e.tick, e.kind, e.rhythm])).toEqual([
      [0, 'notes', rhythm('eighth')],
      [Q / 2, 'gap', rhythm('sixteenth')],
      [(Q * 3) / 4, 'gap', rhythm('sixteenth')]
    ])
    expect(p.after[0]).toMatchObject({
      id: 'e0',
      items: measure.numberedVoice.events[0]!.items
    })
    expect(p.perBeat[0]).toMatchObject({ retainedCount: 1, gapCount: 2 })
    const next = p.track.measures[0]!
    expect(next.beats).toBe(measure.beats)
    expect(next.chordSymbols).toBe(measure.chordSymbols)
    expect(next.numberedVoice.events[3]).toBe(measure.numberedVoice.events[1])
    expect(p.track.techniques).toBe(track.techniques)
    expect(document).toEqual(snapshot)
  })

  it('两音按时间顺序映射、多个同拍复音仅算一个内容', () => {
    const { document, target, measure } = fixture()
    measure.numberedVoice.events.splice(
      0,
      1,
      event('a', 0, rhythm('eighth'), 'notes', ["#4'", '3', '5']),
      event('b', Q / 2, rhythm('eighth'), 'notes', ['6.'])
    )
    const p = plan(document, target)
    expect(p.perBeat[0]!.retainedCount).toBe(2)
    expect(p.after.map((e) => e.id).slice(0, 2)).toEqual(['a', 'b'])
    expect(p.after[1]).toMatchObject({
      tick: Q / 2,
      rhythm: rhythm('sixteenth'),
      items: [{ id: 'b-i0', token: '6.' }]
    })
    commit(document, target)
  })

  it.each(['rest', 'continuation'] as const)(
    '已有%s仅保留一次，其余空位不伪造音或Tie',
    (kind) => {
      const { document, target, measure } = fixture()
      measure.numberedVoice.events[0] = event('special', 0, rhythm(), kind)
      const p = plan(document, target)
      expect(p.after.map((e) => e.kind)).toEqual([kind, 'gap', 'gap'])
      expect(p.removedMarks).toEqual([])
      commit(document, target)
    }
  )

  it('纯gap和隐式空窗不占名额，音符跨拍范围内按起点仅保留一次', () => {
    const { document, target, measure } = fixture()
    measure.numberedVoice.events = [
      event('gap', 0, rhythm('sixteenth'), 'gap'),
      event('sound', Q / 2, rhythm('quarter'))
    ]
    const t = { ...target, endTick: Q * 2 }
    const p = plan(document, t)
    expect(p.perBeat.map((b) => [b.retainedCount, b.gapCount])).toEqual([
      [1, 2],
      [0, 3]
    ])
    expect(p.after[0]!.id).toBe('sound')
    expect(p.after.filter((e) => e.kind === 'notes')).toHaveLength(1)
    commit(document, t)
  })

  it('带歌词gap和全部四段歌词跟原eventID，纯gap可被重排', () => {
    const { document, target, measure } = fixture()
    measure.numberedVoice.events.splice(
      0,
      1,
      event('blank', 0, rhythm('sixteenth'), 'gap'),
      event('lyricgap', Q / 4, rhythm('sixteenth'), 'gap'),
      event('sound', Q / 2, rhythm('eighth'))
    )
    measure.lyrics = ([1, 2, 3, 4] as const).map((verse) => ({
      id: `l${verse}`,
      eventId: 'lyricgap',
      verse,
      text: `词${verse}`
    }))
    const p = plan(document, target)
    expect(p.after.slice(0, 2).map((e) => [e.id, e.tick])).toEqual([
      ['lyricgap', 0],
      ['sound', Q / 2]
    ])
    expect(p.track.measures[0]!.lyrics).toBe(measure.lyrics)
    const r = commit(document, target)
    expect(loadDocument(JSON.stringify(r.document))).toMatchObject({ ok: true })
  })

  it('零长度及不足一拍范围按焦点归拍，足一拍向外覆盖首末拍', () => {
    const { document, target } = fixture()
    expect(
      plan(document, {
        ...target,
        startTick: Q / 2,
        endTick: Q / 2,
        focusTick: Q / 2
      }).scope
    ).toMatchObject({ startTick: 0, endTick: Q })
    expect(
      plan(document, {
        ...target,
        startTick: (Q * 3) / 4,
        endTick: (Q * 5) / 4,
        focusTick: (Q * 5) / 4
      }).scope
    ).toMatchObject({ startTick: Q, endTick: Q * 2 })
    expect(
      plan(document, { ...target, startTick: Q / 2, endTick: (Q * 3) / 2 })
        .scope
    ).toMatchObject({ startTick: 0, endTick: Q * 2 })
  })

  it('21个拍内模板时值精确，3/4重复三拍，6/8重复两拍', () => {
    expect(RHYTHM_PATTERN_TEMPLATES).toHaveLength(21)
    expect(
      getRhythmPatternTemplates({ numerator: 4, denominator: 4 })
    ).toHaveLength(12)
    expect(
      getRhythmPatternTemplates({ numerator: 6, denominator: 8 })
    ).toHaveLength(9)
    for (const signature of [
      { numerator: 4, denominator: 4 },
      { numerator: 3, denominator: 4 },
      { numerator: 6, denominator: 8 }
    ]) {
      for (const t of getRhythmPatternTemplates(signature)) {
        const { document, target, measure } = fixture()
        measure.timeSignature = signature
        const count =
          signature.numerator === 4 ? 4 : signature.numerator === 3 ? 3 : 2
        measure.beats = Array.from({ length: count }, (_, i) =>
          beat(
            `tab-${i}`,
            i * t.beatTicks,
            signature.denominator === 8 ? rhythm('quarter', 1) : rhythm()
          )
        )
        measure.numberedVoice.events = []
        const range = { ...target, endTick: count * t.beatTicks }
        const p = plan(document, range, t.id)
        expect(p.perBeat).toHaveLength(count)
        expect(p.after.every((e) => Number.isInteger(e.tick))).toBe(true)
        const durations = p.after.map((e) => calculateRhythmTicks(e.rhythm))
        expect(durations.every((d) => d.ok)).toBe(true)
        expect(
          durations.reduce((sum, d) => sum + (d.ok ? d.ticks : 0), 0)
        ).toBe(count * t.beatTicks)
        if (t.detail)
          expect(durations.some((d) => d.ok && d.ticks === Q / 8)).toBe(true)
        expect(p.track.measures[0]!.numberedVoice.tuplets).toEqual([])
        commit(document, range, t.id)
      }
    }
  })

  it.each(['numbered', 'tab'] as const)(
    '%s 逐拍保留最先出现的内容，尾部超额可一次舍弃',
    (layer) => {
      const { document, target, measure } = fixture()
      const shortRhythm = rhythm('thirtySecond')
      if (layer === 'numbered') {
        measure.numberedVoice.events = [
          ...Array.from({ length: 8 }, (_, i) =>
            event(`source-${i}`, (i * Q) / 8, shortRhythm)
          ),
          ...measure.numberedVoice.events.slice(1)
        ]
      } else {
        measure.beats = [
          ...Array.from({ length: 8 }, (_, i) =>
            beat(`source-${i}`, (i * Q) / 8, shortRhythm, [i])
          ),
          ...measure.beats.slice(1)
        ]
      }
      const before = structuredClone(document)
      const range = { ...target, layer, endTick: Q * 2 }
      const p = plan(document, range)
      expect(
        p.perBeat.map((item) => [
          item.retainedCount,
          item.discardedCount,
          item.gapCount
        ])
      ).toEqual([
        [3, 5, 0],
        [1, 0, 2]
      ])
      expect(p.after.slice(0, 4).map((item) => [item.id, item.tick])).toEqual([
        ['source-0', 0],
        ['source-1', 480],
        ['source-2', 720],
        [layer === 'tab' ? 'b1' : 'e1', 960]
      ])
      expect(commit(document, range).changed).toBe(true)
      expect(document).toEqual(before)
    }
  )

  it.each(['numbered', 'tab'] as const)(
    '%s 带歌词或和弦的尾部需要确认，保留项的文字引用保持有效',
    (layer) => {
      const { document, target, measure } = fixture()
      measure.numberedVoice.events = Array.from({ length: 4 }, (_, i) =>
        event(`e-${i}`, (i * Q) / 4, rhythm('sixteenth'))
      )
      measure.beats.splice(
        0,
        1,
        ...Array.from({ length: 4 }, (_, i) =>
          beat(`b-${i}`, (i * Q) / 4, rhythm('sixteenth'), [i])
        )
      )
      measure.lyrics = [1, 3].map((i) => ({
        id: `lyric-${i}`,
        eventId: `e-${i}`,
        verse: 1,
        text: '风'
      }))
      measure.chordSymbols = [1, 3].map((i) => ({
        id: `chord-${i}`,
        beatId: `b-${i}`,
        display: 'name',
        chord: { name: 'C', diagram: null }
      }))
      const range = { ...target, layer }
      const p = plan(document, range)
      expect(p.discardedTextCount).toBe(1)
      const command = {
        type: C.ApplyRhythmPattern,
        target: range,
        templateId: p.template.id,
        expectedConfirmationKey: p.confirmationKey
      } as const
      expect(applyScoreCommand(document, command)).toMatchObject({
        ok: false,
        code: 'RHYTHM_PATTERN_TEXT_CONFIRMATION_REQUIRED'
      })
      const next = applyScoreCommand(document, {
        ...command,
        allowDiscardMusicText: true
      })
      if (!next.ok) throw new Error(next.message)
      const applied = next.document.score.tracks[0]!.measures[0]!
      expect(applied.lyrics).toEqual(
        layer === 'numbered' ? measure.lyrics.slice(0, 1) : measure.lyrics
      )
      expect(applied.chordSymbols).toEqual(
        layer === 'tab'
          ? measure.chordSymbols.slice(0, 1)
          : measure.chordSymbols
      )
      expect(validateDocumentSemantics(next.document)).toEqual({ ok: true })
    }
  )

  it.each(['notes', 'rest', 'continuation', 'gap'] as const)(
    '跨scope %s内容保护，扩大完整范围后只保留原实体一次',
    (kind) => {
      const { document, target, measure } = fixture()
      measure.numberedVoice.events = [event('long', 0, rhythm('half'), kind)]
      if (kind === 'gap')
        measure.lyrics = [
          { id: 'lyric', eventId: 'long', verse: 1, text: '风' }
        ]
      expect(
        planRhythmPattern(
          document,
          { ...target, startTick: Q, endTick: Q, focusTick: Q },
          'eight-sixteen'
        )
      ).toMatchObject({ ok: false, code: 'RHYTHM_PATTERN_CROSSING_CONTENT' })
      const p = plan(document, { ...target, endTick: Q * 2 })
      expect(p.after.filter((e) => e.id === 'long')).toHaveLength(1)
      expect(p.perBeat.map((b) => b.retainedCount)).toEqual([1, 0])
    }
  )

  it('跨范围纯gap只分割范围外部分，不改变其他范围内容', () => {
    const { document, target, measure } = fixture()
    measure.numberedVoice.events = [event('longgap', 0, rhythm('whole'), 'gap')]
    const t = { ...target, startTick: Q, endTick: Q, focusTick: Q }
    const p = plan(document, t)
    const all = p.track.measures[0]!.numberedVoice.events
    expect(all[0]).toMatchObject({ id: 'longgap', tick: 0, rhythm: rhythm() })
    expect(all.at(-1)).toMatchObject({
      tick: Q * 2,
      rhythm: rhythm('half'),
      kind: 'gap'
    })
    commit(document, t)
  })

  it('无位置、跨小节、不支持拍号及不匹配模板均不能规划', () => {
    const { document, target, measure } = fixture()
    for (const t of [
      { ...target, measureId: 'missing' },
      { ...target, endTick: Q * 5 },
      { ...target, focusTick: Q * 4 },
      { ...target, startTick: -1 }
    ])
      expect(planRhythmPattern(document, t, 'eight-sixteen').ok).toBe(false)
    expect(planRhythmPattern(document, target, 'three-eighths')).toMatchObject({
      ok: false,
      code: 'RHYTHM_PATTERN_TEMPLATE_MISMATCH'
    })
    measure.timeSignature = { numerator: 2, denominator: 4 }
    expect(planRhythmPattern(document, target, 'quarter')).toMatchObject({
      ok: false,
      code: 'UNSUPPORTED_TIME_SIGNATURE'
    })
  })
})

describe('REQ043 TAB隔离、标记确认与原子命令', () => {
  it('TAB六弦只计一组，和弦空beat也占内容，全部弦品位和chord锚点不变', () => {
    const { document, target, measure } = fixture()
    measure.beats.splice(
      0,
      1,
      beat('chordgap', 0, rhythm('eighth')),
      beat('six', Q / 2, rhythm('eighth'), [0, 1, 2, 3, 4, 5])
    )
    measure.chordSymbols = [
      {
        id: 'chord',
        beatId: 'chordgap',
        display: 'name',
        chord: { name: 'C', diagram: null }
      }
    ]
    const p = plan(document, { ...target, layer: 'tab' })
    expect(p.perBeat[0]!.retainedCount).toBe(2)
    expect(p.after[0]!.id).toBe('chordgap')
    expect(p.after[1]).toMatchObject({
      id: 'six',
      notes: measure.beats[1]!.notes
    })
    const next = p.track.measures[0]!
    expect(next.chordSymbols).toBe(measure.chordSymbols)
    expect(next.numberedVoice).toBe(measure.numberedVoice)
    expect(next.lyrics).toBe(measure.lyrics)
    commit(document, { ...target, layer: 'tab' })
  })

  it('TAB休止与延续分别保留一次，纯空beat不计内容，不派生简谱', () => {
    const { document, target, measure } = fixture()
    measure.numberedVoice.events = []
    measure.beats.splice(
      0,
      2,
      { ...beat('rest', 0, rhythm('sixteenth')), kind: 'rest' },
      beat('empty', Q / 4, rhythm('eighth', 1)),
      beat('continue', Q, rhythm(), ['-', '-'])
    )
    const t = { ...target, layer: 'tab' as const, endTick: Q * 2 }
    const p = plan(document, t, 'quarter')
    expect(p.after.map((e) => e.kind)).toEqual(['rest', 'notes'])
    expect(p.perBeat.map((b) => b.retainedCount)).toEqual([1, 1])
    expect(p.after[1]).toMatchObject({
      id: 'continue',
      notes: measure.beats[2]!.notes
    })
    expect(p.track.measures[0]!.numberedVoice.events).toEqual([])
    commit(document, t, 'quarter')
  })

  it('TAB跨界音符、休止与带和弦空拍保护；纯空beat可以分割', () => {
    for (const kind of ['notes', 'rest', 'chord', 'empty']) {
      const { document, target, measure } = fixture()
      measure.beats = [
        beat('long', 0, rhythm('whole'), kind === 'notes' ? [0] : [])
      ]
      if (kind === 'rest') measure.beats[0]!.kind = 'rest'
      if (kind === 'chord')
        measure.chordSymbols = [
          {
            id: 'chord',
            beatId: 'long',
            display: 'name',
            chord: { name: 'C', diagram: null }
          }
        ]
      const t = {
        ...target,
        layer: 'tab' as const,
        startTick: Q,
        endTick: Q,
        focusTick: Q
      }
      if (kind === 'empty') commit(document, t)
      else
        expect(planRhythmPattern(document, t, 'eight-sixteen')).toMatchObject({
          ok: false,
          code: 'RHYTHM_PATTERN_CROSSING_CONTENT'
        })
    }
  })

  it('简谱只移除失去连续性的延音线，圆滑线、延长记号和TAB技巧保持', () => {
    const { document, target, track } = fixture()
    track.numberedMarks = [
      { id: 'tie', type: 'tie', fromItemId: 'e0-i0', toItemId: 'e1-i0' },
      { id: 'slur', type: 'slur', fromEventId: 'e0', toEventId: 'e2' },
      { id: 'fermata', type: 'fermata', eventId: 'e0' },
      { id: 'outside', type: 'fermata', eventId: 'e3' }
    ]
    track.techniques = [
      { id: 'tab-vibrato', type: 'vibrato', fromNoteId: 'b0-n0' }
    ]
    const p = plan(document, target)
    expect(p.removedMarks).toEqual([
      { id: 'tie', type: 'tie', name: '延音线', crossesScope: true }
    ])
    expect(
      applyScoreCommand(document, {
        type: C.ApplyRhythmPattern,
        target,
        templateId: 'eight-sixteen',
        expectedConfirmationKey: p.confirmationKey
      })
    ).toMatchObject({
      ok: false,
      code: 'RHYTHM_PATTERN_CONFIRMATION_REQUIRED',
      removedMarkIds: ['tie']
    })
    const r = commit(document, target, 'eight-sixteen', true)
    const next = r.document.score.tracks[0]!
    expect(next.techniques).toBe(track.techniques)
    expect(next.numberedMarks.map((m) => m.id)).toEqual([
      'slur',
      'fermata',
      'outside'
    ])
    expect(
      next.measures[0]!.numberedVoice.events.find((e) => e.id === 'e1')
    ).toBe(track.measures[0]!.numberedVoice.events[1])
  })

  it('TAB保留合法的区间、单音和拍技巧，移除被空位隔开的延音线', () => {
    const { document, target, track, measure } = fixture()
    measure.beats[2] = beat('b2', Q * 2, rhythm(), [3])
    track.numberedMarks = [
      { id: 'numbered-fermata', type: 'fermata', eventId: 'e1' }
    ]
    track.techniques = [
      { id: 'pm', type: 'palmMute', fromBeatId: 'b0', toBeatId: 'b3' },
      { id: 'tie', type: 'tie', fromNoteId: 'b1-n0', toNoteId: 'b2-n0' },
      { id: 'bend', type: 'bend', fromNoteId: 'b1-n0', semitones: 1 },
      { id: 'pick', type: 'pickStroke', beatId: 'b1', stroke: 'down' },
      { id: 'outside', type: 'vibrato', fromNoteId: 'b0-n0' }
    ]
    const t = {
      ...target,
      layer: 'tab' as const,
      startTick: Q,
      endTick: Q,
      focusTick: Q
    }
    const p = plan(document, t)
    expect(p.removedMarks).toEqual([
      { id: 'tie', type: 'tie', name: '延音线', crossesScope: true }
    ])
    const r = commit(document, t, 'eight-sixteen', true)
    expect(r.document.score.tracks[0]!.techniques.map((m) => m.id)).toEqual([
      'pm',
      'bend',
      'pick',
      'outside'
    ])
    expect(r.document.score.tracks[0]!.numberedMarks).toBe(track.numberedMarks)
    expect(r.document.score.tracks[0]!.measures[0]!.beats[0]).toBe(
      measure.beats[0]
    )
  })

  it('简谱延音线的两个原音同时换时值且仍相邻时保留连接', () => {
    const { document, target, track, measure } = fixture()
    measure.numberedVoice.events.splice(
      0,
      1,
      event('e0', 0, rhythm('eighth')),
      event('e0b', Q / 2, rhythm('eighth'))
    )
    track.numberedMarks = [
      { id: 'tie', type: 'tie', fromItemId: 'e0-i0', toItemId: 'e0b-i0' }
    ]
    const r = commit(document, target, 'reverse-dotted')
    const next = r.document.score.tracks[0]!
    expect(next.measures[0]!.numberedVoice.events[1]).toMatchObject({
      id: 'e0b',
      tick: Q / 4
    })
    expect(next.numberedMarks).toEqual(track.numberedMarks)
  })

  it.each(['numbered', 'tab'] as const)(
    '%s完整连音按实际tick映射，需确认清除；部分组阻止',
    (layer) => {
      const { document, target, measure } = fixture()
      const ids = ['triplet0', 'triplet1', 'triplet2']
      if (layer === 'numbered') {
        measure.numberedVoice.events.splice(
          0,
          1,
          ...ids.map((id, i) => event(id, (i * Q) / 3, rhythm('eighth')))
        )
        measure.numberedVoice.tuplets = [
          { id: 'group', eventIds: ids, ratio: { actual: 3, normal: 2 } }
        ]
      } else {
        measure.beats.splice(
          0,
          1,
          ...ids.map((id, i) => beat(id, (i * Q) / 3, rhythm('eighth'), [i]))
        )
        measure.tuplets = [
          { id: 'group', beatIds: ids, ratio: { actual: 3, normal: 2 } }
        ]
      }
      const t = { ...target, layer }
      const p = plan(document, t)
      expect(p.removedMarks).toContainEqual({
        id: 'group',
        type: 'tuplet',
        name: '连音组',
        crossesScope: false
      })
      expect(p.beforeDurationTicks.triplet0).toBe(Q / 3)
      expect(p.after.map((e) => e.id)).toEqual(ids)
      commit(document, t, 'eight-sixteen', true)
      // 写作四分的三连音总长两拍，单拍仅涵盖部分组。
      if (layer === 'numbered') {
        measure.numberedVoice.events = ids.map((id, i) =>
          event(id, (i * Q * 2) / 3)
        )
      } else {
        measure.beats = [
          ...ids.map((id, i) => beat(id, (i * Q * 2) / 3, rhythm(), [i])),
          beat('remaining', Q * 2, rhythm('half'))
        ]
      }
      expect(planRhythmPattern(document, t, 'eight-sixteen')).toMatchObject({
        ok: false,
        code: 'RHYTHM_PATTERN_PARTIAL_TUPLET'
      })
      const whole = plan(document, { ...t, endTick: Q * 2 })
      expect(whole.perBeat.map((b) => b.retainedCount)).toEqual([2, 1])
      commit(document, { ...t, endTick: Q * 2 }, 'eight-sixteen', true)
    }
  )

  it('跨到另一小节的合法圆滑线保留，外小节不重建', () => {
    const { document, target, track, measure } = fixture()
    const outside = structuredClone(measure)
    outside.id = 'outside-measure'
    outside.numberedVoice.events = [event('outside-event', 0)]
    outside.beats = outside.beats.map((b, i) =>
      beat(`outside-beat-${i}`, i * Q)
    )
    track.measures.push(outside)
    track.numberedMarks = [
      {
        id: 'long-slur',
        type: 'slur',
        fromEventId: 'e0',
        toEventId: 'outside-event'
      }
    ]
    const p = plan(document, target)
    expect(p.removedMarks).toEqual([])
    const r = commit(document, target)
    expect(r.document.score.tracks[0]!.numberedMarks).toEqual(
      track.numberedMarks
    )
    expect(r.document.score.tracks[0]!.measures[1]).toBe(outside)
  })

  it('一次多拍命令仅递增一次revision；重复应用完全noop，保留document引用', () => {
    const { document, target } = fixture()
    const t = { ...target, endTick: Q * 2 }
    const r = commit(document, t)
    expect(r.changed).toBe(true)
    expect(r.document.documentRevision).toBe(document.documentRevision + 1)
    expect(r.nextNumberedFocus).toMatchObject({ eventId: 'e0' })
    const again = commit(r.document, t)
    expect(again.changed).toBe(false)
    expect(again.document).toBe(r.document)
    const tab = commit(document, { ...t, layer: 'tab' })
    expect(commit(tab.document, { ...t, layer: 'tab' }).document).toBe(
      tab.document
    )
  })

  it('同节奏的空位和带记号音符保持原文档引用', () => {
    const { document, target, measure, track } = fixture()
    measure.numberedVoice.events[0] = event('gap', 0, rhythm(), 'gap')
    expect(commit(document, target, 'quarter')).toMatchObject({
      changed: false,
      document
    })
    track.numberedMarks = [{ id: 'f', type: 'fermata', eventId: 'e1' }]
    const t = { ...target, startTick: Q, endTick: Q, focusTick: Q }
    expect(commit(document, t, 'quarter')).toMatchObject({ changed: false })
    expect(commit(document, t, 'quarter').document).toBe(document)
  })

  it('确认与原始目标、模板、完整文档内容和revision绑定，无法绕过', () => {
    const { document, target } = fixture()
    const p = plan(document, target)
    const cmd = {
      type: C.ApplyRhythmPattern,
      target,
      templateId: 'eight-sixteen',
      expectedConfirmationKey: p.confirmationKey,
      allowRemoveMarks: true
    } as const
    for (const changed of [
      { ...cmd, expectedConfirmationKey: '' },
      { ...cmd, templateId: 'eighths' },
      { ...cmd, target: { ...target, focusTick: Q / 2 } }
    ])
      expect(applyScoreCommand(document, changed)).toMatchObject({
        ok: false,
        code: 'STALE_RHYTHM_PATTERN_PLAN'
      })
    const sameRevision = structuredClone(document)
    sameRevision.score.tracks[0]!.measures[0]!.numberedVoice.events[0]!.items[0]!.token =
      '5'
    expect(applyScoreCommand(sameRevision, cmd)).toMatchObject({
      ok: false,
      code: 'STALE_RHYTHM_PATTERN_PLAN'
    })
    expect(
      applyScoreCommand({ ...document, documentRevision: 2 }, cmd)
    ).toMatchObject({ ok: false, code: 'STALE_RHYTHM_PATTERN_PLAN' })
  })
})

describe('REQ043 命令提交与重复保存边界', () => {
  it.each([false, true])(
    '连接两端都在目标外，中间拆拍后合法关系保留（跨小节=%s）',
    (crossMeasure) => {
      for (const layer of ['numbered', 'tab'] as const) {
        const { document, target, track, measure } = fixture()
        measure.beats = [
          beat('b0', 0, rhythm(), [3]),
          beat('b1', Q),
          beat('b2', Q * 2),
          beat('b3', Q * 3, rhythm(), [5])
        ]
        let toEvent = 'e3',
          toNote = 'b3-n0'
        if (crossMeasure) {
          // 两端位于前后小节，处理中间小节；验证绝对时间偏移而非仅命中端点。
          const outside = (id: string) => ({
            ...structuredClone(measure),
            id,
            numberedVoice: { tuplets: [], events: [event(`${id}-event`, 0)] },
            beats: Array.from({ length: 4 }, (_, i) =>
              beat(`${id}-beat${i}`, i * Q, rhythm(), i === 0 ? [5] : [])
            )
          })
          const before = outside('before'),
            after = outside('after')
          before.beats[0]!.notes[0]!.fret = 3
          // 中间小节不含同弦起音，slide 两端因而是同弦相邻真实音。
          measure.beats = Array.from({ length: 4 }, (_, i) =>
            beat(`b${i}`, i * Q)
          )
          track.measures = [before, measure, after]
          toEvent = 'after-event'
          toNote = 'after-beat0-n0'
        }
        const fromEvent = crossMeasure ? 'before-event' : 'e0'
        const fromNote = crossMeasure ? 'before-beat0-n0' : 'b0-n0'
        track.numberedMarks = [
          {
            id: 'span-slur',
            type: 'slur',
            fromEventId: fromEvent,
            toEventId: toEvent
          }
        ]
        track.techniques = [
          {
            id: 'span-slide',
            type: 'slideUp',
            fromNoteId: fromNote,
            toNoteId: toNote
          }
        ]
        expect(validateDocumentSemantics(document)).toEqual({ ok: true })
        const t = { ...target, layer, startTick: Q, endTick: Q, focusTick: Q }
        const snapshot = structuredClone(document)
        const p = plan(document, t)
        expect(p.removedMarks).toEqual([])
        expect(document).toEqual(snapshot)
        const next = commit(document, t, p.template.id).document.score
          .tracks[0]!
        expect(
          layer === 'numbered' ? next.numberedMarks : next.techniques
        ).toEqual(layer === 'numbered' ? track.numberedMarks : track.techniques)
        expect(
          layer === 'numbered' ? next.techniques : next.numberedMarks
        ).toEqual(layer === 'numbered' ? track.techniques : track.numberedMarks)
        const changed = next.measures.find((m) => m.id === measure.id)!
        expect(changed.numberedVoice.events.find((e) => e.id === 'e0')).toBe(
          measure.numberedVoice.events[0]
        )
        expect(changed.numberedVoice.events.find((e) => e.id === 'e3')).toBe(
          measure.numberedVoice.events[3]
        )
        expect(changed.beats.find((b) => b.id === 'b0')).toBe(measure.beats[0])
        expect(changed.beats.find((b) => b.id === 'b3')).toBe(measure.beats[3])
        if (crossMeasure) {
          expect(next.measures[0]).toBe(track.measures[0])
          expect(next.measures[2]).toBe(track.measures[2])
        }
      }
    }
  )

  it.each(['numbered', 'tab'] as const)(
    '%s部分连音命令原子失败，完整组未经确认不能提交，确认后可保存重载',
    (layer) => {
      const { document, target, measure } = fixture()
      const ids = ['tuple-a', 'tuple-b', 'tuple-c']
      if (layer === 'numbered') {
        measure.numberedVoice.events = ids.map((id, i) =>
          event(id, (i * Q * 2) / 3)
        )
        measure.numberedVoice.tuplets = [
          { id: 'tuple-group', eventIds: ids, ratio: { actual: 3, normal: 2 } }
        ]
      } else {
        measure.beats = [
          ...ids.map((id, i) => beat(id, (i * Q * 2) / 3, rhythm(), [i + 1])),
          beat('tail', Q * 2, rhythm('half'))
        ]
        measure.tuplets = [
          { id: 'tuple-group', beatIds: ids, ratio: { actual: 3, normal: 2 } }
        ]
      }
      expect(validateDocumentSemantics(document)).toEqual({ ok: true })
      const snapshot = structuredClone(document)
      const partial = {
        ...target,
        layer,
        startTick: Q,
        endTick: Q,
        focusTick: Q
      }
      expect(
        applyScoreCommand(document, {
          type: C.ApplyRhythmPattern,
          target: partial,
          templateId: 'eight-sixteen',
          expectedConfirmationKey: 'unused',
          allowRemoveMarks: true
        })
      ).toMatchObject({ ok: false, code: 'RHYTHM_PATTERN_PARTIAL_TUPLET' })
      expect(document).toEqual(snapshot)
      const full = { ...target, layer, endTick: Q * 2 }
      const p = plan(document, full)
      const command = {
        type: C.ApplyRhythmPattern,
        target: full,
        templateId: p.template.id,
        expectedConfirmationKey: p.confirmationKey
      } as const
      expect(applyScoreCommand(document, command)).toMatchObject({
        ok: false,
        code: 'RHYTHM_PATTERN_CONFIRMATION_REQUIRED',
        removedMarkIds: ['tuple-group']
      })
      expect(document).toEqual(snapshot)
      const result = commit(document, full, p.template.id, true)
      const next = result.document.score.tracks[0]!.measures[0]!
      expect(
        layer === 'numbered' ? next.numberedVoice.tuplets : next.tuplets
      ).toEqual([])
      const contents =
        layer === 'numbered' ? next.numberedVoice.events : next.beats
      expect(
        contents.filter((e) => ids.includes(e.id)).map((e) => e.id)
      ).toEqual(ids)
      expect(result.document.documentRevision).toBe(
        document.documentRevision + 1
      )
      expect(loadDocument(JSON.stringify(result.document))).toMatchObject({
        ok: true,
        document: result.document
      })
    }
  )

  it('TAB纯延音不能经短模板绕过固定单位拍约束', () => {
    const { document, target, measure } = fixture()
    measure.beats[0] = beat('continuation', 0, rhythm(), ['-', '-'])
    const t = { ...target, layer: 'tab' as const }
    const snapshot = structuredClone(document)
    // setRhythm 已拒绝改短纯延音，模板入口也必须遵守相同领域规则。
    const p = planRhythmPattern(document, t, 'eight-sixteen')
    const result = applyScoreCommand(document, {
      type: C.ApplyRhythmPattern,
      target: t,
      templateId: 'eight-sixteen',
      expectedConfirmationKey: p.ok ? p.confirmationKey : 'unused'
    })
    expect(p).toMatchObject({
      ok: false,
      code: 'RHYTHM_PATTERN_FIXED_CONTINUATION'
    })
    expect(result).toMatchObject({
      ok: false,
      code: 'RHYTHM_PATTERN_FIXED_CONTINUATION'
    })
    expect(document).toEqual(snapshot)
    expect(commit(document, t, 'quarter')).toMatchObject({
      changed: false,
      document
    })
  })

  it('6/8纯延音仍占八分单位拍，三八模板可保留，分配四分时拒绝', () => {
    const { document, target, measure } = fixture()
    measure.timeSignature = { numerator: 6, denominator: 8 }
    measure.numberedVoice.events = []
    measure.beats = [
      beat('continuation', 0, rhythm('eighth'), ['-']),
      beat('gap', Q / 2, rhythm('quarter')),
      beat('tail', Q * 1.5, rhythm('quarter', 1))
    ]
    const t = { ...target, layer: 'tab' as const }
    const result = commit(document, t, 'three-eighths')
    expect(result.document.score.tracks[0]!.measures[0]!.beats[0]).toEqual(
      measure.beats[0]
    )
    const before = result.document
    expect(planRhythmPattern(before, t, 'quarter-eight')).toMatchObject({
      ok: false,
      code: 'RHYTHM_PATTERN_FIXED_CONTINUATION'
    })
    expect(
      applyScoreCommand(before, {
        type: C.ApplyRhythmPattern,
        target: t,
        templateId: 'quarter-eight',
        expectedConfirmationKey: 'unused'
      })
    ).toMatchObject({ ok: false, code: 'RHYTHM_PATTERN_FIXED_CONTINUATION' })
    expect(commit(before, t, 'three-eighths').document).toBe(before)
  })

  it('含普通品位和横线的混合TAB拍仍可缩短，保留逐弦实体', () => {
    const { document, target, measure } = fixture()
    measure.beats[0] = beat('mixed', 0, rhythm(), [3, '-'])
    const result = commit(document, { ...target, layer: 'tab' })
    expect(
      result.document.score.tracks[0]!.measures[0]!.beats[0]
    ).toMatchObject({
      id: 'mixed',
      rhythm: rhythm('eighth'),
      notes: measure.beats[0].notes
    })
  })

  it.each(['numbered', 'tab'] as const)(
    '%s反向原始ticks不提交，规范范围保留反向focus并实际提交',
    (layer) => {
      const { document, target } = fixture()
      const reversed = {
        ...target,
        layer,
        startTick: Q * 2,
        endTick: 0,
        focusTick: 0
      }
      expect(
        applyScoreCommand(document, {
          type: C.ApplyRhythmPattern,
          target: reversed,
          templateId: 'eighths',
          expectedConfirmationKey: 'unused'
        })
      ).toMatchObject({ ok: false, code: 'INVALID_RHYTHM_PATTERN_TARGET' })
      const normalized = { ...reversed, startTick: 0, endTick: Q * 2 }
      const result = commit(document, normalized, 'eighths')
      expect(
        layer === 'numbered' ? result.nextNumberedFocus : result.nextFocus
      ).toMatchObject(
        layer === 'numbered' ? { eventId: 'e0' } : { beatId: 'b0' }
      )
    }
  )

  for (const signature of [
    { numerator: 4, denominator: 4 },
    { numerator: 3, denominator: 4 },
    { numerator: 6, denominator: 8 }
  ]) {
    for (const layer of ['numbered', 'tab'] as const) {
      it.each([1, 2])(
        `${signature.numerator}/${signature.denominator} ${layer}固定seed=%s连续三轮遍历模板并保存，内容、语义和另一层保持`,
        (seed) => {
          const { document, target, measure, track } = fixture()
          measure.timeSignature = signature
          const count = signature.denominator === 8 ? 2 : signature.numerator
          const beatTicks = signature.denominator === 8 ? Q * 1.5 : Q
          const r = rhythm('quarter', signature.denominator === 8 ? 1 : 0)
          measure.numberedVoice.events = Array.from({ length: count }, (_, i) =>
            event(
              `content-${i}`,
              i * beatTicks,
              r,
              i === 1
                ? 'gap'
                : (['notes', 'gap', 'rest', 'continuation'] as const)[
                    (i + seed) % 4
                  ]!,
              [String(seed + 1)]
            )
          )
          measure.beats = Array.from({ length: count }, (_, i) =>
            i === 1
              ? beat(`tab-${i}`, i * beatTicks, r)
              : i === seed
                ? { ...beat(`tab-${i}`, i * beatTicks, r), kind: 'rest' }
                : beat(`tab-${i}`, i * beatTicks, r, [seed, i])
          )
          measure.lyrics = ([1, 2, 3, 4] as const).map((verse) => ({
            id: `verse-${verse}`,
            eventId: 'content-1',
            verse,
            text: `词${verse}`
          }))
          measure.chordSymbols = [
            {
              id: 'anchored-chord',
              beatId: 'tab-1',
              display: 'name',
              chord: { name: 'C', diagram: null }
            }
          ]
          expect(validateDocumentSemantics(document)).toEqual({ ok: true })
          const original = structuredClone(measure)
          const t = { ...target, layer, endTick: count * beatTicks }
          let current = document
          // 固定两种内容种子，轮换模板顺序；不依赖随机数或复制planner算法。
          const templates = getRhythmPatternTemplates(signature)
          for (let round = 0; round < 3; round++) {
            const order =
              round % 2
                ? [...templates].reverse()
                : [...templates.slice(seed), ...templates.slice(0, seed)]
            for (const template of order) {
              const before = current
              const result = commit(before, t, template.id)
              expect(result.document.documentRevision).toBe(
                before.documentRevision + (result.changed ? 1 : 0)
              )
              const next = result.document.score.tracks[0]!.measures[0]!
              expect(next.lyrics).toEqual(original.lyrics)
              expect(next.chordSymbols).toEqual(original.chordSymbols)
              if (layer === 'numbered') {
                expect(next.beats).toEqual(original.beats)
                expect(
                  next.numberedVoice.events
                    .filter((e) => e.kind !== 'gap' || e.id === 'content-1')
                    .map(({ id, kind, items }) => ({ id, kind, items }))
                ).toEqual(
                  original.numberedVoice.events
                    .filter((e) => e.kind !== 'gap' || e.id === 'content-1')
                    .map(({ id, kind, items }) => ({ id, kind, items }))
                )
              } else {
                expect(next.numberedVoice).toEqual(original.numberedVoice)
                expect(
                  next.beats
                    .filter(
                      (b) =>
                        b.notes.length || b.kind === 'rest' || b.id === 'tab-1'
                    )
                    .map(({ id, kind, notes }) => ({ id, kind, notes }))
                ).toEqual(
                  original.beats.map(({ id, kind, notes }) => ({
                    id,
                    kind,
                    notes
                  }))
                )
              }
              const loaded = loadDocument(JSON.stringify(result.document))
              if (!loaded.ok) throw new Error(loaded.errors.join('、'))
              expect(LXMDocumentSchema.safeParse(loaded.document).success).toBe(
                true
              )
              expect(validateDocumentSemantics(loaded.document)).toEqual({
                ok: true
              })
              expect(loaded.document.score.tracks[0]!.techniques).toEqual(
                track.techniques
              )
              expect(loaded.document.score.tracks[0]!.numberedMarks).toEqual(
                track.numberedMarks
              )
              current = loaded.document
              expect(commit(current, t, template.id)).toMatchObject({
                changed: false,
                document: current
              })
            }
          }
        }
      )
    }
  }
})
