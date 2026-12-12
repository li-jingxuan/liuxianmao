import type { ToolNavigation } from '../tools/editor-tool-catalog'
import type { MeasureToolTarget } from '../tools/editor-tool-actions'
import type {
  ILXMDocument,
  ILXMTabCellReference,
  ILXMTabCellSelection,
  ILXMLyricVerse,
  MusicTextRange
} from '@liuxianmao/lxm-editor'
import type { ChordDraft } from '../chords/ChordEditor'
import {
  createNumberedMeasureRhythmContext,
  parseLyricSequence,
  planLyricSequence,
  resolveLyricPosition
} from '@liuxianmao/lxm-editor'
import { resolveNumberedEditorTarget } from '../numbered/numbered-editor-target'
import { sameMusicTextTarget } from './music-text-hover'

// 换行只分词，沿用连续录入的拍点映射和单词校验。
export const parseLyricDraftSequence = (text: string) =>
  parseLyricSequence(text.replace(/[\r\n\u2028\u2029]/gu, ' '))

export type MusicTextTarget =
  | (ILXMTabCellReference & {
      kind: 'chord'
      verse?: ILXMLyricVerse
      eventId?: never
      itemId?: never
      tick?: never
      endTick?: never
    })
  | {
      kind: 'lyric'
      trackId: string
      measureId: string
      eventId?: string
      verse?: ILXMLyricVerse
      string?: number
      beatId?: never
      itemId?: never
      tick?: number
      endTick?: number
    }
  | {
      kind: 'numbered'
      trackId: string
      measureId: string
      eventId?: string
      itemId?: string
      tick?: number
      endTick?: number
      beatId?: string
      string?: number
      verse?: never
    }
export interface MusicTextDraft {
  target: Extract<MusicTextTarget, { kind: 'lyric' | 'chord' }>
  text: string
  chord: ChordDraft
  lyricMode: 'single' | 'sequence'
  allowOverwrite: boolean
  initial: string
}
export type SidebarTab = 'score' | 'lyric' | 'chord' | 'numbered'
/** 弦号可以不同；只有同一轨道、小节、拍的选区才能绑定一个和弦。 */
export const selectedChordTarget = (
  document: ILXMDocument | null,
  selection: ILXMTabCellSelection | null
): Extract<MusicTextTarget, { kind: 'chord' }> | null => {
  if (!selection) return null
  const { anchor, focus } = selection
  if (
    anchor.trackId !== focus.trackId ||
    anchor.measureId !== focus.measureId ||
    anchor.beatId !== focus.beatId
  )
    return null
  const target = normalizeMusicTextTarget(document, { ...focus, kind: 'chord' })
  return target?.kind === 'chord' ? target : null
}
export type SidebarAction =
  | {
      type: 'tool'
      kind: 'score'
      destination: ToolNavigation
      target?: MeasureToolTarget
      sessionId: number
      sessionVersion: number
    }
  | { type: 'numberedMode'; mode: 'single' | 'sequence' }
  | {
      type: 'selection'
      selection: ILXMTabCellSelection | null
      techniqueId?: string
      /** 属性草稿延迟确认时，也保留当次 Alt 点击所选的精确起音。 */
      traversalIds?: readonly string[]
      /** 扫弦或琶音可从标记下的弦格开始拖选。 */
      dragAnchor?: ILXMTabCellReference
      /** 连音标注的一键整组选区不随本次指针移动改变。 */
      startDrag?: false
    }
  | { type: 'mode'; mode: MusicTextDraft['lyricMode'] }
  | { type: 'range'; range: MusicTextRange }
  | { type: 'close' }
  | {
      type: 'target'
      target: MusicTextTarget
      focus?: 'score' | 'input'
      numberedMarkId?: string
    }
  | {
      type: 'tab'
      kind: SidebarTab
      focus?: 'main' | 'paragraph'
      propertyTab?: 'selection' | 'paragraph' | 'chord' | 'song'
    }

/** 只比较正在编辑的字段；谱面弦号不改变音乐文本的业务目标。 */
export const musicTextDraftValue = (
  draft: Omit<MusicTextDraft, 'initial'>
): string =>
  JSON.stringify(
    draft.target.kind === 'lyric'
      ? {
          text: draft.text,
          mode: draft.lyricMode,
          allowOverwrite: draft.allowOverwrite
        }
      : draft.chord
  )

/** 对应当前输入实际会使用的位置和原词；首 ID/文字不变也可能发生中间插位。 */
export const lyricDraftMappingDependency = (
  document: ILXMDocument | null,
  draft: Pick<
    MusicTextDraft,
    'target' | 'text' | 'lyricMode' | 'allowOverwrite'
  >
): string => {
  if (!document || draft.target.kind !== 'lyric') return ''
  const target = { ...draft.target, verse: draft.target.verse ?? 1 }
  const track = document.score.tracks.find((item) => item.id === target.trackId)
  const measures = new Map(
    track?.measures.map((measure, index) => [measure.id, { measure, index }])
  )
  const parsed = parseLyricDraftSequence(draft.text)
  const targets =
    draft.lyricMode === 'sequence'
      ? planLyricSequence(
          document,
          target,
          parsed.ok ? parsed.items : [{ kind: 'clear' }],
          true
        ).rows.map((row) => row.target)
      : [target]
  return JSON.stringify({
    trackId: target.trackId,
    verse: target.verse,
    mode: draft.lyricMode,
    positions: targets.map((item) => {
      if (!item) return null
      const entry = measures.get(item.measureId)
      if (!track || !entry) return null
      const { measure, index } = entry
      const position = resolveLyricPosition(
        measure,
        item,
        createNumberedMeasureRhythmContext(track, index)
      )
      if (!position) return null
      return {
        measureId: item.measureId,
        eventId: position.eventId,
        // 单点仍跟随存活事件；连续输入必须核对完整有序时间映射。
        ...(draft.lyricMode === 'sequence'
          ? { tick: position.tick, endTick: position.endTick }
          : {}),
        previous:
          measure.lyrics.find(
            (lyric) =>
              lyric.eventId === position.eventId && lyric.verse === target.verse
          )?.text ?? null
      }
    })
  })
}

/** 仅规范化业务身份，不读取或重置正在输入的值。 */
export const normalizeMusicTextTarget = (
  document: ILXMDocument | null,
  target: MusicTextTarget
): MusicTextTarget | null => {
  if (!document) return null
  const track = document.score.tracks.find(
    (track) => track.id === target.trackId
  )
  if (!track) return null
  const measureIndex = track.measures.findIndex(
    (item) => item.id === target.measureId
  )
  const measure = track.measures[measureIndex]
  if (!measure) return null
  const base = { trackId: target.trackId, measureId: target.measureId }
  if (target.kind === 'numbered') {
    const resolved = resolveNumberedEditorTarget(document, target)
    if (!resolved) return null
    return resolved.kind === 'numberedEvent'
      ? {
          ...base,
          kind: 'numbered',
          eventId: resolved.eventId,
          itemId: resolved.itemId
        }
      : {
          ...base,
          kind: 'numbered',
          tick: resolved.tick,
          endTick: resolved.endTick
        }
  }
  if (target.kind === 'chord')
    return measure.beats.some((beat) => beat.id === target.beatId)
      ? { ...base, kind: 'chord', beatId: target.beatId, string: 1 }
      : null
  const position = resolveLyricPosition(
    measure,
    target,
    createNumberedMeasureRhythmContext(track, measureIndex)
  )
  if (!position) return null
  return position.eventId
    ? {
        ...base,
        kind: 'lyric',
        eventId: position.eventId,
        verse: target.verse ?? 1
      }
    : {
        ...base,
        kind: 'lyric',
        tick: position.tick,
        endTick: position.endTick,
        verse: target.verse ?? 1
      }
}

/** 重复激活保留当前输入；离开和弦、歌词或简谱时直接丢弃未应用修改。 */
export const resolveSidebarRequest = (
  draft: MusicTextDraft | null,
  action: SidebarAction,
  guards: {
    numberedTarget?: MusicTextTarget | null
    numberedDirty?: boolean
    settingsDirty?: boolean
    visibleTaskChanged?: boolean
  } = {}
): 'ignore' | 'confirm' | 'execute' => {
  // 仅相同文字业务对象可重复激活，不以 TAB 拍合并不同目标。
  const current = draft?.target ?? guards.numberedTarget
  if (current && action.type === 'target') {
    if (sameMusicTextTarget(current, action.target)) return 'ignore'
  }
  if (draft && action.type === 'mode' && action.mode === draft.lyricMode)
    return 'ignore'
  if (
    draft &&
    action.type === 'tab' &&
    action.kind === draft.target.kind &&
    !guards.visibleTaskChanged
  )
    return 'ignore'
  if (current && !guards.settingsDirty) return 'execute'
  return (draft && musicTextDraftValue(draft) !== draft.initial) ||
    guards.numberedDirty ||
    guards.settingsDirty
    ? 'confirm'
    : 'execute'
}

/** 每次从当前快照读取独立值对象，歌词只按事件读取，TAB 选区不改变起点。 */
export const readMusicTextDraft = (
  document: ILXMDocument | null,
  target: MusicTextTarget,
  lyricMode: MusicTextDraft['lyricMode'] = 'sequence',
  selection?: ILXMTabCellSelection | null
): MusicTextDraft | null => {
  void selection
  const track = document?.score.tracks.find((t) => t.id === target.trackId)
  if (target.kind === 'numbered' || !track) return null
  const measureIndex = track.measures.findIndex(
    (m) => m.id === target.measureId
  )
  const measure = track.measures[measureIndex]
  if (!measure) return null
  const verse = target.verse ?? 1
  // 歌词随简谱实际时值，次小节被跨线持续占据的部分不属于可录入的空位。
  const position =
    target.kind === 'lyric'
      ? resolveLyricPosition(
          measure,
          target,
          createNumberedMeasureRhythmContext(track, measureIndex)
        )
      : undefined
  if (
    target.kind === 'lyric'
      ? !position
      : !measure.beats.some((beat) => beat.id === target.beatId)
  )
    return null
  if (target.kind === 'lyric' && position?.eventId)
    target = {
      ...target,
      eventId: position.eventId,
      tick: undefined,
      endTick: undefined
    }
  const lyric = measure.lyrics.find(
    (l) => l.eventId === target.eventId && l.verse === verse
  )
  const chord = measure.chordSymbols.find((c) => c.beatId === target.beatId)
  const value = {
    target: {
      ...target,
      verse
    },
    lyricMode,
    allowOverwrite: target.kind === 'lyric',
    text: lyric?.text ?? '',
    chord: chord
      ? structuredClone({ display: chord.display, chord: chord.chord })
      : { display: 'name' as const, chord: { name: '', diagram: null } }
  }
  return { ...value, initial: musicTextDraftValue(value) }
}
