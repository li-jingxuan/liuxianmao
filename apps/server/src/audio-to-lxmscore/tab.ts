/**
 * 分层编谱（layered-1 / layered-2）。旧版把相同的 1 条旋律同时写进 TAB 与简谱，因而每次
 * 换和弦都可能把人声拆成两片。本模块只共用小节容量和原音时间轴；人声与吉他
 * 独立落拍。tab-grid.ts 决定时间，tab-backing.ts 选择指法和伴奏，tab-review.ts
 * 对照冻结证据检查简谱，structure.ts 核对遍次。本文件负责绑定、写入及实际播放计划校验。
 *
 * 使用已有单吉他轨格式。编辑器能编辑两个节奏层，但播放器只读取吉他拍；
 * 人声只作对唱用简谱和唱词，不能通过额外写一遍同音 TAB 来伪造合听。
 */
import {
  audioNumberedToken,
  createPlaybackPlan,
  createTuningPreset,
  CURRENT_SCHEMA_VERSION,
  decodeScoreFile,
  LXM_KEY_SIGNATURES,
  normalizeAudioHarmony,
  SCORE_DOCUMENT_SCHEMA,
  serializeScoreFile,
  STANDARD_GUITAR_TUNING,
  type AudioBinding,
  type AudioIssue,
  type ILXMDocument,
  type ILXMMeasure,
  type ILXMTrack
} from '@liuxianmao/lxm-editor'
import type { LayerAnalysis, LayerResult } from './integration-contract.ts'
import { backing, chooseCapo, finger, guitarIssue } from './tab-backing.ts'
import { balanceTabCharts } from './tab-charts.ts'
import { spell, tabGrid, type TabGrid, type TimedNote } from './tab-grid.ts'
import { lyricSchedule, verifyVocals } from './tab-review.ts'
import {
  foldStructure,
  reviewStructure,
  type StructuredScore
} from './structure.ts'
import { verifyWrittenStructure } from './structure-verify.ts'
import { attachTechniques, type GuitarEndpoint } from './tab-techniques.ts'

export { tabPulseFrames } from './tab-grid.ts'

/** 将声部投影到同一小节的独立时间轴。只切本声部起止和小节线，和声/扫弦
 * 的节奏不参与人声拆分。真实休止与来源不确定的空白分别表示为 rest 和 gap。 */
function writeVocals(
  track: ILXMTrack,
  grid: TabGrid,
  lyrics: ReadonlyMap<number, string>,
  issues: AudioIssue[],
  one: number,
  bindings: AudioBinding[]
) {
  const gaps = issues
    .filter((q) => q.kind === 'gap')
    .map((q) => ({
      start: grid.tick(q.startFrame),
      end: grid.tick(q.endFrame)
    }))
  let previous: AudioBinding | undefined
  for (const [i, bar] of grid.bars.entries()) {
    const measure = track.measures[i]
    const notes = grid.lead.filter(
      (n) => n.start < bar.end && n.end > bar.start
    )
    const points = breaks(bar, [...notes, ...gaps], [...lyrics.keys()])
    for (const [j, t] of points.entries()) {
      if (t === bar.end) break
      const note = notes.find((n) => n.start <= t && t < n.end)
      for (const part of spell(t - bar.start, points[j + 1] - bar.start)) {
        const id = `${measure.id}v${part.tick}`
        const event = { ...part, id }
        const itemId = `${id}i`
        if (!note) {
          measure.numberedVoice.events.push(
            gaps.some((g) => g.start <= t && t < g.end)
              ? { ...event, kind: 'gap', items: [] }
              : { ...event, kind: 'rest', items: [{ id: itemId, token: '0' }] }
          )
          continue
        }
        measure.numberedVoice.events.push({
          ...event,
          kind: 'notes',
          items: [
            { id: itemId, token: audioNumberedToken(note.soundingMidi, one) }
          ]
        })
        const text = lyrics.get(bar.start + part.tick)
        if (previous?.noteId === note.noteId) {
          track.numberedMarks.push({
            id: `${id}t`,
            type: 'tie',
            fromItemId: previous.numberedItemId!,
            toItemId: itemId
          })
        }
        // 时间证据允许给延音的后片另写字。仍然使用同一源音 ID 与延音线，
        // 不把字音边界提升为新的旋律或吉他起音。
        if (text) {
          measure.lyrics.push({ id: `${id}l`, eventId: id, verse: 1, text })
        }
        previous = {
          noteId: note.noteId,
          measure: i + 1,
          tick: part.tick,
          tabNoteId: '',
          numberedItemId: itemId
        }
        bindings.push(previous)
      }
    }
  }
}

function breaks(
  bar: { start: number; end: number },
  spans: { start: number; end: number }[],
  extra: number[] = []
) {
  return [
    ...new Set([
      bar.start,
      bar.end,
      ...extra,
      ...spans.flatMap((s) => [s.start, s.end])
    ])
  ]
    .filter((t) => t >= bar.start && t <= bar.end)
    .sort((a, b) => a - b)
}

/** 器乐实音优先于伴奏模板。X 从正在生效的指型图反解，相同弦品才可替代实音；
 * 遇到高把位填花、跨节延音、换和弦时保留数字品位和同弦延音线，不把该音再扫一遍。 */
function writeGuitar(
  track: ILXMTrack,
  grid: TabGrid,
  analysis: LayerAnalysis,
  bindings: AudioBinding[],
  sparse: boolean,
  legacy: boolean,
  issues: AudioIssue[]
) {
  const { attacks, symbols, chords, plucks } = backing(
    analysis,
    grid,
    track.capo,
    sparse,
    legacy,
    issues
  )
  const positions = new Map<TimedNote, ReturnType<typeof finger>>()
  for (const note of grid.instruments) {
    const shape = chords.find(
      (c) => c.start <= note.start && note.start < c.end
    )?.shape
    positions.set(note, finger(note.soundingMidi, track.capo, shape))
  }
  // 层间有可能听到同一个实音，不重复拨弦。同一时刻的其他独立起音另选可兼容的
  // 弦位，整段持续期间均预留该弦，避免在换和声时被一个叉头提前截断。
  type Held = {
    startFrame: number
    endFrame: number
    start: number
    end: number
    string: number
    fret: number
    lastId?: string
  }
  const held: Held[] = []
  for (const pluck of plucks) {
    const overlap = (v: { start: number; end: number }) =>
      v.start < pluck.end && pluck.start < v.end
    const simultaneous = grid.instruments.filter(overlap)
    if (
      simultaneous.some(
        (n) =>
          n.start === pluck.start &&
          n.end === pluck.end &&
          n.soundingMidi === pluck.midi
      )
    )
      continue
    const occupied = [
      ...simultaneous.map((n) => positions.get(n)!),
      ...held.filter(overlap)
    ]
    const shape = chords.find(
      (c) => c.start <= pluck.start && pluck.start < c.end
    )?.shape
    held.push({ ...pluck, ...finger(pluck.midi, track.capo, shape, occupied) })
  }
  const evidence = legacy ? [] : (analysis.performance.techniques ?? [])
  const endpoints: GuitarEndpoint[] = []
  let previous: AudioBinding | undefined
  let backed = 0
  for (const [i, bar] of grid.bars.entries()) {
    const measure = track.measures[i]
    const notes = grid.instruments.filter(
      (n) => n.start < bar.end && n.end > bar.start
    )
    const localPlucks = held.filter(
      (n) => n.start < bar.end && n.end > bar.start
    )
    const points = breaks(
      bar,
      [...notes, ...localPlucks],
      [
        ...symbols.keys(),
        ...attacks.keys(),
        ...[...attacks.values()].map((a) => a.end)
      ]
    )
    for (const [j, t] of points.entries()) {
      if (t === bar.end) break
      const instrument = notes.find((n) => n.start <= t && t < n.end)
      const parts = spell(t - bar.start, points[j + 1] - bar.start, !legacy)
      for (const part of parts) {
        const at = part.tick + bar.start
        const id = `${measure.id}b${part.tick}`
        const chord = symbols.get(at)
        if (chord)
          measure.chordSymbols.push({
            id: `${id}c`,
            beatId: id,
            display: chord.diagram ? 'nameAndDiagram' : 'name',
            chord
          })
        const attack = attacks.get(at)
        const frets = attack?.shape?.diagram?.strings.filter(
          (s) => typeof s.fret === 'number'
        )
        const played: ILXMMeasure['beats'][number]['notes'] = []
        // 一个原音恰好占完整一拍才可直接加技巧。跨和弦、跨节或分成多段的
        // 延音仍由原来的连线控制，避免把整音技巧错误缩短到第一片。
        const complete = (n: { start: number; end: number }) =>
          n.start === at && n.end === points[j + 1] && parts.length === 1
        if (instrument) {
          const { string, fret } = positions.get(instrument)!
          const tabNoteId = `${id}i`
          const eligible = evidence.length && complete(instrument)
          if (eligible)
            endpoints.push({
              startFrame: instrument.startFrame,
              endFrame: instrument.endFrame,
              noteId: tabNoteId,
              beatId: id,
              string,
              fret,
              instrumental: true
            })
          const cross =
            !(
              eligible &&
              evidence.some(
                (e) =>
                  e.startFrame === instrument.startFrame ||
                  e.endFrame === instrument.endFrame
              )
            ) &&
            instrument.start === at &&
            instrument.end === points[j + 1] &&
            !part.rhythm.dots &&
            part.rhythm.base === 'eighth' &&
            frets?.some((s) => s.string === string && s.fret === fret)
          played.push({ id: tabNoteId, string, fret: cross ? 'x' : fret })
          if (previous?.noteId === instrument.noteId)
            track.techniques.push({
              id: `${id}t`,
              type: 'tie',
              fromNoteId: previous.tabNoteId,
              toNoteId: tabNoteId
            })
          previous = {
            noteId: instrument.noteId,
            measure: i + 1,
            tick: part.tick,
            tabNoteId
          }
          bindings.push(previous)
        }
        for (const pluck of localPlucks) {
          if (pluck.start > at || pluck.end <= at) continue
          const noteId = `${id}p${pluck.string}`
          if (evidence.length && complete(pluck))
            endpoints.push({
              startFrame: pluck.startFrame,
              endFrame: pluck.endFrame,
              noteId,
              beatId: id,
              string: pluck.string,
              fret: pluck.fret,
              instrumental: false
            })
          played.push({ id: noteId, string: pluck.string, fret: pluck.fret })
          if (pluck.lastId)
            track.techniques.push({
              id: `${noteId}t`,
              type: 'tie',
              fromNoteId: pluck.lastId,
              toNoteId: noteId
            })
          else backed++
          pluck.lastId = noteId
        }
        if (attack?.direction && frets && played.length && attack.direct) {
          // 显式单次扫弦与填花共拍时，空拍扫弦不能自动取和弦图。选择不碰
          // 已占弦、左手可兼顾的最长连续弦组；逐弦写出 X，再仅对该组施加
          // 扫弦。外侧器乐音保留原始起点，不承受扫弦产生的毫秒级错位。
          const available = frets.filter((s) => {
            const fret = s.fret
            return (
              typeof fret === 'number' &&
              played.every(
                (n) =>
                  n.string !== s.string &&
                  (typeof n.fret !== 'number' ||
                    !fret ||
                    !n.fret ||
                    Math.abs(n.fret - fret) <= 3)
              )
            )
          })
          const groups: (typeof available)[] = []
          for (const s of available) {
            const group = groups.at(-1)
            if (!group || group.at(-1)!.string + 1 !== s.string)
              groups.push([s])
            else group.push(s)
          }
          const group = groups.sort((a, b) => b.length - a.length)[0]
          if (group && group.length >= 2) {
            for (const s of group)
              played.push({
                id: `${id}x${s.string}`,
                string: s.string,
                fret: 'x'
              })
            track.techniques.push({
              id: `${id}s`,
              type: 'strum',
              beatId: id,
              minString: group[0].string,
              maxString: group.at(-1)!.string,
              stroke: attack.direction
            })
            backed++
          } else
            guitarIssue(
              issues,
              attack.direct,
              '实录扫弦与器乐填花同拍，缺少可同时弹奏的连续弦组。'
            )
        } else if (attack?.direction && frets && !played.length) {
          // 编辑器原生“无品位扫弦”使用空拍 + 技巧；播放从该拍的图中依方向逐弦取音。
          // 不能同时补写显式叉头，否则渲染、编辑的语义就变成逐弦输入。
          track.techniques.push({
            id: `${id}s`,
            type: 'strum',
            beatId: id,
            minString: frets[0].string,
            maxString: frets.at(-1)!.string,
            stroke: attack.direction
          })
          backed++
        } else if (attack?.string && frets) {
          const selected = frets.find((s) => s.string === attack.string)
          const fret = selected?.fret
          if (
            selected &&
            typeof fret === 'number' &&
            played.every(
              (other) =>
                other.string !== selected.string &&
                typeof other.fret === 'number' &&
                (!fret || !other.fret || Math.abs(other.fret - fret) <= 3)
            )
          ) {
            played.push({ id: `${id}a`, string: selected.string, fret: 'x' })
            backed++
          }
        }
        measure.beats.push({
          ...part,
          id,
          kind: played.length ? 'notes' : 'rest',
          notes: played
        })
      }
    }
  }
  if (!backed) throw new Error('伴奏证据不足，无法生成可响的弹唱编配。')
  attachTechniques(track, endpoints, evidence, issues)
}

/** 只验证实际能听到的 TAB，简谱由独立的来源绑定核对。逐根弦对照播放计划，
 * 不依赖“没有 warning”来推断叉头可响：指型中的禁弹弦在播放时会被静默跳过。 */
function verifyPlayback(
  document: ILXMDocument,
  grid: TabGrid,
  bindings: AudioBinding[]
) {
  const plan = createPlaybackPlan(document)
  const [track] = document.score.tracks
  if (
    plan.durationTicks !== grid.total ||
    plan.visits.length !== grid.bars.length ||
    plan.warnings.length ||
    plan.jumpIssue ||
    plan.repeatEndingIssue ||
    plan.visits.some(
      (v, i) =>
        v.measureId !== track.measures[i].id ||
        v.startTick !== grid.bars[i].start ||
        v.endTick !== grid.bars[i].end
    )
  )
    throw new Error('分层谱播放路线与原音不一致。')
  const sounds = new Map<string, (typeof plan.sounds)[number][]>()
  for (const sound of plan.sounds) {
    const group = sounds.get(sound.beatId) ?? []
    group.push(sound)
    sounds.set(sound.beatId, group)
  }
  const tied = new Set(
    track.techniques.flatMap((t) =>
      t.type === 'tie' || t.type === 'slideUp' || t.type === 'slideDown'
        ? [t.toNoteId]
        : []
    )
  )
  const sweeps = new Map(
    track.techniques.flatMap((t) =>
      t.type === 'strum' ? [[t.beatId, t] as const] : []
    )
  )
  let diagram: ILXMMeasure['chordSymbols'][number]['chord']['diagram'] = null
  for (const measure of track.measures) {
    for (const beat of measure.beats) {
      const symbol = measure.chordSymbols.find((c) => c.beatId === beat.id)
      if (symbol) diagram = symbol.chord.diagram
      const sweep = sweeps.get(beat.id)
      const expected =
        sweep && !beat.notes.length
          ? diagram?.strings
              .filter(
                (s) =>
                  s.string >= sweep.minString &&
                  s.string <= sweep.maxString &&
                  typeof s.fret === 'number'
              )
              .sort((a, b) => a.string - b.string)
          : beat.notes
              .filter((n) => !tied.has(n.id))
              .sort((a, b) => a.string - b.string)
      // 同时拨弦的数组顺序是录入顺序，无演奏语义；只有扫弦要求严格按实际先后到达。
      const heard = sounds.get(beat.id) ?? []
      if (sweep) {
        const swept = heard.filter(
          (s) => s.string >= sweep.minString && s.string <= sweep.maxString
        )
        if (
          swept.length < 2 ||
          swept.some(
            (s, i) =>
              !s.techniques.includes('strum') ||
              (i > 0 &&
                (s.startTick <= swept[i - 1].startTick ||
                  s.string > swept[i - 1].string !== (sweep.stroke === 'up')))
          )
        )
          throw new Error('扫弦方向或连续弦组与播放不一致。')
      }
      heard.sort((a, b) => a.string - b.string)
      if (
        !expected ||
        expected.length !== heard.length ||
        (sweep && heard.length < 2) ||
        expected.some((n, i) => {
          const fret =
            n.fret === 'x'
              ? diagram?.strings.find((s) => s.string === n.string)?.fret
              : n.fret
          return (
            typeof fret !== 'number' ||
            n.string !== heard[i].string ||
            heard[i].midi !==
              STANDARD_GUITAR_TUNING[n.string - 1].midi + track.capo + fret
          )
        })
      )
        throw new Error('伴奏的弦品或扫弦顺序与播放不一致。')
    }
  }
  const byId = new Map(plan.sounds.map((s) => [s.noteId, s]))
  // 滑音的目标音只在连续音高曲线中出现；击勾弦则必须保留目标起音。
  // 对实际播放结果核弦、核目标实响，不能只凭谱上存在技巧对象判断成功。
  const notes = new Map(
    track.measures.flatMap((m) =>
      m.beats.flatMap((b) => b.notes.map((n) => [n.id, n] as const))
    )
  )
  for (const t of track.techniques) {
    if (t.type === 'slideUp' || t.type === 'slideDown') {
      const sound = byId.get(t.fromNoteId),
        target = notes.get(t.toNoteId)
      if (
        !sound?.techniques.includes(t.type) ||
        typeof target?.fret !== 'number' ||
        sound.targetMidi !==
          STANDARD_GUITAR_TUNING[target.string - 1].midi +
            track.capo +
            target.fret
      )
        throw new Error('滑音未到达目标实音。')
    } else if (t.type === 'hammerOn' || t.type === 'pullOff') {
      if (byId.get(t.toNoteId)?.attack !== t.type)
        throw new Error('击勾弦起音不一致。')
    } else if (t.type === 'bend' || t.type === 'naturalHarmonic') {
      const sound = byId.get(t.fromNoteId)
      if (
        !sound?.techniques.includes(t.type) ||
        (t.type === 'bend' && sound.targetMidi !== sound.midi + t.semitones)
      )
        throw new Error('推弦或泛音发声不一致。')
    } else if (
      t.type === 'palmMute' &&
      !sounds.get(t.fromBeatId)?.some((s) => s.techniques.includes('palmMute'))
    )
      throw new Error('掌根闷音未生效。')
  }
  const first = new Map([...bindings].reverse().map((b) => [b.noteId, b]))
  for (const note of grid.instruments) {
    const sound = byId.get(first.get(note.noteId)?.tabNoteId ?? '')
    if (
      !sound ||
      sound.startTick !== note.start ||
      sound.endTick !== note.end ||
      sound.midi !== note.soundingMidi
    )
      throw new Error('器乐起音或延音未能还原。')
  }
}

/** 入口只接收已经授权的分层证据。编配层复用项目和弦库、单轨格式、编辑器回读
 * 与播放，不修改旧旋律编谱器。相似旋律、同名段落不能证明反复、房子或 D.S.；
 * 当前证据没有逐遍跳转目标，故保留录音顺序，所有歌词按本次起音独立绑定。 */
function draftLayeredScore(
  source: LayerAnalysis,
  inputIssues: AudioIssue[],
  sparse: boolean,
  legacy: boolean
) {
  const normalized = normalizeAudioHarmony(source, inputIssues)
  const analysis = { ...normalized.analysis, performance: source.performance }
  const issues = [...normalized.issues]
  const one = analysis.keyRegions[0]?.oneMidi
  if (
    analysis.schemaVersion !== 1 ||
    !Number.isInteger(one) ||
    one < 0 ||
    one > 127
  )
    throw new Error('分层谱缺少调性。')
  const grid = tabGrid(analysis, legacy)
  const { capo, key } = chooseCapo(analysis, grid, one)
  const track: ILXMTrack = {
    id: 'guitar',
    name: '吉他',
    instrument: 'guitar',
    capo,
    tuning: createTuningPreset('standard'),
    startBarline: 'none',
    techniques: [],
    numberedMarks: [],
    measures: []
  }
  let lastRole = ''
  for (const bar of grid.bars) {
    const [numerator, denominator] = bar.meter
    const duration = bar.end - bar.start
    const capacity = (3840 * numerator) / denominator
    if (duration > capacity || duration <= 0) throw new Error('无效小节容量。')
    const m: ILXMMeasure = {
      id: `m${bar.measure}`,
      timeSignature: { numerator, denominator },
      barline: bar.end === grid.total ? 'final' : 'single',
      chordSymbols: [],
      lyrics: [],
      beats: [],
      tuplets: [],
      numberedVoice: { events: [], tuplets: [] }
    }
    if (duration < capacity) m.actualDurationTicks = duration
    const section = analysis.sections.find(
      (s) =>
        s.startFrame >= bar.frame &&
        s.startFrame < bar.endFrame &&
        !['rest', 'silence', 'unknown'].includes(s.role) &&
        s.role !== lastRole
    )
    if (section) {
      m.sectionLabel = section.label
      lastRole = section.role
    }
    track.measures.push(m)
  }
  const bindings: AudioBinding[] = []
  const lyrics = lyricSchedule(analysis, grid, legacy)
  writeVocals(track, grid, lyrics, issues, one, bindings)
  writeGuitar(track, grid, analysis, bindings, sparse, legacy, issues)
  bindings.sort((a, b) => a.measure - b.measure || a.tick - b.tick)
  const document: ILXMDocument = {
    schema: SCORE_DOCUMENT_SCHEMA,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    documentRevision: 1,
    score: {
      id: 'audio-layered',
      title: '听歌扒谱 · 弹唱编配',
      arranger: `六线猫 AI · ${key} 指法`,
      keySignature: LXM_KEY_SIGNATURES[one % 12],
      tempoBpm: grid.bpm,
      meta: {},
      tracks: [track]
    }
  }
  return { document, grid, bindings, analysis, issues, lyrics }
}

export function compileLayeredScore(
  source: LayerAnalysis,
  inputIssues: AudioIssue[],
  version: LayerResult['compilerVersion'] = source.performance.revision === 2
    ? 'layered-2'
    : 'layered-1'
): LayerResult {
  // 版本属于冻结证据，不能用请求参数覆盖。未标记的历史答复只能走一期；
  // 未知版本也不能悄悄按旧稿发布。音高修订由集成层先投影到传入的副本。
  const { revision } = source.performance
  if (!(
    (revision === undefined &&
      version === 'layered-1' &&
      source.performance.pitch === undefined &&
      !source.performance.alignments?.some(
        (a) => a.lyricUnits !== undefined
      )) ||
    (revision === 2 && version === 'layered-2')
  ))
    throw new Error('分层编谱版本与识别证据不匹配。')
  return compileVersion(source, inputIssues, false)
}

/** 折叠会改变自动换行。仅对已经隐藏部分指型的长谱尝试按新行重新选图。
 * 不直接修改已验证的书写稿：小节重复快照的显示必须与源节相同，序列化、
 * 重开、展开或映射任一失败，都回用原折叠文件，避免破坏反复语义。 */
function writtenText(
  linear: ILXMDocument,
  folded: StructuredScore,
  grid: TabGrid,
  bindings: AudioBinding[]
) {
  const { document, baseLxmText, structureVisits } = folded
  const sparse = document.score.tracks[0].measures.some((m) =>
    m.chordSymbols.some((c) => c.chord.diagram && c.display === 'name')
  )
  if (!sparse) return baseLxmText
  const file = balanceTabCharts(structuredClone(document))
  if (!file.ok || file.text === baseLxmText) return baseLxmText
  const opened = decodeScoreFile(new TextEncoder().encode(file.text))
  if (!opened.ok) return baseLxmText
  const checked = verifyWrittenStructure(
    linear,
    opened.document,
    structureVisits.map((v) => v.measureId),
    grid,
    bindings
  )
  if (
    !checked ||
    JSON.stringify(checked.structureVisits) !==
      JSON.stringify(structureVisits) ||
    JSON.stringify(checked.bindings) !== JSON.stringify(folded.bindings)
  )
    return baseLxmText
  return file.text
}

/** layered-1 的早期试编稿已经可能保存在任务目录。兼容路径仅供取件复算：
 * 必须与完整的旧版确定性输出相同，不接受只跳过 display 或随意改过的谱。 */
function compileVersion(
  source: LayerAnalysis,
  inputIssues: AudioIssue[],
  legacy: boolean
): LayerResult {
  let draft = draftLayeredScore(source, inputIssues, false, legacy)
  let file = serializeScoreFile(draft.document)
  // 长谱首先精简模板中可选的弱拍加花。仍过大时减少同一指型的重复展示，
  // 不删除和弦快照、来源音、歌词或延音。每次都经过编辑器完整的布局与场景校验，
  // 仅对节点预算重试；文件格式、技巧、引用等其他错误不被转换成简版谱。
  const tooLarge = () =>
    !file.ok && file.errors.some((e) => e.includes('曲谱结构超过'))
  if (tooLarge()) {
    draft = draftLayeredScore(source, inputIssues, true, legacy)
    file = serializeScoreFile(draft.document)
  }
  if (!legacy) file = balanceTabCharts(draft.document, file)
  for (const spacing of legacy ? [4, 12, Infinity] : []) {
    if (!tooLarge()) break
    const last = new Map<string, number>()
    for (const [i, m] of draft.document.score.tracks[0].measures.entries()) {
      if (m.sectionLabel && spacing !== Infinity) last.clear()
      for (const symbol of m.chordSymbols) {
        const { name, diagram } = symbol.chord
        const previous = last.get(name)
        const show =
          diagram && (previous === undefined || i - previous >= spacing)
        symbol.display = show ? 'nameAndDiagram' : 'name'
        if (show) last.set(name, i)
      }
    }
    file = serializeScoreFile(draft.document)
  }
  const { grid, bindings, analysis, issues } = draft
  if (!file.ok) throw new Error(file.errors.join('；'))
  const checked = decodeScoreFile(new TextEncoder().encode(file.text))
  if (!checked.ok) throw new Error(checked.errors.join('；'))
  verifyPlayback(checked.document, grid, bindings)
  const [track] = checked.document.score.tracks
  verifyVocals(track, grid, analysis, bindings, draft.lyrics)
  // 先按录音顺序独立完成两声部的严格回读。只有二期允许从这份已验证
  // 的线性谱尝试折叠；结构层另建书写谱，核对展开后的实际播放、字位和每遍
  // 来源。无解保留整套线性结果，不能只替换文件却留下旧 ID 或推测的访问表。
  reviewStructure(track, grid, issues, analysis)
  const folded =
    analysis.performance.revision === 2
      ? foldStructure(checked.document, grid, bindings, issues, analysis)
      : undefined
  // 识别层只记录可辨的时段及孤立演奏；编配层补充的弦位、扫向和弱拍只能作为
  // 演奏建议。该说明随分析交付，独立导出的文件也通过标题明确“弹唱编配”。
  if (!issues.some((q) => q.id === 'tab-arrangement')) {
    const { startFrame, endFrame } = analysis.source
    issues.push({
      id: 'tab-arrangement',
      kind: 'layer',
      startFrame,
      endFrame,
      reason: analysis.performance.accompaniment.length
        ? '吉他按听辨到的奏法区间、和声及节拍编配，逐弦指法与未标明的扫向为演奏建议；试听仅播放吉他。'
        : '未提供分层奏法，仅按原音脉冲、和声与段落试编，不能作为实录交付。'
    })
  }
  return {
    analysis,
    issues,
    bindings: folded?.bindings ?? bindings,
    baseLxmText: folded
      ? writtenText(checked.document, folded, grid, bindings)
      : file.text,
    ...(folded && { structureVisits: folded.structureVisits }),
    compilerVersion:
      analysis.performance.revision === 2 ? 'layered-2' : 'layered-1'
  }
}

/** 成品从冻结的识别证据重建。比较完整文件和逐片绑定，避免同音错位、歌词被换掉、
 * 空串 TAB 被套到器乐、偷偷加跳转等仅靠音符数量无法发现的错误。 */
export function validateLayeredScore(result: LayerResult): void {
  if (
    result.compilerVersion !== 'layered-1' &&
    result.compilerVersion !== 'layered-2'
  )
    throw new Error('分层编谱版本不匹配。')
  let rebuilt = compileLayeredScore(
    result.analysis,
    result.issues,
    result.compilerVersion
  )
  if (
    result.compilerVersion === 'layered-1' &&
    result.baseLxmText !== rebuilt.baseLxmText &&
    !result.analysis.performance.techniques?.length
  )
    rebuilt = compileVersion(result.analysis, result.issues, true)
  if (
    result.baseLxmText !== rebuilt.baseLxmText ||
    JSON.stringify(result.structureVisits) !==
      JSON.stringify(rebuilt.structureVisits) ||
    JSON.stringify(result.bindings) !== JSON.stringify(rebuilt.bindings)
  )
    throw new Error('分层谱或绑定与原音证据不一致。')
}
