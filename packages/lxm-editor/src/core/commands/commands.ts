import { buildNumberedIndex } from '../numbered/numbered-rhythm'
import {
  replaceMusicTextRange,
  type MusicTextRange
} from '../music-text-range/music-text-range'
import { sameTechniqueDraft } from '../techniques/technique-equality'
import { planBeatPaste, type BeatClipboard } from '../rhythm/beat-clipboard'
import { splitBeat, mergeBeats } from '../rhythm/beat-structure'
import { extendBeat } from '../rhythm/beat-sustain'
import {
  planRhythmPattern,
  type RhythmPatternTarget,
  type RhythmPatternErrorCode
} from '../rhythm/rhythm-pattern'
import { techniqueBeatIds } from '../techniques/content-protection'
import { prepareTabInputRhythm } from '../rhythm/tab-input-rhythm'
import {
  isPureTabContinuationBeat,
  planTabContinuation
} from '../rhythm/tab-continuation'
import { type NumberedSequenceItem } from '../numbered/numbered-notation'
import { validateTuning } from '../document/tuning'
import {
  normalizeMusicText,
  hasMusicTextControlCharacter
} from '../music-text/music-text'
import {
  collectCommandEffects,
  collectNumberedMarkOmissionEffects,
  type ILXMCommandEffect
} from './command-effects'
import {
  copyMeasureTechniques,
  copyMeasureRangeTechniques
} from '../techniques/copy-measure-techniques'
import {
  planLyricSequence,
  type LyricSequenceItem,
  type LyricSequenceTarget
} from '../lyrics/lyric-sequence'
import { getLyricVerseCount } from '../lyrics/lyric-verses'
import {
  clearNumberedRow,
  getMusicTextRows,
  removeLyricVerse
} from '../music-text/music-text-rows'
import {
  editNumberedTrack,
  type ILXMNumberedVoiceCommand
} from '../numbered/numbered-commands'
import { copyNumberedVoices } from '../numbered/numbered-copy'
import { validateNumberedMarks } from '../numbered/numbered-marks'
import { editMeasureMusicText } from '../music-text/music-text-commands'
import { cloneChordDiagram } from '../chords/chord-diagram'
import {
  SCORE_TONALITY_NAMESPACE,
  validateScoreTonality,
  tonalityMatchesKeySignature,
  semanticJsonEqual,
  type ScoreTonalityV1
} from '../document/score-tonality'
import type { ILXMChordSymbol, ILXMLyricVerse } from '../types'
/**
 * 乐谱编辑器的纯领域命令。
 *
 * 所有命令只返回新的文档；页面层不拥有 tick 重排、容量修复或实体 ID 分配逻辑，
 * 从而让未来撤销、保存和协作使用同一份确定性的编辑规则。
 */
import { editMeasureTuplet } from '../rhythm/tuplet-commands'
import { createMeasureRhythmContext } from '../rhythm/tuplet'
import { createNumberedTrackRhythmContext } from '../numbered/numbered-rhythm'
import {
  GUITAR_STRING_COUNT,
  MAX_FRET,
  MAX_SCORE_BPM,
  MIN_SCORE_BPM
} from '../constants'
import {
  resolveBeatRange,
  resolveTabCellSelection,
  type ILXMBeatRange,
  type ILXMTabCellReference
} from '../../editing/tab-cell-selection'
import { createDocumentIdFactory } from '../id-factory'
import {
  createJumpMarkIndex,
  getJumpMarkFields,
  getJumpMarkSide,
  resolveJumpMarkDraft
} from '../playback/jump-marks'
import {
  inspectRepeatEndingGroups,
  validateRepeatEndingGroup,
  withoutRepeatEndingMeasure
} from '../playback/repeat-endings'
import { createMeasureRestBeats } from '../rhythm/rest-beats'
import { changeMeasureBeatRhythm } from '../rhythm/rhythm-change'
import {
  getMeasureCapacityTicks,
  isEditableTimeSignature,
  isSameTimeSignature
} from '../rhythm/rhythm'
import { LXMDocumentSchema, LXMScoreSchema } from '../document/schema'
import { validateDocumentSemantics } from '../document/semantic-validation'
import {
  copyMeasureRepeatFields,
  createMeasureRepeatSnapshot,
  findEditedMeasureRepeat,
  findInvalidMeasureRepeats,
  getMeasureRepeatAvailability,
  isMeasureRepeat,
  withoutMeasureRepeat
} from '../document/measure-repeat'
import { changeMeasureTimeSignature } from '../rhythm/time-signature-change'
import { changeMeasureDuration } from '../rhythm/measure-duration-change'
import {
  pruneInvalidTechniques,
  pruneInvalidTraversalTies,
  validateTechnique
} from '../techniques/technique-rules'
import type {
  ILXMBarlineType,
  ILXMTupletRatio,
  ILXMBeat,
  ILXMDocument,
  ILXMJumpMark,
  ILXMRepeatEnding,
  ILXMRepeatEndingGroup,
  ILXMMeasure,
  ILXMNote,
  ILXMFret,
  ILXMRhythm,
  ILXMTimeSignature,
  ILXMTimeSignatureChangeScope,
  ILXMTechniqueDraft,
  ILXMTrack,
  ILXMTrackStartBarlineType
} from '../types'

export enum LXMScoreCommandEnum {
  SplitBeat = 'beat.split',
  ExtendBeat = 'beat.sustain',
  MergeBeats = 'beat.mergeRange',
  PasteBeats = 'beat.paste',
  ApplyRhythmPattern = 'rhythmPattern.apply',
  SetNumbered = 'numberedNotation.set',
  RemoveNumbered = 'numberedNotation.remove',
  SetNumberedSequence = 'numberedNotation.setSequence',
  SetNotationInfo = 'score.setNotationInfo',
  SetScoreInfo = 'score.setInfo',
  SetLyric = 'lyric.set',
  SetLyricSequence = 'lyrics.setSequence',
  ReplaceMusicTextRange = 'musicText.range.replace',
  AddNumberedRow = 'numberedNotation.row.add',
  RemoveNumberedRow = 'numberedNotation.row.remove',
  AddLyricVerse = 'lyric.verse.add',
  RemoveLyricVerse = 'lyric.verse.remove',
  RemoveLyric = 'lyric.remove',
  SetChordSymbol = 'chordSymbol.set',
  RemoveChordSymbol = 'chordSymbol.remove',
  SetNote = 'note.set',
  RemoveNote = 'note.remove',
  SetNotesInRect = 'note.setRect',
  RemoveNotesInRect = 'note.removeRect',
  SetBeatRhythm = 'beat.setRhythm',
  SetBeatKind = 'beat.setKind',
  SetBeatKindRange = 'beat.setKindRange',
  SetBeatKindForBeats = 'beat.setKindForBeats',
  SetTabContinuation = 'beat.setTabContinuation',
  InsertMeasure = 'measure.insert',
  CopyMeasure = 'measure.copy',
  CopyMeasureRange = 'measure.copyRange',
  RemoveMeasure = 'measure.remove',
  AddMeasureRepeat = 'measureRepeat.add',
  ExpandMeasureRepeat = 'measureRepeat.expand',
  SetTimeSignature = 'measure.setTimeSignature',
  SetMeasureDuration = 'measure.setDuration',
  SetBarlineBoundary = 'barline.setBoundary',
  SetTuning = 'track.setTuning',
  SetCapo = 'track.setCapo',
  SetPerformanceSettings = 'score.setPerformanceSettings',
  SetSectionLabel = 'measure.setSectionLabel',
  SetJumpMark = 'jumpMark.set',
  RemoveJumpMark = 'jumpMark.remove',
  UpsertRepeatEnding = 'repeatEnding.upsert',
  /** 一次替换整组房子，供表单草稿原子提交。 */
  UpsertRepeatEndingGroup = 'repeatEnding.upsertGroup',
  DeleteRepeatEnding = 'repeatEnding.delete',
  DeleteRepeatEndingGroup = 'repeatEnding.deleteGroup',
  AddTechnique = 'technique.add',
  UpdateTechnique = 'technique.update',
  RemoveTechnique = 'technique.remove',
  SetStrumEndpoint = 'strum.setEndpoint',
  SetArpeggioEndpoint = 'arpeggio.setEndpoint',
  SetTraversalEndpoint = 'traversal.setEndpoint',
  SetTuplet = 'tuplet.set',
  RemoveTuplet = 'tuplet.remove'
}

export interface ILXMScoreCommandBase {
  type: LXMScoreCommandEnum
  trackId: string
}
export interface ILXMBeatCommandBase extends ILXMScoreCommandBase {
  measureId: string
  beatId: string
}
export interface ILXMSetNoteCommand extends ILXMBeatCommandBase {
  type: LXMScoreCommandEnum.SetNote
  string: number
  fret: ILXMFret
  /** 页面已明确选择 TAB 时值时关闭首次空位继承。 */
  inheritNumberedRhythm?: boolean
}
export interface ILXMRemoveNoteCommand extends ILXMBeatCommandBase {
  type: LXMScoreCommandEnum.RemoveNote
  string: number
}
/**
 * 批量 Note 命令只接收两个稳定端点。
 *
 * 页面不能提前展开单元格数组，否则范围上限、文档顺序和原子性会泄漏到 UI 层。
 */
export interface ILXMTabCellRange {
  trackId: string
  anchor: Omit<ILXMTabCellReference, 'trackId'>
  focus: Omit<ILXMTabCellReference, 'trackId'>
}
export interface ILXMSetNotesInRectCommand {
  type: LXMScoreCommandEnum.SetNotesInRect
  range: ILXMTabCellRange
  fret: ILXMFret
  inheritNumberedRhythm?: boolean
}
export interface ILXMRemoveNotesInRectCommand {
  type: LXMScoreCommandEnum.RemoveNotesInRect
  range: ILXMTabCellRange
}
export interface ILXMSetBeatRhythmCommand extends ILXMBeatCommandBase {
  type: LXMScoreCommandEnum.SetBeatRhythm
  rhythm: ILXMRhythm
}
export interface ILXMExtendBeatCommand extends ILXMBeatCommandBase {
  type: LXMScoreCommandEnum.ExtendBeat
}
export interface ILXMSetBeatKindCommand extends ILXMBeatCommandBase {
  type: LXMScoreCommandEnum.SetBeatKind
  kind: ILXMBeat['kind']
}
export interface ILXMSetBeatKindRangeCommand {
  type: LXMScoreCommandEnum.SetBeatKindRange
  range: ILXMBeatRange
  kind: ILXMBeat['kind']
}
export interface ILXMSetBeatKindForBeatsCommand extends ILXMScoreCommandBase {
  type: LXMScoreCommandEnum.SetBeatKindForBeats
  beatIds: readonly string[]
  kind: ILXMBeat['kind']
}
export interface ILXMSetTabContinuationCommand {
  type: LXMScoreCommandEnum.SetTabContinuation
  range: ILXMBeatRange
}
export interface ILXMInsertMeasureCommand extends ILXMScoreCommandBase {
  type: LXMScoreCommandEnum.InsertMeasure
  afterMeasureId?: string
}
export interface ILXMCopyMeasureCommand extends ILXMScoreCommandBase {
  type: LXMScoreCommandEnum.CopyMeasure
  measureId: string
}
export interface ILXMCopyMeasureRangeCommand extends ILXMScoreCommandBase {
  type: LXMScoreCommandEnum.CopyMeasureRange
  sourceStartMeasureId: string
  sourceEndMeasureId: string
  afterMeasureId?: string
}
export interface ILXMRemoveMeasureCommand extends ILXMScoreCommandBase {
  type: LXMScoreCommandEnum.RemoveMeasure
  measureId: string
}
export interface ILXMSetTimeSignatureCommand extends ILXMScoreCommandBase {
  type: LXMScoreCommandEnum.SetTimeSignature
  measureId: string
  timeSignature: ILXMTimeSignature
  scope: ILXMTimeSignatureChangeScope
}
export interface ILXMSetMeasureDurationCommand extends ILXMScoreCommandBase {
  type: LXMScoreCommandEnum.SetMeasureDuration
  measureId: string
  durationTicks: number
}

/** 小节边界使用稳定业务引用；命令内部负责映射到 track 或 measure 字段。 */
export type ILXMBarlineBoundaryReference =
  | { kind: 'trackStart' }
  | { kind: 'afterMeasure'; measureId: string }

export interface ILXMSetBarlineBoundaryCommand extends ILXMScoreCommandBase {
  type: LXMScoreCommandEnum.SetBarlineBoundary
  boundary: ILXMBarlineBoundaryReference
  barline: ILXMTrackStartBarlineType | ILXMBarlineType
}
export interface ILXMSetTuningCommand extends ILXMScoreCommandBase {
  type: LXMScoreCommandEnum.SetTuning
  tuning: ILXMTrack['tuning']
}
export interface ILXMSetCapoCommand extends ILXMScoreCommandBase {
  type: LXMScoreCommandEnum.SetCapo
  capo: number
}
export interface ILXMSetPerformanceSettingsCommand extends ILXMScoreCommandBase {
  type: LXMScoreCommandEnum.SetPerformanceSettings
  capo: number
  tempoBpm: number | null
  showTempoMark: boolean
}
export interface ILXMSetSectionLabelCommand extends ILXMScoreCommandBase {
  type: LXMScoreCommandEnum.SetSectionLabel
  measureId: string
  label: string | null
}

/** 技巧新增/修改只接收领域草稿；持久化 ID 统一由核心工厂创建或保留。 */
export interface ILXMAddTechniqueCommand extends ILXMScoreCommandBase {
  type: LXMScoreCommandEnum.AddTechnique
  technique: ILXMTechniqueDraft
}
export interface ILXMUpdateTechniqueCommand extends ILXMScoreCommandBase {
  type: LXMScoreCommandEnum.UpdateTechnique
  techniqueId: string
  technique: ILXMTechniqueDraft
}
export interface ILXMRemoveTechniqueCommand extends ILXMScoreCommandBase {
  type: LXMScoreCommandEnum.RemoveTechnique
  techniqueId: string
}
/** 端点按谱面弦序定义，与每个技巧的弹奏方向无关。 */
interface ILXMSetTraversalEndpointCommandBase extends ILXMScoreCommandBase {
  techniqueIds: readonly string[]
  endpoint: 'minString' | 'maxString'
  string: number
}
export interface ILXMSetStrumEndpointCommand extends ILXMSetTraversalEndpointCommandBase {
  type: LXMScoreCommandEnum.SetStrumEndpoint
}
export interface ILXMSetArpeggioEndpointCommand extends ILXMSetTraversalEndpointCommandBase {
  type: LXMScoreCommandEnum.SetArpeggioEndpoint
}
/** 混选同一轨道上不同拍的扫弦、琶音时，整组选区共用一次端点修改。 */
export interface ILXMSetTraversalEndpointCommand extends ILXMSetTraversalEndpointCommandBase {
  type: LXMScoreCommandEnum.SetTraversalEndpoint
}

export interface ILXMSetTupletCommand extends ILXMScoreCommandBase {
  type: LXMScoreCommandEnum.SetTuplet
  measureId: string
  startBeatId: string
  endBeatId: string
  ratio: ILXMTupletRatio
}
export interface ILXMRemoveTupletCommand extends ILXMScoreCommandBase {
  type: LXMScoreCommandEnum.RemoveTuplet
  measureId: string
  tupletId: string
}

/** 文本 set 按稳定目标覆盖；remove 按实体 ID 定位。 */
export type ILXMMusicTextCommand =
  | {
      type: LXMScoreCommandEnum.SetLyric
      trackId: string
      measureId: string
      eventId?: string
      tick?: number
      endTick?: number
      verse: ILXMLyricVerse
      text: string
    }
  | {
      type: LXMScoreCommandEnum.RemoveLyric
      trackId: string
      measureId: string
      lyricId: string
    }
  | {
      type: LXMScoreCommandEnum.SetChordSymbol
      trackId: string
      measureId: string
      beatId: string
      display: ILXMChordSymbol['display']
      chord: ILXMChordSymbol['chord']
    }
  | {
      type: LXMScoreCommandEnum.RemoveChordSymbol
      trackId: string
      measureId: string
      chordSymbolId: string
    }

export type ILXMSetLyricSequenceCommand = LyricSequenceTarget & {
  type: LXMScoreCommandEnum.SetLyricSequence
  items: readonly LyricSequenceItem[]
  allowOverwrite: boolean
}

export interface ILXMReplaceMusicTextRangeCommand {
  type: LXMScoreCommandEnum.ReplaceMusicTextRange
  range: MusicTextRange
  text: string
  /** 菜单清空最后一处内容时，原先由音符隐式开启的简谱行也应保留。 */
  preserveNumberedRow?: true
}

/** 新增全谱空白歌词段，不创建占位歌词实体。 */
export interface ILXMAddLyricVerseCommand {
  type: LXMScoreCommandEnum.AddLyricVerse
  /** 首次显式添加歌词行时，从第一段开始。 */
  first?: true
}

export interface ILXMAddNumberedRowCommand {
  type: LXMScoreCommandEnum.AddNumberedRow
}

export interface ILXMRemoveNumberedRowCommand {
  type: LXMScoreCommandEnum.RemoveNumberedRow
}

export interface ILXMRemoveLyricVerseCommand {
  type: LXMScoreCommandEnum.RemoveLyricVerse
  verse: ILXMLyricVerse
}

export type ILXMSetNotationInfoCommand = {
  type: LXMScoreCommandEnum.SetNotationInfo
  title: string
  arranger: string
  keySignature: ILXMDocument['score']['keySignature']
}

export type ILXMSetScoreInfoCommand = Omit<
  ILXMSetNotationInfoCommand,
  'type'
> & {
  type: LXMScoreCommandEnum.SetScoreInfo
  /** undefined preserves the exact namespace; null explicitly deletes it. */
  tonality?: ScoreTonalityV1 | null
}

export type ILXMNumberedCommand =
  | {
      type: LXMScoreCommandEnum.SetNumbered
      trackId: string
      measureId: string
      beatId: string
      tokens: string[]
    }
  | {
      type: LXMScoreCommandEnum.RemoveNumbered
      trackId: string
      measureId: string
      beatId: string
    }
  | {
      type: LXMScoreCommandEnum.SetNumberedSequence
      trackId: string
      measureId: string
      beatId: string
      items: NumberedSequenceItem[]
      allowOverwrite: boolean
    }
export type ILXMBeatStructureCommand =
  | {
      type: LXMScoreCommandEnum.SplitBeat
      trackId: string
      measureId: string
      beatId: string
    }
  | {
      type: LXMScoreCommandEnum.MergeBeats
      trackId: string
      measureId: string
      startBeatId: string
      endBeatId: string
    }

export interface ILXMBeatPasteCommand {
  type: LXMScoreCommandEnum.PasteBeats
  trackId: string
  measureId: string
  beatId: string
  mode: 'insert' | 'overwrite'
  clipboard: BeatClipboard
  allowOverwrite: boolean
  expectedConfirmationKey: string
}

export interface ILXMApplyRhythmPatternCommand {
  type: LXMScoreCommandEnum.ApplyRhythmPattern
  target: RhythmPatternTarget
  templateId: string
  expectedConfirmationKey: string
  allowOverwrite?: boolean
  allowRemoveMarks?: boolean
  allowDiscardMusicText?: boolean
}

type ScoreCommandOperation =
  | ILXMApplyRhythmPatternCommand
  | ILXMSetTabContinuationCommand
  | ILXMExtendBeatCommand
  | ILXMBeatPasteCommand
  | ILXMNumberedCommand
  | ILXMNumberedVoiceCommand
  | ILXMBeatStructureCommand
  | ILXMSetNotationInfoCommand
  | ILXMSetScoreInfoCommand
  | ILXMSetLyricSequenceCommand
  | ILXMReplaceMusicTextRangeCommand
  | ILXMAddLyricVerseCommand
  | ILXMAddNumberedRowCommand
  | ILXMRemoveLyricVerseCommand
  | ILXMRemoveNumberedRowCommand
  | ILXMMusicTextCommand
  | ILXMSetTupletCommand
  | ILXMRemoveTupletCommand
  | ILXMSetNoteCommand
  | ILXMRemoveNoteCommand
  | ILXMSetNotesInRectCommand
  | ILXMRemoveNotesInRectCommand
  | ILXMSetBeatRhythmCommand
  | ILXMSetBeatKindCommand
  | ILXMSetBeatKindRangeCommand
  | ILXMSetBeatKindForBeatsCommand
  | ILXMInsertMeasureCommand
  | ILXMCopyMeasureCommand
  | ILXMCopyMeasureRangeCommand
  | ILXMRemoveMeasureCommand
  | (ILXMScoreCommandBase & {
      type: LXMScoreCommandEnum.AddMeasureRepeat
      measureId: string
      allowOverwrite?: boolean
    })
  | (ILXMScoreCommandBase & {
      type: LXMScoreCommandEnum.ExpandMeasureRepeat
      measureId: string
    })
  | ILXMSetTimeSignatureCommand
  | ILXMSetMeasureDurationCommand
  | ILXMSetBarlineBoundaryCommand
  | ILXMSetTuningCommand
  | ILXMSetCapoCommand
  | ILXMSetPerformanceSettingsCommand
  | ILXMSetSectionLabelCommand
  | (ILXMScoreCommandBase & {
      type: LXMScoreCommandEnum.SetJumpMark
      measureId: string
      mark: ILXMJumpMark
    })
  | (ILXMScoreCommandBase & {
      type: LXMScoreCommandEnum.RemoveJumpMark
      markId: string
    })
  | (ILXMScoreCommandBase & {
      type: LXMScoreCommandEnum.UpsertRepeatEnding
      group: ILXMRepeatEndingGroup
      ending: ILXMRepeatEnding
    })
  | (ILXMScoreCommandBase & {
      type: LXMScoreCommandEnum.UpsertRepeatEndingGroup
      group: ILXMRepeatEndingGroup
    })
  | (ILXMScoreCommandBase & {
      type: LXMScoreCommandEnum.DeleteRepeatEnding
      endingId: string
    })
  | (ILXMScoreCommandBase & {
      type: LXMScoreCommandEnum.DeleteRepeatEndingGroup
      groupId: string
    })
  | ILXMAddTechniqueCommand
  | ILXMUpdateTechniqueCommand
  | ILXMRemoveTechniqueCommand
  | ILXMSetStrumEndpointCommand
  | ILXMSetArpeggioEndpointCommand
  | ILXMSetTraversalEndpointCommand

export type ILXMScoreCommand = ScoreCommandOperation & {
  expectedRevision?: number
  confirmedRemovedMarkIds?: string[]
  confirmedChangedMarkIds?: string[]
}

export type ILXMScoreCommandErrorCode =
  | RhythmPatternErrorCode
  | 'STALE_RHYTHM_PATTERN_PLAN'
  | 'RHYTHM_PATTERN_OVERWRITE_CONFIRMATION_REQUIRED'
  | 'RHYTHM_PATTERN_CONFIRMATION_REQUIRED'
  | 'RHYTHM_PATTERN_TEXT_CONFIRMATION_REQUIRED'
  | 'NUMBERED_INVALID'
  | 'NUMBERED_OVERLAP'
  | 'NUMBERED_PARTIAL_RANGE'
  | 'NUMBERED_IMPACT_REQUIRED'
  | 'STALE_NUMBERED_PLAN'
  | 'INVALID_BEAT_OPERATION'
  | 'INVALID_NUMBERED_NOTATION'
  | 'INVALID_NOTATION_INFO'
  | 'INVALID_LYRIC_SEQUENCE'
  | 'INVALID_MUSIC_TEXT_RANGE'
  | 'LYRIC_NOT_FOUND'
  | 'CHORD_SYMBOL_NOT_FOUND'
  | 'INVALID_LYRIC_VERSE'
  | 'INVALID_LYRIC_TEXT'
  | 'INVALID_CHORD_NAME'
  | 'INVALID_CHORD_DIAGRAM'
  | 'MUSIC_TEXT_BEAT_NOT_FOUND'
  | 'MUSIC_TEXT_BLOCKS_TIME_SIGNATURE'
  | 'TUPLET_NOT_FOUND'
  | 'TUPLET_RANGE_INVALID'
  | 'UNSUPPORTED_TUPLET_RATIO'
  | 'TUPLET_MEMBER_COUNT_MISMATCH'
  | 'TUPLET_RHYTHM_MISMATCH'
  | 'TUPLET_OVERLAP'
  | 'NON_INTEGER_TUPLET_TICKS'
  | 'BEAT_IN_TUPLET'
  | 'TRACK_NOT_FOUND'
  | 'MEASURE_NOT_FOUND'
  | 'INVALID_MEASURE_REPEAT'
  | 'MEASURE_REPEAT_OVERWRITE_REQUIRED'
  | 'STALE_MEASURE_REPEAT_PLAN'
  | 'MEASURE_REPEAT_HIDDEN_CONTENT'
  | 'BEAT_NOT_FOUND'
  | 'INVALID_STRING'
  | 'INVALID_FRET'
  | 'INVALID_TUNING'
  | 'INVALID_CAPO'
  | 'INVALID_SCORE_TEMPO'
  | 'INVALID_SECTION_LABEL'
  | 'INVALID_JUMP_MARK'
  | 'INVALID_REPEAT_ENDING'
  | 'MEASURE_RANGE_INVALID'
  | 'INVALID_TAB_CELL_RANGE'
  | 'TAB_CELL_RANGE_TOO_LARGE'
  | 'INVALID_BEAT_RANGE'
  | 'BEAT_RANGE_TOO_LARGE'
  | 'INVALID_RHYTHM'
  | 'MEASURE_OVERFLOW'
  | 'FOLLOWING_BEATS_CANNOT_COMPRESS'
  | 'RHYTHM_NOT_REPRESENTABLE'
  | 'UNSUPPORTED_TIME_SIGNATURE'
  | 'INVALID_TIME_SIGNATURE_SCOPE'
  | 'MEASURE_CONTENT_EXCEEDS_TIME_SIGNATURE'
  | 'INVALID_MEASURE_DURATION'
  | 'CHORD_SYMBOL_OUTSIDE_TIME_SIGNATURE'
  | 'CANNOT_REMOVE_LAST_MEASURE'
  | 'BARLINE_BOUNDARY_NOT_FOUND'
  | 'INVALID_BARLINE_FOR_BOUNDARY'
  | 'TECHNIQUE_NOT_FOUND'
  | 'TECHNIQUE_NOTE_NOT_FOUND'
  | 'TECHNIQUE_BEAT_NOT_FOUND'
  | 'TECHNIQUE_TARGET_INVALID'
  | 'TECHNIQUE_NOTES_NOT_ORDERED'
  | 'TECHNIQUE_REQUIRES_SAME_STRING'
  | 'TECHNIQUE_REQUIRES_SAME_PITCH'
  | 'TECHNIQUE_DIRECTION_MISMATCH'
  | 'TECHNIQUE_CONFLICT'
  | 'DOCUMENT_INVALID'
  | 'SEMANTIC_VALIDATION_FAILED'
export type ILXMApplyScoreCommandResult =
  | {
      ok: true
      changed: boolean
      document: ILXMDocument
      effects?: ILXMCommandEffect[]
      nextFocus?: { trackId: string; measureId: string; beatId: string }
      nextNumberedFocus?: {
        trackId: string
        measureId: string
      } & (
        | { eventId: string; itemId?: string; tick?: never; endTick?: never }
        | { tick: number; endTick: number; eventId?: never; itemId?: never }
      )
    }
  | {
      ok: false
      code: ILXMScoreCommandErrorCode
      message: string
      removedMarkIds?: string[]
      changedMarkIds?: string[]
    }

const fail = (
  code: ILXMScoreCommandErrorCode,
  message: string
): Extract<ILXMApplyScoreCommandResult, { ok: false }> => ({
  ok: false,
  code,
  message
})
const isValidString = (string: number) =>
  Number.isInteger(string) && string >= 1 && string <= GUITAR_STRING_COUNT
/** 所有输入入口使用同一集合，拒绝任意字符串和数值哨兵。 */
const isValidFret = (fret: ILXMFret) =>
  fret === 'x' ||
  fret === '-' ||
  (typeof fret === 'number' &&
    Number.isInteger(fret) &&
    fret >= 0 &&
    fret <= MAX_FRET)

const TRACK_START_BARLINES = new Set<ILXMTrackStartBarlineType>([
  'none',
  'repeatStart'
])
const MEASURE_BARLINES = new Set<ILXMBarlineType>([
  'single',
  'double',
  'final',
  'repeatStart',
  'repeatEnd',
  'repeatBoth'
])

/** 原相邻小节是跨线组展开的必要信息，复制和删除不能只带走其中一边。 */
const cutsNumberedCrossBar = (
  track: ILXMTrack,
  measureIds: Set<string>
): boolean =>
  track.measures.some((measure) =>
    measure.numberedVoice.tuplets.some(
      (group) =>
        group.crossBar &&
        measureIds.has(measure.id) !==
          measureIds.has(group.crossBar.nextMeasureId)
    )
  )

const hasNumberedCrossBarAfter = (measure: ILXMMeasure | undefined): boolean =>
  measure?.numberedVoice.tuplets.some((group) => group.crossBar) ?? false

/** no-op 必须保留原引用与 revision，store 据此跳过历史快照。 */
const unchanged = (document: ILXMDocument): ILXMApplyScoreCommandResult => ({
  ok: true,
  changed: false,
  document
})

/**
 * 用户在带扫弦/琶音的 Beat 上重新输入单个品位时，显式输入优先于整拍技巧。
 * 该清理与 Note 修改放在同一个候选 track 中提交，因此只产生一次 revision 和
 * 一个历史项；其他 Beat 技巧以及 Note 级技巧均不受影响。
 */
const removeChordTraversalTechniquesAtCell = (
  track: ILXMTrack,
  beatId: string | undefined,
  string: number | undefined
): ILXMTrack => {
  if (beatId === undefined || string === undefined) return track
  const techniques = track.techniques.filter(
    (technique) =>
      !(
        (technique.type === 'strum' || technique.type === 'arpeggio') &&
        technique.beatId === beatId &&
        string >= technique.minString &&
        string <= technique.maxString
      )
  )
  return techniques.length === track.techniques.length
    ? track
    : { ...track, techniques }
}

/** 结构协调与命令一起提交；隐藏内容不接受拍内编辑，因源变化失效时只移除缩写。 */
const validateCommandDocument = (
  document: ILXMDocument,
  previous: ILXMDocument,
  command: ILXMScoreCommand
): ILXMApplyScoreCommandResult => {
  const effects: ILXMCommandEffect[] = []
  const canChangeStructure =
    command.type.startsWith('measure.') ||
    command.type === LXMScoreCommandEnum.AddMeasureRepeat ||
    command.type === LXMScoreCommandEnum.ExpandMeasureRepeat
  const tracks = document.score.tracks.map((track) => {
    if (previous.score.tracks.find((item) => item.id === track.id) === track)
      return track
    const invalid = findInvalidMeasureRepeats(track)
    if (!invalid.length) return track
    const ids = new Set(
      invalid.map(({ measureId, index }) => {
        effects.push({
          kind: 'measureRepeat.expanded',
          trackId: track.id,
          measureId,
          measureNumber: index + 1
        })
        return measureId
      })
    )
    return {
      ...track,
      measures: track.measures.map((measure) =>
        ids.has(measure.id) ? withoutMeasureRepeat(measure) : measure
      )
    }
  })
  if (!canChangeStructure) {
    for (const after of document.score.tracks) {
      const before = previous.score.tracks.find((item) => item.id === after.id)
      if (before && before !== after && findEditedMeasureRepeat(before, after))
        return fail(
          'MEASURE_REPEAT_HIDDEN_CONTENT',
          '请先将重复记号展开为普通小节，再编辑拍内内容。'
        )
    }
  }
  if (effects.length)
    document = { ...document, score: { ...document.score, tracks } }
  const parsed = LXMDocumentSchema.safeParse(document)
  if (!parsed.success)
    return fail('DOCUMENT_INVALID', '命令结果不符合乐谱文档格式')
  const semantic = validateDocumentSemantics(document)
  return semantic.ok
    ? {
        ok: true,
        changed: true,
        document,
        ...(effects.length ? { effects } : {})
      }
    : fail(
        'SEMANTIC_VALIDATION_FAILED',
        semantic.issues[0]?.message ?? '命令结果不符合乐谱语义'
      )
}

const finalize = (
  document: ILXMDocument,
  previous: ILXMDocument,
  command: ILXMScoreCommand
): ILXMApplyScoreCommandResult => {
  const cleanedTracks = document.score.tracks.map((track) => {
    const prior = previous.score.tracks.find((item) => item.id === track.id)
    return prior && prior !== track
      ? pruneInvalidTraversalTies(track, prior)
      : track
  })
  if (
    cleanedTracks.some((track, index) => track !== document.score.tracks[index])
  )
    document = {
      ...document,
      score: { ...document.score, tracks: cleanedTracks }
    }
  if (
    !command.type.startsWith('numbered.') &&
    command.type !== LXMScoreCommandEnum.ApplyRhythmPattern &&
    command.type !== LXMScoreCommandEnum.AddMeasureRepeat &&
    command.type !== LXMScoreCommandEnum.RemoveNumberedRow
  ) {
    const removed: string[] = []
    const tracks = document.score.tracks.map((track) => {
      const old = previous.score.tracks.find((t) => t.id === track.id)
      const index = buildNumberedIndex(track)
      const marks = track.numberedMarks.filter(
        (mark) =>
          !validateNumberedMarks({ ...track, numberedMarks: [mark] }, index)
      )
      if (
        track.numberedMarks.some(
          (m) =>
            !marks.includes(m) && !old?.numberedMarks.some((o) => o.id === m.id)
        )
      )
        return track
      old?.numberedMarks.forEach((m) => {
        if (!marks.some((n) => n.id === m.id)) removed.push(m.id)
      })
      return marks.length === track.numberedMarks.length
        ? track
        : { ...track, numberedMarks: marks }
    })
    removed.sort()
    if (
      removed.length &&
      JSON.stringify([...(command.confirmedRemovedMarkIds ?? [])].sort()) !==
        JSON.stringify(removed)
    )
      return {
        ok: false,
        code: 'NUMBERED_IMPACT_REQUIRED',
        message: `公共结构修改将删除 ${removed.length} 个简谱记号，请确认`,
        removedMarkIds: removed,
        changedMarkIds: []
      }
    document = { ...document, score: { ...document.score, tracks } }
  }
  return validateCommandDocument(document, previous, command)
}

/** 仅复制受影响 track/measure 分支；其他分支引用保持不变。 */
const replaceMeasure = (
  document: ILXMDocument,
  trackId: string,
  measureId: string,
  nextMeasure: ILXMMeasure
): ILXMDocument => ({
  ...document,
  documentRevision: document.documentRevision + 1,
  score: {
    ...document.score,
    tracks: document.score.tracks.map((track) =>
      track.id !== trackId
        ? track
        : pruneInvalidTechniques({
            ...track,
            measures: track.measures.map((measure) =>
              measure.id === measureId ? nextMeasure : measure
            )
          })
    )
  }
})

/** 复制范围内的端点一起改用新 ID；跨范围的引用仍明确指向原目标。 */
const copyMeasureJumpMarks = (
  measure: ILXMMeasure,
  ids: ReadonlyMap<string, string>
): Pick<ILXMMeasure, 'jumpMarks'> => {
  if (!measure.jumpMarks?.length) return {}
  return {
    jumpMarks: measure.jumpMarks.map((mark) => {
      const copy = { ...mark, id: ids.get(mark.id)! }
      for (const field of getJumpMarkFields(mark.kind)) {
        const target = mark[field]
        if (target) copy[field] = ids.get(target) ?? target
      }
      return copy
    })
  }
}

/** 设置当前小节的实际时长，并只重建可自动补齐的尾部休止。 */
const setMeasureDuration = (
  document: ILXMDocument,
  command: ILXMSetMeasureDurationCommand
): ILXMApplyScoreCommandResult => {
  const track = document.score.tracks.find(
    (item) => item.id === command.trackId
  )
  if (!track) return fail('TRACK_NOT_FOUND', '目标轨道不存在')
  const measure = track.measures.find((item) => item.id === command.measureId)
  if (!measure) return fail('MEASURE_NOT_FOUND', '目标小节不存在')
  const nominalDuration = getMeasureCapacityTicks(measure.timeSignature)
  if (
    !Number.isInteger(command.durationTicks) ||
    command.durationTicks <= 0 ||
    command.durationTicks > nominalDuration
  )
    return fail(
      'INVALID_MEASURE_DURATION',
      '小节实际时长必须为正整数且不超过拍号容量'
    )
  const actualDurationTicks =
    command.durationTicks === nominalDuration
      ? undefined
      : command.durationTicks
  if (measure.actualDurationTicks === actualDurationTicks)
    return unchanged(document)
  if (hasNumberedCrossBarAfter(measure))
    return fail(
      'MEASURE_CONTENT_EXCEEDS_TIME_SIGNATURE',
      '请先移除跨小节简谱连音组，再移动原小节线'
    )
  // 普通简谱空位越过边界时可退回隐式空白。连音成员和带歌词的空位有稳定身份，
  // 必须完整保留；音符、休止和延音事件也必须完整容纳。记号端点由最终语义校验复核。
  const voice = measure.numberedVoice
  const numbered = createNumberedTrackRhythmContext(track)
  const lyricEvents = new Set(measure.lyrics.map((lyric) => lyric.eventId))
  const events: typeof voice.events = []
  for (const event of voice.events) {
    const duration = numbered.getEventDurationTicks(event)
    if (!duration.ok)
      return fail('RHYTHM_NOT_REPRESENTABLE', '简谱时值无法精确表示。')
    if (event.tick + duration.ticks <= command.durationTicks) events.push(event)
    else if (
      event.kind !== 'gap' ||
      numbered.tupletByEventId.has(event.id) ||
      lyricEvents.has(event.id)
    )
      return fail(
        'MEASURE_CONTENT_EXCEEDS_TIME_SIGNATURE',
        '简谱内容超出所选时长，请增加小节时长。'
      )
  }
  const result = changeMeasureDuration(
    measure,
    command.durationTicks,
    createDocumentIdFactory(document).createBeatId,
    techniqueBeatIds(track)
  )
  if (!result.ok)
    return fail(
      result.code,
      result.code === 'RHYTHM_NOT_REPRESENTABLE'
        ? '尾部空位无法按所选时长记谱，请选择其他时长。'
        : '已有音符、休止或标记超出所选时长，请增加小节时长。'
    )
  const resized =
    events.length === voice.events.length
      ? result.measure
      : { ...result.measure, numberedVoice: { ...voice, events } }
  const nextTrack = {
    ...track,
    measures: track.measures.map((item) => (item === measure ? resized : item))
  }
  // 延长小节也可能打断跨小节延音线。保留所有技巧和记号进行校验，只有整谱仍合法才提交。
  return validateCommandDocument(
    {
      ...document,
      documentRevision: document.documentRevision + 1,
      score: {
        ...document.score,
        tracks: document.score.tracks.map((item) =>
          item === track ? nextTrack : item
        )
      }
    },
    document,
    command
  )
}

/**
 * 原子修改一个拍号段落。
 *
 * 命令先在旧文档上解析完整目标范围，再用同一个局部 ID factory 规划每个小节。
 * 规划阶段不会写入 document；只有所有小节都成功协调容量后，才一次性复制 track
 * 分支、递增一次 revision 并执行最终校验。这样 untilNextChange 中间任一小节无法
 * 缩容时，前面已经规划成功的小节也不会泄漏成部分提交。
 */
const setTimeSignature = (
  document: ILXMDocument,
  command: ILXMSetTimeSignatureCommand
): ILXMApplyScoreCommandResult => {
  const track = document.score.tracks.find(
    (candidate) => candidate.id === command.trackId
  )
  if (!track) return fail('TRACK_NOT_FOUND', '目标轨道不存在')

  const targetIndex = track.measures.findIndex(
    (measure) => measure.id === command.measureId
  )
  if (targetIndex < 0) return fail('MEASURE_NOT_FOUND', '目标小节不存在')
  if (!isEditableTimeSignature(command.timeSignature))
    return fail(
      'UNSUPPORTED_TIME_SIGNATURE',
      '当前只支持编辑 2/4、3/4、4/4 和 6/8 拍号'
    )
  if (command.scope !== 'measure' && command.scope !== 'untilNextChange')
    return fail('INVALID_TIME_SIGNATURE_SCOPE', '拍号修改范围无效')

  const targetMeasure = track.measures[targetIndex]!
  if (isSameTimeSignature(targetMeasure.timeSignature, command.timeSignature))
    return unchanged(document)

  /*
   * untilNextChange 的边界必须以“命令执行前目标小节的拍号”为准。若第 3、4 小节
   * 是 4/4、第 5 小节已是 3/4，从第 3 小节改成 6/8 时只能收集第 3、4 小节，
   * 不能在规划过程中因为候选值变化而继续越过第 5 小节。
   */
  const targetIndexes = [targetIndex]
  if (command.scope === 'untilNextChange') {
    for (
      let index = targetIndex + 1;
      index < track.measures.length;
      index += 1
    ) {
      const measure = track.measures[index]!
      if (
        !isSameTimeSignature(measure.timeSignature, targetMeasure.timeSignature)
      )
        break
      targetIndexes.push(index)
    }
  }

  const factory = createDocumentIdFactory(document)
  const plannedByIndex = new Map<number, ILXMMeasure>()
  const numbered = createNumberedTrackRhythmContext(track)
  for (const index of targetIndexes) {
    const result = changeMeasureTimeSignature(
      track.measures[index]!,
      command.timeSignature,
      factory.createBeatId,
      techniqueBeatIds(track),
      numbered
    )
    if (!result.ok) {
      if (result.code === 'MEASURE_CONTENT_EXCEEDS_TIME_SIGNATURE')
        return fail(
          result.code,
          `第 ${index + 1} 小节的真实内容超出新拍号容量，未修改任何小节`
        )
      if (result.code === 'MUSIC_TEXT_BLOCKS_TIME_SIGNATURE')
        return fail(
          result.code,
          `第 ${index + 1} 小节的歌词/和弦锚点会被新拍号截断，请先调整文本内容`
        )
      if (result.code === 'CHORD_SYMBOL_OUTSIDE_TIME_SIGNATURE')
        return fail(
          result.code,
          `第 ${index + 1} 小节存在落在新拍号容量之外的和弦标记，未修改任何小节`
        )
      return fail(
        'RHYTHM_NOT_REPRESENTABLE',
        `第 ${index + 1} 小节的剩余休止无法精确表示，未修改任何小节`
      )
    }
    plannedByIndex.set(index, result.measure)
  }

  return finalize(
    {
      ...document,
      documentRevision: document.documentRevision + 1,
      score: {
        ...document.score,
        tracks: document.score.tracks.map((candidate) =>
          candidate.id === track.id
            ? {
                ...track,
                measures: track.measures.map(
                  (measure, index) => plannedByIndex.get(index) ?? measure
                )
              }
            : candidate
        )
      }
    },
    document,
    command
  )
}

/** 查找命令目标；统一错误语义，避免各命令遗漏轨道或小节判断。 */
const findTarget = (document: ILXMDocument, command: ILXMBeatCommandBase) => {
  const track = document.score.tracks.find(
    (item) => item.id === command.trackId
  )
  if (!track) return fail('TRACK_NOT_FOUND', '目标轨道不存在')
  const measure = track.measures.find((item) => item.id === command.measureId)
  if (!measure) return fail('MEASURE_NOT_FOUND', '目标小节不存在')
  const beat = measure.beats.find((item) => item.id === command.beatId)
  if (!beat) return fail('BEAT_NOT_FOUND', '目标节拍不存在')
  return { track, measure, beat }
}

/**
 * 设置目标 beat 时值，并把所有容量处理委托给单小节节奏模块。
 *
 * commands.ts 只负责文档级定位、ID 依赖、错误文案和最终校验。后续 beat 如何选择
 * 压缩方案属于统一领域规则，不能散落到页面或命令分发逻辑中。
 */
const setBeatRhythm = (
  document: ILXMDocument,
  command: ILXMSetBeatRhythmCommand
): ILXMApplyScoreCommandResult => {
  const target = findTarget(document, command)
  if ('ok' in target) return target
  if (
    createMeasureRhythmContext(target.measure).tupletByBeatId.has(
      target.beat.id
    )
  )
    return fail('BEAT_IN_TUPLET', '请先删除连音组，再修改单拍时值')
  if (
    target.beat.rhythm.base === command.rhythm.base &&
    target.beat.rhythm.dots === command.rhythm.dots
  )
    return unchanged(document)
  if (isPureTabContinuationBeat(target.beat))
    return fail(
      'INVALID_RHYTHM',
      '延音标记固定占一个单位拍，无附点；请先改为普通音符或休止'
    )
  const factory = createDocumentIdFactory(document)
  const rhythmChange = changeMeasureBeatRhythm(
    target.measure,
    target.beat.id,
    command.rhythm,
    factory.createBeatId,
    techniqueBeatIds(target.track)
  )

  if (!rhythmChange.ok) {
    if (rhythmChange.code === 'BEAT_NOT_FOUND')
      return fail('BEAT_NOT_FOUND', '目标节拍不存在')
    if (rhythmChange.code === 'INVALID_RHYTHM')
      return fail('INVALID_RHYTHM', '不支持该时值或附点数')
    if (rhythmChange.code === 'FOLLOWING_BEATS_CANNOT_COMPRESS')
      return fail(
        'FOLLOWING_BEATS_CANNOT_COMPRESS',
        '后续节拍已达到最短可用时值，无法容纳当前修改，请先将后续节拍调整为休止符。'
      )
    return fail(
      'RHYTHM_NOT_REPRESENTABLE',
      '剩余休止时长无法由当前节奏类型表示'
    )
  }

  return finalize(
    replaceMeasure(
      document,
      command.trackId,
      command.measureId,
      rhythmChange.measure
    ),
    document,
    command
  )
}

/** 把命令端点补全为 selection 引用，并委托统一范围解析模块校验。 */
const resolveCommandRange = (
  document: ILXMDocument,
  range: ILXMTabCellRange
) => {
  const result = resolveTabCellSelection(document, {
    anchor: { trackId: range.trackId, ...range.anchor },
    focus: { trackId: range.trackId, ...range.focus }
  })
  return result.ok ? result : fail(result.code, result.message)
}

/**
 * 原子地设置或删除矩形中的 Note。
 *
 * 函数先完成全部范围/品位校验，再遍历候选分支。整个批次只创建一个 document、
 * 增加一次 revision 并调用一次 finalize；任何失败都不会暴露部分结果。
 */
const editNotesInRect = (
  document: ILXMDocument,
  command: ILXMSetNotesInRectCommand | ILXMRemoveNotesInRectCommand
): ILXMApplyScoreCommandResult => {
  if (
    command.type === LXMScoreCommandEnum.SetNotesInRect &&
    !isValidFret(command.fret)
  )
    return fail(
      'INVALID_FRET',
      `品位必须是 0 到 ${MAX_FRET} 的整数、弹奏标记 x 或延音标记 -`
    )

  const resolved = resolveCommandRange(document, command.range)
  if (!resolved.ok) return resolved
  const track = document.score.tracks.find(
    (candidate) => candidate.id === resolved.range.trackId
  )
  // resolve 已验证 track 存在；该守卫让函数在未来解析器契约变化时仍原子失败。
  if (!track) return fail('INVALID_TAB_CELL_RANGE', '目标轨道不存在')

  const targetBeatIds = new Set(resolved.range.beats.map((beat) => beat.beatId))
  const targetMeasureIds = new Set(
    resolved.range.beats.map((beat) => beat.measureId)
  )
  const targetStrings = Array.from(
    { length: resolved.range.endString - resolved.range.startString + 1 },
    (_, index) => resolved.range.startString + index
  )
  const factory = createDocumentIdFactory(document)
  const singleInputBeatId =
    command.type === LXMScoreCommandEnum.SetNotesInRect &&
    resolved.range.cellCount === 1
      ? resolved.range.beats[0]?.beatId
      : undefined
  const singleInputString =
    command.type === LXMScoreCommandEnum.SetNotesInRect &&
    resolved.range.cellCount === 1
      ? resolved.range.startString
      : undefined
  const trackAfterTechniqueCancellation = removeChordTraversalTechniquesAtCell(
    track,
    singleInputBeatId,
    singleInputString
  )
  let changed = trackAfterTechniqueCancellation !== track

  const nextMeasures = track.measures.map((measure) => {
    if (!targetMeasureIds.has(measure.id)) return measure
    const prepared =
      command.type === LXMScoreCommandEnum.SetNotesInRect &&
      command.inheritNumberedRhythm !== false &&
      resolved.range.beats.length === 1
        ? prepareTabInputRhythm(
            track,
            measure,
            resolved.range.beats[0]!.beatId,
            factory.createBeatId
          )
        : measure
    let measureChanged = prepared !== measure
    if (measureChanged) changed = true
    const nextBeats = prepared.beats.map((beat) => {
      if (!targetBeatIds.has(beat.id)) return beat

      if (command.type === LXMScoreCommandEnum.RemoveNotesInRect) {
        const nextNotes = isPureTabContinuationBeat(beat)
          ? []
          : beat.notes.filter((note) => !targetStrings.includes(note.string))
        if (nextNotes.length === beat.notes.length) return beat
        changed = true
        measureChanged = true
        // 删除最后一个 Note 后仍保持 notes；rest 转换只能由 beat.setKind 明确触发。
        return { ...beat, notes: nextNotes }
      }

      const replacingContinuation =
        command.fret !== '-' && isPureTabContinuationBeat(beat)
      let beatChanged = beat.kind === 'rest' || replacingContinuation
      const notesByString = new Map(
        (replacingContinuation ? [] : beat.notes).map((note) => [
          note.string,
          note
        ])
      )
      for (const string of targetStrings) {
        const existing = notesByString.get(string)
        if (!existing) {
          beatChanged = true
          notesByString.set(string, {
            id: factory.createNoteId(),
            string,
            fret: command.fret
          })
        } else if (existing.fret !== command.fret) {
          beatChanged = true
          notesByString.set(string, { ...existing, fret: command.fret })
        }
      }
      if (!beatChanged) return beat

      changed = true
      measureChanged = true
      // Map 保留已有 Note 顺序，新建 Note 按目标弦从 1 到 6 稳定追加。
      return {
        ...beat,
        kind: 'notes' as const,
        notes: [...notesByString.values()]
      }
    })
    return measureChanged ? { ...prepared, beats: nextBeats } : measure
  })

  if (!changed) return unchanged(document)

  return finalize(
    {
      ...document,
      documentRevision: document.documentRevision + 1,
      score: {
        ...document.score,
        tracks: document.score.tracks.map((candidate) =>
          candidate.id === track.id
            ? pruneInvalidTechniques({
                ...trackAfterTechniqueCancellation,
                measures: nextMeasures
              })
            : candidate
        )
      }
    },
    document,
    command
  )
}

/** 连续矩形和离散记号都按完整 Beat 编辑，且只提交一次历史。 */
const setBeatKinds = (
  document: ILXMDocument,
  command:
    | ILXMSetBeatKindCommand
    | ILXMSetBeatKindRangeCommand
    | ILXMSetBeatKindForBeatsCommand
): ILXMApplyScoreCommandResult => {
  const trackId =
    command.type === LXMScoreCommandEnum.SetBeatKindRange
      ? command.range.trackId
      : command.trackId
  const track = document.score.tracks.find(
    (candidate) => candidate.id === trackId
  )
  let beatIds: readonly string[]
  if (command.type === LXMScoreCommandEnum.SetBeatKindRange) {
    const resolved = resolveBeatRange(document, command.range)
    if (!resolved.ok) return fail(resolved.code, resolved.message)
    beatIds = resolved.range.beats.map((beat) => beat.beatId)
  } else if (command.type === LXMScoreCommandEnum.SetBeatKind) {
    const target = findTarget(document, command)
    if ('ok' in target) return target
    beatIds = [target.beat.id]
  } else {
    beatIds = command.beatIds
  }
  if (!track) return fail('TRACK_NOT_FOUND', '目标轨道不存在')
  const targetBeatIds = new Set(beatIds)
  const existingBeatIds = new Set(
    track.measures.flatMap((measure) => measure.beats.map((beat) => beat.id))
  )
  if (!targetBeatIds.size || beatIds.some((id) => !existingBeatIds.has(id)))
    return fail('INVALID_BEAT_RANGE', 'Beat 选区为空或包含失效的拍点')

  // 扫弦、琶音可依附在存储为 rest 的和弦拍上。先移除这些技巧，即使拍的内容无需改写。
  // 通用技巧清理随后删除失去端点的延音线及音符技巧，并保留其余合法技巧。
  const techniques =
    command.kind === 'rest'
      ? track.techniques.filter(
          (technique) =>
            !(
              (technique.type === 'strum' || technique.type === 'arpeggio') &&
              targetBeatIds.has(technique.beatId)
            )
        )
      : track.techniques
  let changed = false
  const measures = track.measures.map((measure) => {
    let measureChanged = false
    const beats = measure.beats.map((beat): ILXMBeat => {
      if (!targetBeatIds.has(beat.id)) return beat
      // 用户可在自动休止上再次选择休止符，明确写下这段静音，后续缩短小节须保留它。
      if (beat.kind === command.kind && !beat.capacityRest) return beat
      changed = true
      measureChanged = true
      const { capacityRest: _capacityRest, ...restored } = beat
      return command.kind === 'rest'
        ? { ...restored, kind: 'rest' as const, notes: [] }
        : { ...restored, kind: 'notes' as const }
    })
    return measureChanged ? { ...measure, beats } : measure
  })

  if (!changed && techniques.length === track.techniques.length)
    return unchanged(document)
  return finalize(
    {
      ...document,
      documentRevision: document.documentRevision + 1,
      score: {
        ...document.score,
        tracks: document.score.tracks.map((candidate) =>
          candidate.id === track.id
            ? pruneInvalidTechniques({ ...track, measures, techniques })
            : candidate
        )
      }
    },
    document,
    command
  )
}

/** 原子修改谱首或小节后的结构边界，并隐藏两种持久化位置的差异。 */
const setBarlineBoundary = (
  document: ILXMDocument,
  command: ILXMSetBarlineBoundaryCommand
): ILXMApplyScoreCommandResult => {
  const track = document.score.tracks.find(
    (candidate) => candidate.id === command.trackId
  )
  if (!track) return fail('TRACK_NOT_FOUND', '目标轨道不存在')

  if (command.boundary.kind === 'trackStart') {
    if (!TRACK_START_BARLINES.has(command.barline as ILXMTrackStartBarlineType))
      return fail(
        'INVALID_BARLINE_FOR_BOUNDARY',
        '谱首边界只支持无小节线或开始反复线'
      )
    const barline = command.barline as ILXMTrackStartBarlineType
    if (track.startBarline === barline) return unchanged(document)
    return finalize(
      {
        ...document,
        documentRevision: document.documentRevision + 1,
        score: {
          ...document.score,
          tracks: document.score.tracks.map((candidate) =>
            candidate.id === track.id
              ? { ...track, startBarline: barline }
              : candidate
          )
        }
      },
      document,
      command
    )
  }

  // 判别联合已经排除 trackStart；把稳定 ID 提取到局部变量，避免闭包回调丢失
  // TypeScript 对 command.boundary 的收窄结果，也让后续错误路径只依赖一个值。
  const targetMeasureId = command.boundary.measureId
  const measureIndex = track.measures.findIndex(
    (measure) => measure.id === targetMeasureId
  )
  if (measureIndex < 0)
    return fail('BARLINE_BOUNDARY_NOT_FOUND', '目标小节边界不存在')
  if (!MEASURE_BARLINES.has(command.barline as ILXMBarlineType))
    return fail('INVALID_BARLINE_FOR_BOUNDARY', '小节右边界不支持该小节线类型')
  const barline = command.barline as ILXMBarlineType
  if (
    measureIndex === track.measures.length - 1 &&
    (barline === 'repeatStart' || barline === 'repeatBoth')
  )
    return fail(
      'INVALID_BARLINE_FOR_BOUNDARY',
      '乐谱末尾没有可开始反复的后续小节'
    )
  const measure = track.measures[measureIndex]!
  if (measure.barline === barline) return unchanged(document)
  return finalize(
    replaceMeasure(document, track.id, measure.id, { ...measure, barline }),
    document,
    command
  )
}

/**
 * 新增、修改与删除技巧共享一个深 Module interface。
 *
 * 页面不需要知道目标解析、互斥矩阵或 ID 分配；所有候选先通过领域规则，再只复制
 * 目标 track 并进行最终两层校验。同拍扫弦/琶音先排除被替换项，update 另排除自身。
 */
const editTechnique = (
  document: ILXMDocument,
  command:
    | ILXMAddTechniqueCommand
    | ILXMUpdateTechniqueCommand
    | ILXMRemoveTechniqueCommand
): ILXMApplyScoreCommandResult => {
  const track = document.score.tracks.find(
    (candidate) => candidate.id === command.trackId
  )
  if (!track) return fail('TRACK_NOT_FOUND', '目标轨道不存在')

  if (command.type === LXMScoreCommandEnum.RemoveTechnique) {
    if (!track.techniques.some((item) => item.id === command.techniqueId))
      return fail('TECHNIQUE_NOT_FOUND', '目标技巧不存在')
    return finalize(
      {
        ...document,
        documentRevision: document.documentRevision + 1,
        score: {
          ...document.score,
          tracks: document.score.tracks.map((candidate) =>
            candidate.id === track.id
              ? {
                  ...track,
                  techniques: track.techniques.filter(
                    (item) => item.id !== command.techniqueId
                  )
                }
              : candidate
          )
        }
      },
      document,
      command
    )
  }

  const draft = command.technique
  if (
    'beatId' in draft &&
    track.measures.some((measure) =>
      measure.beats.some(
        (beat) => beat.id === draft.beatId && isPureTabContinuationBeat(beat)
      )
    )
  )
    return fail(
      'TECHNIQUE_TARGET_INVALID',
      '延音标记没有实际起音，不能添加弹奏技巧'
    )
  const replacements = track.techniques.filter(
    (item) =>
      (draft.type === 'strum' || draft.type === 'arpeggio') &&
      (item.type === 'strum' || item.type === 'arpeggio') &&
      item.beatId === draft.beatId
  )
  const existing =
    command.type === LXMScoreCommandEnum.UpdateTechnique
      ? track.techniques.find((item) => item.id === command.techniqueId)
      : replacements[0]
  if (
    command.type === LXMScoreCommandEnum.UpdateTechnique &&
    existing === undefined
  )
    return fail('TECHNIQUE_NOT_FOUND', '目标技巧不存在')

  // 完全重复新增是成功 no-op；它与“同一目标但参数冲突”是不同语义，必须在
  // validateTechnique 的冲突矩阵之前识别。
  if (
    command.type === LXMScoreCommandEnum.AddTechnique &&
    track.techniques.some((candidate) =>
      sameTechniqueDraft(candidate, command.technique)
    )
  )
    return unchanged(document)

  // Add 沿用目标技巧 ID；Update 沿用被编辑 ID，并移除目标 Beat 的其他扫弦/琶音。
  // 仅构造候选数组，校验失败时原文档及其中的技巧对象保持不变。
  const replacementIds = new Set(replacements.map((item) => item.id))
  const remaining = track.techniques.filter(
    (item) => item.id === existing?.id || !replacementIds.has(item.id)
  )
  const validation = validateTechnique(
    { ...track, techniques: remaining },
    draft,
    existing?.id
  )
  if (!validation.ok)
    return fail(validation.error.code, validation.error.message)

  if (
    existing &&
    sameTechniqueDraft(existing, draft) &&
    remaining.length === track.techniques.length
  )
    return unchanged(document)

  const technique = {
    ...draft,
    id: existing?.id ?? createDocumentIdFactory(document).createTechniqueId()
  } as (typeof track.techniques)[number]
  const techniques = existing
    ? remaining.map((item) => (item.id === existing.id ? technique : item))
    : [...remaining, technique]

  return finalize(
    {
      ...document,
      documentRevision: document.documentRevision + 1,
      score: {
        ...document.score,
        tracks: document.score.tracks.map((candidate) =>
          candidate.id === track.id ? { ...track, techniques } : candidate
        )
      }
    },
    document,
    command
  )
}

const setTraversalEndpoint = (
  document: ILXMDocument,
  command:
    | ILXMSetStrumEndpointCommand
    | ILXMSetArpeggioEndpointCommand
    | ILXMSetTraversalEndpointCommand
): ILXMApplyScoreCommandResult => {
  const track = document.score.tracks.find(
    (candidate) => candidate.id === command.trackId
  )
  if (!track) return fail('TRACK_NOT_FOUND', '目标轨道不存在')
  if (!isValidString(command.string))
    return fail(
      'INVALID_STRING',
      `弦序必须是 1 到 ${GUITAR_STRING_COUNT} 的整数`
    )

  // 既有单类型命令仍校验原有目标类型，混选命令才允许两种记号进入同一批次。
  const techniqueType =
    command.type === LXMScoreCommandEnum.SetStrumEndpoint
      ? 'strum'
      : command.type === LXMScoreCommandEnum.SetArpeggioEndpoint
        ? 'arpeggio'
        : undefined
  const techniquesById = new Map(
    track.techniques.map((item) => [item.id, item])
  )
  const updated = new Map<string, (typeof track.techniques)[number]>()
  for (const id of new Set(command.techniqueIds)) {
    const technique = techniquesById.get(id)
    if (!technique) return fail('TECHNIQUE_NOT_FOUND', '目标技巧不存在')
    if (techniqueType && technique.type !== techniqueType)
      return fail(
        'TECHNIQUE_TARGET_INVALID',
        techniqueType === 'strum'
          ? '只能修改扫弦技巧的弦线范围'
          : '只能修改琶音技巧的弦线范围'
      )
    if (technique.type !== 'strum' && technique.type !== 'arpeggio')
      return fail(
        'TECHNIQUE_TARGET_INVALID',
        '只能修改扫弦或琶音技巧的弦线范围'
      )
    if (technique[command.endpoint] === command.string) continue
    // 以原技巧为基底更新指定端点，保留 ID、对端和方向。每个候选都须满足至少两根弦。
    const next = { ...technique, [command.endpoint]: command.string }
    const validation = validateTechnique(track, next, id)
    if (!validation.ok)
      return fail(validation.error.code, validation.error.message)
    updated.set(id, next)
  }
  if (!updated.size) return unchanged(document)

  const techniques = track.techniques.map(
    (item) => updated.get(item.id) ?? item
  )
  // 整批只形成一个新版本。直接校验所有新端点与保留的技巧关系，若延音线失效则拒绝整批。
  return validateCommandDocument(
    {
      ...document,
      documentRevision: document.documentRevision + 1,
      score: {
        ...document.score,
        tracks: document.score.tracks.map((item) =>
          item === track ? { ...track, techniques } : item
        )
      }
    },
    document,
    command
  )
}

/** 应用所有领域命令；分发器本身不包含页面状态或历史逻辑。 */
const isNumberedVoiceCommand = (
  command: ILXMScoreCommand
): command is ILXMNumberedVoiceCommand => command.type.startsWith('numbered.')

const applyScoreCommandInternal = (
  document: ILXMDocument,
  command: ILXMScoreCommand
): ILXMApplyScoreCommandResult => {
  if (
    command.expectedRevision !== undefined &&
    command.expectedRevision !== document.documentRevision
  )
    return fail(
      command.type === LXMScoreCommandEnum.AddMeasureRepeat ||
        command.type === LXMScoreCommandEnum.ExpandMeasureRepeat
        ? 'STALE_MEASURE_REPEAT_PLAN'
        : 'STALE_NUMBERED_PLAN',
      '确认已过期，请重新预览'
    )
  if (
    command.type === LXMScoreCommandEnum.AddMeasureRepeat ||
    command.type === LXMScoreCommandEnum.ExpandMeasureRepeat
  ) {
    const track = document.score.tracks.find(
      (item) => item.id === command.trackId
    )
    if (!track) return fail('TRACK_NOT_FOUND', '轨道不存在')
    const index = track.measures.findIndex(
      (item) => item.id === command.measureId
    )
    const target = track.measures[index]
    if (!target) return fail('MEASURE_NOT_FOUND', '目标小节不存在')
    if (command.type === LXMScoreCommandEnum.ExpandMeasureRepeat) {
      if (!isMeasureRepeat(target)) return unchanged(document)
      const expanded = withoutMeasureRepeat(target)
      const result = finalize(
        replaceMeasure(document, track.id, target.id, expanded),
        document,
        command
      )
      const firstBeat = target.beats.reduce<ILXMBeat | undefined>(
        (first, beat) => (!first || beat.tick < first.tick ? beat : first),
        undefined
      )
      return result.ok && firstBeat
        ? {
            ...result,
            nextFocus: {
              trackId: track.id,
              measureId: target.id,
              beatId: firstBeat.id
            }
          }
        : result
    }
    if (isMeasureRepeat(target)) return unchanged(document)
    const preview = getMeasureRepeatAvailability(
      document.score,
      target.id,
      track.id
    )
    if (!preview.enabled) return fail('INVALID_MEASURE_REPEAT', preview.reason!)
    // 覆盖确认绑定到看到的版本，过期的预览不能替换后来写入的拍内内容。
    if (
      preview.replacement &&
      (!command.allowOverwrite || command.expectedRevision === undefined)
    )
      return fail(
        'MEASURE_REPEAT_OVERWRITE_REQUIRED',
        '目标小节已有内容，请先预览并确认替换。'
      )
    const snapshot = createMeasureRepeatSnapshot(
      track,
      track.measures[index - 1]!,
      target,
      createDocumentIdFactory(document)
    )
    return finalize(
      {
        ...document,
        documentRevision: document.documentRevision + 1,
        score: {
          ...document.score,
          tracks: document.score.tracks.map((item) =>
            item === track ? snapshot : item
          )
        }
      },
      document,
      command
    )
  }
  if (isNumberedVoiceCommand(command)) {
    const numbered = command as ILXMNumberedVoiceCommand
    if (
      numbered.expectedRevision !== undefined &&
      numbered.expectedRevision !== document.documentRevision
    )
      return fail('STALE_NUMBERED_PLAN', '简谱预览已过期，请重新确认')
    const track = document.score.tracks.find((t) => t.id === numbered.trackId)
    if (!track) return fail('TRACK_NOT_FOUND', '轨道不存在')
    const candidate = editNumberedTrack(
      track,
      numbered,
      createDocumentIdFactory(document)
    )
    if (!candidate.ok) return candidate
    if (!candidate.changed) return unchanged(document)
    const result = finalize(
      {
        ...document,
        documentRevision: document.documentRevision + 1,
        score: {
          ...document.score,
          tracks: document.score.tracks.map((t) =>
            t === track ? candidate.track : t
          )
        }
      },
      document,
      command
    )
    const focus =
      candidate.nextFocus ??
      (candidate.focusEventId ? { eventId: candidate.focusEventId } : undefined)
    return result.ok && focus && candidate.measureId
      ? {
          ...result,
          nextNumberedFocus: {
            trackId: track.id,
            measureId: candidate.measureId,
            ...('eventId' in focus
              ? {
                  eventId: focus.eventId,
                  ...(numbered.type === 'numbered.event.set' && numbered.itemId
                    ? { itemId: numbered.itemId }
                    : {})
                }
              : focus)
          }
        }
      : result
  }
  if (command.type === LXMScoreCommandEnum.ApplyRhythmPattern) {
    // 提交前重算，不能直接信任 UI 缓存的候选轨道。确认键绑定原始选区、模板和全文档，
    // 即使 revision 相同，换谱或外部内容变更也不能复用先前的“移除标记”授权。
    const plan = planRhythmPattern(document, command.target, command.templateId)
    if (!plan.ok) return fail(plan.code, plan.message)
    if (plan.confirmationKey !== command.expectedConfirmationKey)
      return fail('STALE_RHYTHM_PATTERN_PLAN', '选区已变化，请重新预览并确认。')
    const beatStrum = 'form' in plan.template
    if (plan.requiresConfirmation && command.allowOverwrite !== true) {
      const first =
        plan.track.measures.findIndex(
          (measure) => measure.id === plan.target.measureId
        ) + 1
      const last = first + plan.scopes.length - 1
      const range =
        first === last ? `第 ${first} 小节` : `第 ${first}–${last} 小节`
      const discarded = plan.perBeat.reduce(
        (count, beat) => count + beat.discardedCount,
        0
      )
      const marks = [
        ...new Set(plan.removedMarks.map((mark) => mark.name))
      ].join('、')
      return {
        ok: false,
        code: 'RHYTHM_PATTERN_OVERWRITE_CONFIRMATION_REQUIRED',
        message: `将用各小节的首拍音组套用「${plan.template.name}」，覆盖${range}的六线谱，移除 ${discarded} 处原音组或休止和 ${plan.removedMarks.length} 项标记${marks ? `（${marks}）` : ''}。确认后可一步撤销。`,
        removedMarkIds: plan.removedMarks.map((mark) => mark.id)
      }
    }
    if (
      !beatStrum &&
      plan.removedMarks.length &&
      command.allowRemoveMarks !== true
    )
      return {
        ok: false,
        code: 'RHYTHM_PATTERN_CONFIRMATION_REQUIRED',
        message: `将移除 ${plan.removedMarks.length} 项标记：${[...new Set(plan.removedMarks.map((m) => m.name))].join('、')}，请先确认调整。`,
        removedMarkIds: plan.removedMarks.map((m) => m.id)
      }
    if (
      !beatStrum &&
      plan.discardedTextCount &&
      command.allowDiscardMusicText !== true
    )
      return fail(
        'RHYTHM_PATTERN_TEXT_CONFIRMATION_REQUIRED',
        `应用会舍弃尾部内容及其 ${plan.discardedTextCount} 项${command.target.layer === 'numbered' ? '歌词' : '和弦'}。确认后可一步撤销。`
      )
    if (!plan.changed) return unchanged(document)
    const result = finalize(
      {
        ...document,
        documentRevision: document.documentRevision + 1,
        score: {
          ...document.score,
          tracks: document.score.tracks.map((t) =>
            t.id === command.target.trackId ? plan.track : t
          )
        }
      },
      document,
      command
    )
    if (!result.ok) return result
    const { trackId, measureId, eventId, beatId } = plan.focus
    return eventId
      ? { ...result, nextNumberedFocus: { trackId, measureId, eventId } }
      : beatId
        ? { ...result, nextFocus: { trackId, measureId, beatId } }
        : result
  }
  if (command.type === LXMScoreCommandEnum.ReplaceMusicTextRange) {
    const candidate = replaceMusicTextRange(
      document,
      command.range,
      command.text,
      createDocumentIdFactory(document)
    )
    if (!candidate.ok)
      return fail('INVALID_MUSIC_TEXT_RANGE', candidate.message)
    if (!candidate.changed) return unchanged(document)
    const score = {
      ...document.score,
      tracks: document.score.tracks.map((track) =>
        track.id === command.range.trackId ? candidate.track : track
      )
    }
    // 只在最后一个非空简谱事件被清空时补上显式行标记，与内容及关联记号一起撤销。
    if (
      command.preserveNumberedRow &&
      command.range.kind === 'numbered' &&
      getMusicTextRows(document).numbered &&
      !getMusicTextRows({ ...document, score }).numbered
    )
      score.meta = { ...score.meta, showNumberedRow: true }
    return finalize(
      {
        ...document,
        documentRevision: document.documentRevision + 1,
        score
      },
      document,
      command
    )
  }
  if (command.type === LXMScoreCommandEnum.PasteBeats) {
    const plan = planBeatPaste(document, command, command.clipboard)
    if (!plan.ok) return fail('INVALID_BEAT_OPERATION', plan.message)
    if (plan.confirmationKey !== command.expectedConfirmationKey)
      return fail('INVALID_BEAT_OPERATION', '粘贴预览已过期，请重新预览确认。')
    if (plan.requiresConfirmation && command.allowOverwrite !== true)
      return fail('INVALID_BEAT_OPERATION', '请先确认覆盖目标音乐内容。')
    const result = finalize(
      {
        ...document,
        documentRevision: document.documentRevision + 1,
        score: {
          ...document.score,
          tracks: document.score.tracks.map((t) =>
            t.id === command.trackId ? plan.track : t
          )
        }
      },
      document,
      command
    )
    return result.ok
      ? {
          ...result,
          nextFocus: plan.nextFocus,
          effects: [
            ...(result.effects ?? []),
            ...plan.effects.filter((e) => e.kind !== 'technique.removed'),
            {
              kind: 'beats.pasted',
              trackId: command.trackId,
              measureId: command.measureId,
              measureNumber:
                document.score.tracks
                  .find((t) => t.id === command.trackId)!
                  .measures.findIndex((m) => m.id === command.measureId) + 1,
              mode: command.mode,
              count: plan.count
            }
          ]
        }
      : result
  }
  if (command.type === LXMScoreCommandEnum.ExtendBeat) {
    const track = document.score.tracks.find((t) => t.id === command.trackId)
    if (!track) return fail('TRACK_NOT_FOUND', '目标轨道不存在')
    const result = extendBeat(
      track,
      command.measureId,
      command.beatId,
      createDocumentIdFactory(document)
    )
    if (!result.ok) return fail(result.code, result.message)
    if (!result.changed) return unchanged(document)
    const finalized = finalize(
      {
        ...document,
        documentRevision: document.documentRevision + 1,
        score: {
          ...document.score,
          tracks: document.score.tracks.map((t) =>
            t === track ? result.track : t
          )
        }
      },
      document,
      command
    )
    return finalized.ok
      ? {
          ...finalized,
          nextFocus: {
            trackId: track.id,
            measureId: command.measureId,
            beatId: result.focusBeatId
          }
        }
      : finalized
  }
  if (
    command.type === LXMScoreCommandEnum.SplitBeat ||
    command.type === LXMScoreCommandEnum.MergeBeats
  ) {
    const track = document.score.tracks.find((t) => t.id === command.trackId)
    if (!track) return fail('TRACK_NOT_FOUND', '目标轨道不存在')
    const result =
      command.type === LXMScoreCommandEnum.SplitBeat
        ? splitBeat(
            track,
            command.measureId,
            command.beatId,
            createDocumentIdFactory(document)
          )
        : mergeBeats(
            track,
            command.measureId,
            command.startBeatId,
            command.endBeatId
          )
    if (!result.ok) return fail('INVALID_BEAT_OPERATION', result.message)
    const finalized = finalize(
      {
        ...document,
        documentRevision: document.documentRevision + 1,
        score: {
          ...document.score,
          tracks: document.score.tracks.map((t) =>
            t === track ? result.track : t
          )
        }
      },
      document,
      command
    )
    if (!finalized.ok) return finalized
    return {
      ...finalized,
      nextFocus: {
        trackId: track.id,
        measureId: command.measureId,
        beatId: result.focusBeatId
      },
      effects: [
        ...(finalized.effects ?? []),
        {
          kind: 'beats.structured',
          trackId: track.id,
          measureId: command.measureId,
          measureNumber:
            track.measures.findIndex((m) => m.id === command.measureId) + 1,
          operation: command.type === 'beat.split' ? 'split' : 'merge',
          consumedTieCount: result.consumedTieCount
        }
      ]
    }
  }
  if (
    command.type === LXMScoreCommandEnum.SetNumbered ||
    command.type === LXMScoreCommandEnum.RemoveNumbered ||
    command.type === LXMScoreCommandEnum.SetNumberedSequence
  )
    return fail(
      'NUMBERED_INVALID',
      '旧简谱命令已停用，请使用独立简谱事件或时间范围'
    )

  if (
    command.type === LXMScoreCommandEnum.SetNotationInfo ||
    command.type === LXMScoreCommandEnum.SetScoreInfo
  ) {
    // 标题与作者一起规范化并验证，失败不留下部分修改。
    const text = (value: string, limit: number) =>
      hasMusicTextControlCharacter(value)
        ? null
        : value.trim() === ''
          ? ''
          : normalizeMusicText(value, limit)
    const title = text(command.title, 128),
      arranger = text(command.arranger, 64)
    if (title === null || arranger === null)
      return fail('INVALID_NOTATION_INFO', '歌曲名称或编谱作者格式不合法')
    const keyChanged = command.keySignature !== document.score.keySignature
    const intent =
      command.type === LXMScoreCommandEnum.SetScoreInfo
        ? command.tonality
        : undefined
    const present = Object.hasOwn(document.score.meta, SCORE_TONALITY_NAMESPACE)
    const previous = document.score.meta[SCORE_TONALITY_NAMESPACE]
    if (
      intent !== undefined &&
      intent !== null &&
      validateScoreTonality(intent)
    )
      return fail('INVALID_NOTATION_INFO', validateScoreTonality(intent)!)
    const candidate = intent === undefined ? previous : intent
    if (
      intent !== null &&
      (intent !== undefined || keyChanged) &&
      (intent !== undefined || present)
    ) {
      const invalid = validateScoreTonality(candidate)
      if (invalid && command.type === LXMScoreCommandEnum.SetScoreInfo)
        return fail(
          'INVALID_NOTATION_INFO',
          '请显式修复或清除调性资料后再修改数字 1。'
        )
      if (
        !invalid &&
        !tonalityMatchesKeySignature(
          candidate as ScoreTonalityV1,
          command.keySignature
        )
      )
        return fail(
          'INVALID_NOTATION_INFO',
          '曲谱调性与数字 1 不一致，请使用 SetScoreInfo 成组修改。'
        )
    }
    const meta = { ...document.score.meta }
    if (intent === null) delete meta[SCORE_TONALITY_NAMESPACE]
    else if (intent !== undefined)
      meta[SCORE_TONALITY_NAMESPACE] = structuredClone(intent)
    const nextScore = {
      ...document.score,
      title,
      arranger,
      keySignature: command.keySignature,
      meta
    }
    if (!LXMScoreSchema.safeParse(nextScore).success)
      return fail('INVALID_NOTATION_INFO', '调性或歌曲信息不合法')
    if (
      title === document.score.title &&
      arranger === document.score.arranger &&
      command.keySignature === document.score.keySignature &&
      semanticJsonEqual(meta, document.score.meta)
    )
      return unchanged(document)
    return finalize(
      {
        ...document,
        documentRevision: document.documentRevision + 1,
        score: nextScore
      },
      document,
      command
    )
  }
  if (
    command.type === LXMScoreCommandEnum.AddLyricVerse ||
    command.type === LXMScoreCommandEnum.AddNumberedRow
  ) {
    const rows = getMusicTextRows(document)
    const meta = { ...document.score.meta }
    if (command.type === LXMScoreCommandEnum.AddNumberedRow) {
      if (rows.numbered) return unchanged(document)
      meta.showNumberedRow = true
    } else {
      const count = command.first
        ? rows.lyricVerses
        : getLyricVerseCount(document)
      if (count === 4 || (command.first && count > 0))
        return unchanged(document)
      meta.lyricVerseCount = count + 1
    }
    return finalize(
      {
        ...document,
        documentRevision: document.documentRevision + 1,
        score: {
          ...document.score,
          meta
        }
      },
      document,
      command
    )
  }
  if (
    command.type === LXMScoreCommandEnum.RemoveNumberedRow ||
    command.type === LXMScoreCommandEnum.RemoveLyricVerse
  ) {
    const rows = getMusicTextRows(document)
    const meta = { ...document.score.meta }
    let tracks: ILXMTrack[]
    if (command.type === LXMScoreCommandEnum.RemoveNumberedRow) {
      if (!rows.numbered) return unchanged(document)
      delete meta.showNumberedRow
      tracks = document.score.tracks.map((track, index) =>
        index === 0 ? clearNumberedRow(track) : track
      )
    } else {
      const { verse } = command
      if (!Number.isInteger(verse) || verse < 1 || verse > rows.lyricVerses)
        return unchanged(document)
      if (rows.lyricVerses === 1) delete meta.lyricVerseCount
      else meta.lyricVerseCount = rows.lyricVerses - 1
      tracks = document.score.tracks.map((track) => ({
        ...track,
        measures: track.measures.map((measure) =>
          removeLyricVerse(measure, verse)
        )
      }))
    }
    return finalize(
      {
        ...document,
        documentRevision: document.documentRevision + 1,
        score: { ...document.score, meta, tracks }
      },
      document,
      command
    )
  }
  // 整批先规划，再使用同一 ID 工厂更新隔离分支；只 finalize 一次、增加一次 revision。
  if (command.type === LXMScoreCommandEnum.SetLyricSequence) {
    const plan = planLyricSequence(
      document,
      command,
      command.items,
      command.allowOverwrite
    )
    if (plan.issue) return fail('INVALID_LYRIC_SEQUENCE', plan.issue)
    if (!plan.changes) return unchanged(document)
    const track = document.score.tracks.find((t) => t.id === command.trackId)!
    const factory = createDocumentIdFactory(document)
    const numbered = createNumberedTrackRhythmContext(track)
    const candidates = new Map(track.measures.map((m) => [m.id, m]))
    for (const row of plan.rows) {
      if (row.status === 'same') continue
      const target = row.target!
      const result = editMeasureMusicText(
        candidates.get(target.measureId)!,
        {
          type: LXMScoreCommandEnum.SetLyric,
          ...target,
          text: row.item.kind === 'clear' ? '' : row.item.text
        },
        factory,
        numbered
      )
      if (!result.ok) return result
      candidates.set(target.measureId, result.measure)
    }
    return finalize(
      {
        ...document,
        documentRevision: document.documentRevision + 1,
        score: {
          ...document.score,
          tracks: document.score.tracks.map((t) =>
            t === track
              ? { ...t, measures: t.measures.map((m) => candidates.get(m.id)!) }
              : t
          )
        }
      },
      document,
      command
    )
  }
  if (
    command.type === LXMScoreCommandEnum.SetLyric ||
    command.type === LXMScoreCommandEnum.RemoveLyric ||
    command.type === LXMScoreCommandEnum.SetChordSymbol ||
    command.type === LXMScoreCommandEnum.RemoveChordSymbol
  ) {
    const track = document.score.tracks.find(
      (item) => item.id === command.trackId
    )
    if (!track) return fail('TRACK_NOT_FOUND', '目标轨道不存在')
    const measure = track.measures.find((item) => item.id === command.measureId)
    if (!measure) return fail('MEASURE_NOT_FOUND', '目标小节不存在')
    const result = editMeasureMusicText(
      measure,
      command,
      createDocumentIdFactory(document),
      command.type === LXMScoreCommandEnum.SetLyric
        ? createNumberedTrackRhythmContext(track)
        : undefined
    )
    if (!result.ok) return result
    return result.changed
      ? finalize(
          replaceMeasure(document, track.id, measure.id, result.measure),
          document,
          command
        )
      : unchanged(document)
  }
  if (
    command.type === LXMScoreCommandEnum.SetTuplet ||
    command.type === LXMScoreCommandEnum.RemoveTuplet
  ) {
    const track = document.score.tracks.find(
      (track) => track.id === command.trackId
    )
    if (!track) return fail('TRACK_NOT_FOUND', '目标轨道不存在')
    const measure = track.measures.find(
      (measure) => measure.id === command.measureId
    )
    if (!measure) return fail('MEASURE_NOT_FOUND', '目标小节不存在')
    const result = editMeasureTuplet(
      measure,
      command,
      createDocumentIdFactory(document),
      techniqueBeatIds(track)
    )
    if (!result.ok) return result
    if (!result.changed) return unchanged(document)
    return finalize(
      replaceMeasure(document, track.id, measure.id, result.measure),
      document,
      command
    )
  }
  if (
    command.type === LXMScoreCommandEnum.SetStrumEndpoint ||
    command.type === LXMScoreCommandEnum.SetArpeggioEndpoint ||
    command.type === LXMScoreCommandEnum.SetTraversalEndpoint
  )
    return setTraversalEndpoint(document, command)
  if (
    command.type === LXMScoreCommandEnum.AddTechnique ||
    command.type === LXMScoreCommandEnum.UpdateTechnique ||
    command.type === LXMScoreCommandEnum.RemoveTechnique
  )
    return editTechnique(document, command)
  if (command.type === LXMScoreCommandEnum.SetTimeSignature)
    return setTimeSignature(document, command)
  if (command.type === LXMScoreCommandEnum.SetMeasureDuration)
    return setMeasureDuration(document, command)
  if (command.type === LXMScoreCommandEnum.SetBarlineBoundary)
    return setBarlineBoundary(document, command)
  if (
    command.type === LXMScoreCommandEnum.SetBeatKindRange ||
    command.type === LXMScoreCommandEnum.SetBeatKindForBeats ||
    command.type === LXMScoreCommandEnum.SetBeatKind
  )
    return setBeatKinds(document, command)
  if (command.type === LXMScoreCommandEnum.SetTabContinuation) {
    const resolved = resolveBeatRange(document, command.range)
    if (!resolved.ok) return fail(resolved.code, resolved.message)
    const track = document.score.tracks.find(
      (item) => item.id === command.range.trackId
    )!
    const factory = createDocumentIdFactory(document)
    let candidate = document
    // 右到左规划，后续已选拍也作为实际内容受保护，禁止吞掉相邻选择。
    for (const cell of [...resolved.range.beats].reverse()) {
      const measure = candidate.score.tracks
        .find((item) => item.id === track.id)!
        .measures.find((item) => item.id === cell.measureId)!
      const next = planTabContinuation(
        track,
        measure,
        cell.beatId,
        factory.createBeatId,
        factory.createNoteId
      )
      if (!next)
        return fail(
          'INVALID_BEAT_OPERATION',
          '延音标记占一个单位拍；请先清理该时间窗内的后续内容、技巧或连音组'
        )
      if (next !== measure) {
        candidate = replaceMeasure(candidate, track.id, measure.id, next)
        candidate = {
          ...candidate,
          score: {
            ...candidate.score,
            tracks: candidate.score.tracks.map((item) =>
              item.id !== track.id
                ? item
                : {
                    ...item,
                    techniques: item.techniques.filter(
                      (technique) =>
                        !(
                          'beatId' in technique &&
                          technique.beatId === cell.beatId
                        )
                    )
                  }
            )
          }
        }
      }
    }
    if (candidate === document) return unchanged(document)
    candidate = {
      ...candidate,
      documentRevision: document.documentRevision + 1
    }
    return finalize(candidate, document, command)
  }
  if (
    command.type === LXMScoreCommandEnum.SetNotesInRect ||
    command.type === LXMScoreCommandEnum.RemoveNotesInRect
  )
    return editNotesInRect(document, command)
  if (command.type === LXMScoreCommandEnum.SetBeatRhythm)
    return setBeatRhythm(document, command)
  if (
    command.type === LXMScoreCommandEnum.SetNote ||
    command.type === LXMScoreCommandEnum.RemoveNote
  ) {
    const target = findTarget(document, command)
    if ('ok' in target) return target
    if (
      (command.type === LXMScoreCommandEnum.SetNote ||
        command.type === LXMScoreCommandEnum.RemoveNote) &&
      !isValidString(command.string)
    )
      return fail('INVALID_STRING', '弦号必须在 1 到 6 之间')
    if (
      command.type === LXMScoreCommandEnum.SetNote &&
      !isValidFret(command.fret)
    )
      return fail(
        'INVALID_FRET',
        `品位必须是 0 到 ${MAX_FRET} 的整数、弹奏标记 x 或延音标记 -`
      )
    const factory = createDocumentIdFactory(document)
    const preparedMeasure =
      command.type === LXMScoreCommandEnum.SetNote &&
      command.inheritNumberedRhythm !== false
        ? prepareTabInputRhythm(
            document.score.tracks.find(
              (track) => track.id === command.trackId
            )!,
            target.measure,
            target.beat.id,
            factory.createBeatId
          )
        : target.measure
    const preparedBeat = preparedMeasure.beats.find(
      (beat) => beat.id === target.beat.id
    )!
    let nextBeat: ILXMBeat
    if (command.type === LXMScoreCommandEnum.RemoveNote) {
      if (
        !isPureTabContinuationBeat(target.beat) &&
        !target.beat.notes.some((note) => note.string === command.string)
      )
        return unchanged(document)
      nextBeat = {
        ...target.beat,
        notes: isPureTabContinuationBeat(target.beat)
          ? []
          : target.beat.notes.filter((note) => note.string !== command.string)
      }
    } else {
      const replacingContinuation =
        command.fret !== '-' && isPureTabContinuationBeat(target.beat)
      const sourceNotes = replacingContinuation
        ? target.beat.notes.filter((note) => note.string === command.string)
        : target.beat.notes
      const existing = target.beat.notes.find(
        (note) => note.string === command.string
      )
      const hasChordTraversalAtCell = document.score.tracks.some(
        (track) =>
          track.id === command.trackId &&
          track.techniques.some(
            (technique) =>
              (technique.type === 'strum' || technique.type === 'arpeggio') &&
              technique.beatId === target.beat.id &&
              command.string >= technique.minString &&
              command.string <= technique.maxString
          )
      )
      if (
        target.beat.kind === 'notes' &&
        existing?.fret === command.fret &&
        !hasChordTraversalAtCell
      )
        return unchanged(document)
      const notes: ILXMNote[] = existing
        ? sourceNotes.map((note) =>
            note.string === command.string
              ? { ...note, fret: command.fret }
              : note
          )
        : [
            ...sourceNotes,
            {
              id: factory.createNoteId(),
              string: command.string,
              fret: command.fret
            }
          ]
      nextBeat = { ...preparedBeat, kind: 'notes', notes }
    }
    const trackWithEditedMeasure = replaceMeasure(
      document,
      command.trackId,
      command.measureId,
      {
        ...preparedMeasure,
        beats: preparedMeasure.beats.map((beat) =>
          beat.id === target.beat.id ? nextBeat : beat
        )
      }
    )
    const nextDocument =
      command.type === LXMScoreCommandEnum.SetNote
        ? {
            ...trackWithEditedMeasure,
            score: {
              ...trackWithEditedMeasure.score,
              tracks: trackWithEditedMeasure.score.tracks.map((track) =>
                track.id === command.trackId
                  ? removeChordTraversalTechniquesAtCell(
                      track,
                      target.beat.id,
                      command.string
                    )
                  : track
              )
            }
          }
        : trackWithEditedMeasure
    return finalize(nextDocument, document, command)
  }

  if (command.type === LXMScoreCommandEnum.SetTuning) {
    const track = document.score.tracks.find(
      (item) => item.id === command.trackId
    )
    if (!track) return fail('TRACK_NOT_FOUND', '目标轨道不存在')
    if (!validateTuning(command.tuning))
      return fail(
        'INVALID_TUNING',
        '调弦必须包含按 1 到 6 排列且与 MIDI 一致的六根弦'
      )
    if (JSON.stringify(track.tuning) === JSON.stringify(command.tuning))
      return unchanged(document)
    return finalize(
      {
        ...document,
        documentRevision: document.documentRevision + 1,
        score: {
          ...document.score,
          tracks: document.score.tracks.map((item) =>
            item.id === track.id
              ? {
                  ...item,
                  tuning: {
                    strings: command.tuning.strings.map((s) => ({ ...s }))
                  }
                }
              : item
          )
        }
      },
      document,
      command
    )
  }

  if (
    command.type === LXMScoreCommandEnum.SetCapo ||
    command.type === LXMScoreCommandEnum.SetPerformanceSettings
  ) {
    const track = document.score.tracks.find(
      (item) => item.id === command.trackId
    )
    if (!track) return fail('TRACK_NOT_FOUND', '目标轨道不存在')
    if (
      !Number.isInteger(command.capo) ||
      command.capo < 0 ||
      command.capo > 12
    )
      return fail('INVALID_CAPO', '变调夹必须是 0 到 12 的整数')
    const score = { ...document.score }
    let tempoChanged = false
    if (command.type === LXMScoreCommandEnum.SetPerformanceSettings) {
      const { tempoBpm, showTempoMark } = command
      if (
        (tempoBpm !== null &&
          (!Number.isInteger(tempoBpm) ||
            tempoBpm < MIN_SCORE_BPM ||
            tempoBpm > MAX_SCORE_BPM)) ||
        typeof showTempoMark !== 'boolean'
      )
        return fail(
          'INVALID_SCORE_TEMPO',
          `曲谱速度须留空或填写 ${MIN_SCORE_BPM}–${MAX_SCORE_BPM} 的整数`
        )
      // 演奏设置一次提交和撤销。留空时删除速度，默认可见时省略标记开关，兼容旧谱格式。
      tempoChanged =
        (score.tempoBpm ?? null) !== tempoBpm ||
        (score.showTempoMark ?? true) !== showTempoMark
      if (tempoBpm === null) delete score.tempoBpm
      else score.tempoBpm = tempoBpm
      if (showTempoMark) delete score.showTempoMark
      else score.showTempoMark = false
    }
    if (track.capo === command.capo && !tempoChanged) return unchanged(document)
    return finalize(
      {
        ...document,
        documentRevision: document.documentRevision + 1,
        score: {
          ...score,
          tracks:
            track.capo === command.capo
              ? score.tracks
              : score.tracks.map((item) =>
                  item.id === track.id ? { ...item, capo: command.capo } : item
                )
        }
      },
      document,
      command
    )
  }

  if (command.type === LXMScoreCommandEnum.SetSectionLabel) {
    const track = document.score.tracks.find(
      (item) => item.id === command.trackId
    )
    const measure = track?.measures.find(
      (item) => item.id === command.measureId
    )
    if (!track) return fail('TRACK_NOT_FOUND', '目标轨道不存在')
    if (!measure) return fail('MEASURE_NOT_FOUND', '目标小节不存在')
    if (command.label !== null && hasMusicTextControlCharacter(command.label))
      return fail(
        'INVALID_SECTION_LABEL',
        '段落标记须为单行文字，最多 32 个字符'
      )
    const label =
      command.label === null || command.label.trim() === ''
        ? ''
        : normalizeMusicText(command.label, 32)
    if (label === null)
      return fail(
        'INVALID_SECTION_LABEL',
        '段落标记须为单行文字，最多 32 个字符'
      )
    if ((measure.sectionLabel ?? '') === label) return unchanged(document)
    const nextMeasure = label
      ? { ...measure, sectionLabel: label }
      : (() => {
          const { sectionLabel: _removed, ...rest } = measure
          return rest
        })()
    return finalize(
      replaceMeasure(document, track.id, measure.id, nextMeasure),
      document,
      command
    )
  }

  const track = document.score.tracks.find(
    (item) => item.id === command.trackId
  )
  if (!track) return fail('TRACK_NOT_FOUND', '目标轨道不存在')
  const factory = createDocumentIdFactory(document)
  if (
    command.type === LXMScoreCommandEnum.UpsertRepeatEndingGroup ||
    command.type === LXMScoreCommandEnum.UpsertRepeatEnding ||
    command.type === LXMScoreCommandEnum.DeleteRepeatEnding ||
    command.type === LXMScoreCommandEnum.DeleteRepeatEndingGroup
  ) {
    const groups = [...(track.repeatEndingGroups ?? [])]
    if (command.type === LXMScoreCommandEnum.UpsertRepeatEndingGroup) {
      const [issue] = validateRepeatEndingGroup(track, command.group).issues
      if (issue) return fail('INVALID_REPEAT_ENDING', issue.message)
      const groupIndex = groups.findIndex(({ id }) => id === command.group.id)
      const previous = groups[groupIndex]
      // 先校验完整草稿，再分配新身份。换遍次、调整边界与删除房子共用一份新快照，
      // 无须保存逐房修改之间的无效状态，已有房子保留 ID，撤销也只需恢复一份旧快照。
      const updated = {
        ...command.group,
        id: command.group.id || factory.createRepeatEndingGroupId(),
        endings: command.group.endings.map((ending) => ({
          ...ending,
          id: ending.id || factory.createRepeatEndingId(),
          passes: [...ending.passes].sort((a, b) => a - b)
        }))
      }
      if (previous && JSON.stringify(previous) === JSON.stringify(updated))
        return unchanged(document)
      groups[groupIndex < 0 ? groups.length : groupIndex] = updated
    } else if (command.type === LXMScoreCommandEnum.UpsertRepeatEnding) {
      const { group, ending } = command
      const groupIndex = groups.findIndex(({ id }) => id === group.id)
      const previous = groups[groupIndex]
      if (group.id && !previous)
        return fail('INVALID_REPEAT_ENDING', '反复组已不存在')
      const endings = [...(previous?.endings ?? [])]
      const endingIndex = endings.findIndex(({ id }) => id === ending.id)
      if (ending.id && endingIndex < 0)
        return fail('INVALID_REPEAT_ENDING', '此房子已不存在或不属于此组')
      // 命令只应用本次的一个房子，已有同组的其它房子以当前文档为准，防止草稿覆盖它们。
      const next = {
        ...ending,
        id: ending.id || factory.createRepeatEndingId(),
        passes: [...ending.passes].sort((a, b) => a - b)
      }
      endings[endingIndex < 0 ? endings.length : endingIndex] = next
      const updated = {
        ...group,
        id: group.id || factory.createRepeatEndingGroupId(),
        endings
      }
      groups[groupIndex < 0 ? groups.length : groupIndex] = updated
      const [issue] = inspectRepeatEndingGroups(track.measures, groups).issues
      if (issue) return fail('INVALID_REPEAT_ENDING', issue.message)
      if (previous && JSON.stringify(previous) === JSON.stringify(updated))
        return unchanged(document)
    } else if (command.type === LXMScoreCommandEnum.DeleteRepeatEnding) {
      const groupIndex = groups.findIndex(({ endings }) =>
        endings.some(({ id }) => id === command.endingId)
      )
      if (groupIndex < 0)
        return fail('INVALID_REPEAT_ENDING', '要删除的反复房子已不存在')
      const group = groups[groupIndex]!
      // 即使删掉最后一个房子也保留组和缺房遍次，便于从试听返回补房。
      groups[groupIndex] = {
        ...group,
        endings: group.endings.filter(({ id }) => id !== command.endingId)
      }
    } else {
      const groupIndex = groups.findIndex(({ id }) => id === command.groupId)
      if (groupIndex < 0)
        return fail('INVALID_REPEAT_ENDING', '要删除的反复组已不存在')
      groups.splice(groupIndex, 1)
    }
    const { repeatEndingGroups: _before, ...rest } = track
    const nextTrack = groups.length
      ? { ...track, repeatEndingGroups: groups }
      : rest
    return finalize(
      {
        ...document,
        documentRevision: document.documentRevision + 1,
        score: {
          ...document.score,
          tracks: document.score.tracks.map((item) =>
            item === track ? nextTrack : item
          )
        }
      },
      document,
      command
    )
  }
  if (
    command.type === LXMScoreCommandEnum.SetJumpMark ||
    command.type === LXMScoreCommandEnum.RemoveJumpMark
  ) {
    const index = createJumpMarkIndex(track.measures)
    const id =
      command.type === LXMScoreCommandEnum.SetJumpMark
        ? command.mark.id
        : command.markId
    const previous = id ? index.byId.get(id) : undefined
    if (
      (id || command.type === LXMScoreCommandEnum.RemoveJumpMark) &&
      !previous
    )
      return fail('INVALID_JUMP_MARK', '要编辑的跳转记号已不存在')

    let targetId: string | undefined
    let applied: ILXMJumpMark | undefined
    if (command.type === LXMScoreCommandEnum.SetJumpMark) {
      const targetIndex = track.measures.findIndex(
        ({ id }) => id === command.measureId
      )
      const target = track.measures[targetIndex]
      if (!target) return fail('MEASURE_NOT_FOUND', '目标小节不存在')
      if (
        target.jumpMarks?.some(
          (mark) =>
            mark.id !== id &&
            getJumpMarkSide(mark.kind) === getJumpMarkSide(command.mark.kind)
        )
      )
        return fail(
          'INVALID_JUMP_MARK',
          '这个小节的同一端已有记号，请编辑现有记号'
        )
      targetId = target.id
      // 移动与新增都从目标小节判定可达范围，已有配对 ID 随记号保留并重新校验。
      applied = resolveJumpMarkDraft(
        { ...command.mark, id: id || factory.createJumpMarkId() },
        index,
        targetIndex
      )
      if (
        previous?.measureId === targetId &&
        previous.mark.kind === applied.kind &&
        getJumpMarkFields(applied.kind).every(
          (field) => previous.mark[field] === applied?.[field]
        )
      )
        return unchanged(document)
    }
    // 一次提交完成移出和移入，撤销还原原小节和配对；外部引用保留相同身份。
    const measures = track.measures.map((measure) => {
      if (measure.id !== previous?.measureId && measure.id !== targetId)
        return measure
      const { jumpMarks, ...rest } = measure
      const marks = (jumpMarks ?? []).filter((mark) => mark.id !== id)
      if (measure.id === targetId && applied) marks.push(applied)
      return marks.length ? { ...rest, jumpMarks: marks } : rest
    })
    return finalize(
      {
        ...document,
        score: {
          ...document.score,
          tracks: document.score.tracks.map((item) =>
            item === track ? { ...track, measures } : item
          )
        }
      },
      document,
      command
    )
  }
  if (command.type === LXMScoreCommandEnum.CopyMeasureRange) {
    const start = track.measures.findIndex(
      (m) => m.id === command.sourceStartMeasureId
    )
    const end = track.measures.findIndex(
      (m) => m.id === command.sourceEndMeasureId
    )
    if (start < 0 || end < 0 || start > end)
      return fail('MEASURE_RANGE_INVALID', '复制小节范围必须按谱面顺序连续')
    const anchor =
      command.afterMeasureId === undefined
        ? -1
        : track.measures.findIndex((m) => m.id === command.afterMeasureId)
    if (command.afterMeasureId !== undefined && anchor < 0)
      return fail('MEASURE_NOT_FOUND', '插入位置小节不存在')
    // 允许把副本紧接源范围之后插入；仅禁止落在源范围内部。
    if (anchor >= start && anchor < end)
      return fail('MEASURE_RANGE_INVALID', '插入位置不能位于复制源范围内')
    if (hasNumberedCrossBarAfter(track.measures[anchor]))
      return fail(
        'MEASURE_RANGE_INVALID',
        '不能在跨小节简谱连音组的两个小节之间插入副本'
      )
    const sourceMeasures = track.measures.slice(start, end + 1)
    if (
      cutsNumberedCrossBar(
        track,
        new Set(sourceMeasures.map((measure) => measure.id))
      )
    )
      return fail(
        'MEASURE_RANGE_INVALID',
        '请同时复制跨小节简谱连音组涉及的两个小节'
      )
    const measureIds = new Map(
      sourceMeasures.map((measure) => [measure.id, factory.createMeasureId()])
    )
    const copiedMeasures: ILXMMeasure[] = []
    const numberedCopy = copyNumberedVoices(
      track,
      sourceMeasures,
      factory,
      measureIds
    )
    const jumpIds = new Map(
      sourceMeasures.flatMap((measure) =>
        (measure.jumpMarks ?? []).map(
          (mark) => [mark.id, factory.createJumpMarkId()] as const
        )
      )
    )

    sourceMeasures.forEach((copySource, sourceOffset) => {
      const copiedBeats = copySource.beats.map((beat) => ({
        ...beat,
        id: factory.createBeatId(),
        rhythm: { ...beat.rhythm },
        notes: beat.notes.map((note) => ({
          ...note,
          id: factory.createNoteId()
        }))
      }))
      const beatIds = new Map(
        copySource.beats.map((beat, index) => [beat.id, copiedBeats[index]!.id])
      )
      copiedMeasures.push({
        ...copySource,
        ...copyMeasureRepeatFields(copySource),
        ...copyMeasureJumpMarks(copySource, jumpIds),
        timeSignature: { ...copySource.timeSignature },
        numberedVoice: numberedCopy.voices[sourceOffset]!,
        id: measureIds.get(copySource.id)!,
        beats: copiedBeats,
        barline: copySource.barline,
        tuplets: copySource.tuplets.map((group) => ({
          ...group,
          id: factory.createTupletId(),
          ratio: { ...group.ratio },
          beatIds: group.beatIds.map((id) => beatIds.get(id)!)
        })),
        lyrics: copySource.lyrics.map((lyric) => ({
          ...lyric,
          id: factory.createLyricId(),
          eventId: numberedCopy.ids.get(lyric.eventId)!
        })),
        chordSymbols: copySource.chordSymbols.map((symbol) => ({
          ...symbol,
          id: factory.createChordSymbolId(),
          beatId: beatIds.get(symbol.beatId)!,
          chord: {
            ...symbol.chord,
            diagram: symbol.chord.diagram
              ? cloneChordDiagram(symbol.chord.diagram)
              : null
          }
        }))
      })
    })
    // 全范围共享映射，范围内跨小节连接与区间只复制一次。
    const copied = copyMeasureRangeTechniques(
      track,
      sourceMeasures,
      copiedMeasures,
      factory
    )
    const effects: ILXMCommandEffect[] = [
      ...collectNumberedMarkOmissionEffects(
        document,
        track.id,
        sourceMeasures[0]!.id,
        numberedCopy.omittedMarks
      ),
      ...copied.effects,
      {
        kind: 'measures.copied',
        trackId: track.id,
        measureId: sourceMeasures[0]!.id,
        measureNumber: start + 1,
        endMeasureNumber: end + 1,
        afterMeasureNumber: anchor + 1,
        count: copiedMeasures.length
      }
    ]
    const nextMeasures = [...track.measures]
    nextMeasures.splice(anchor + 1, 0, ...copiedMeasures)
    const nextTrack = pruneInvalidTechniques({
      ...track,
      measures: nextMeasures,
      numberedMarks: [...track.numberedMarks, ...numberedCopy.marks],
      techniques: [...track.techniques, ...copied.techniques]
    })
    // 新副本不能被清理悄悄吞掉；目标已有区间冲突时整次复制原子拒绝。
    const retained = new Set(nextTrack.techniques.map((t) => t.id))
    if (copied.techniques.some((t) => !retained.has(t.id)))
      return fail(
        'TECHNIQUE_CONFLICT',
        '复制技巧与插入位置的现有关系冲突，请更换插入位置'
      )
    const nextDocument = {
      ...document,
      documentRevision: document.documentRevision + 1,
      score: {
        ...document.score,
        tracks: document.score.tracks.map((item) =>
          item.id === track.id ? nextTrack : item
        )
      }
    }
    const result = finalize(nextDocument, document, command)
    return result.ok && result.changed && effects.length > 0
      ? { ...result, effects: [...(result.effects ?? []), ...effects] }
      : result
  }
  if (command.type === LXMScoreCommandEnum.RemoveMeasure) {
    if (!track.measures.some((measure) => measure.id === command.measureId))
      return fail('MEASURE_NOT_FOUND', '目标小节不存在')
    if (track.measures.length <= 1)
      return fail('CANNOT_REMOVE_LAST_MEASURE', '至少需要保留一个小节')
    if (cutsNumberedCrossBar(track, new Set([command.measureId])))
      return fail('NUMBERED_INVALID', '请先移除跨小节简谱连音组，再删除此小节')
    const measures = track.measures.filter(
      (measure) => measure.id !== command.measureId
    )
    const { playbackReplay, ...trackWithoutReplay } = track
    // 删掉任一重奏端点就取消整条指令，不把它改绑到相邻小节。区间内部的小节
    // 由两个端点之间的书写顺序决定，删除中间项时只缩短重奏段。
    const removesReplay =
      playbackReplay &&
      (command.measureId === playbackReplay.afterMeasureId ||
        command.measureId === playbackReplay.fromMeasureId ||
        command.measureId === playbackReplay.throughMeasureId)
    const nextTrack = pruneInvalidTechniques({
      ...withoutRepeatEndingMeasure(
        removesReplay ? trackWithoutReplay : track,
        command.measureId
      ),
      measures
    })
    return finalize(
      {
        ...document,
        documentRevision: document.documentRevision + 1,
        score: {
          ...document.score,
          tracks: document.score.tracks.map((item) =>
            item.id === track.id ? nextTrack : item
          )
        }
      },
      document,
      command
    )
  }
  const sourceIndex =
    command.type === LXMScoreCommandEnum.CopyMeasure
      ? track.measures.findIndex((measure) => measure.id === command.measureId)
      : command.afterMeasureId === undefined
        ? -1
        : track.measures.findIndex(
            (measure) => measure.id === command.afterMeasureId
          )
  if (command.type === LXMScoreCommandEnum.CopyMeasure && sourceIndex < 0)
    return fail('MEASURE_NOT_FOUND', '目标小节不存在')
  if (
    command.type === LXMScoreCommandEnum.InsertMeasure &&
    command.afterMeasureId !== undefined &&
    sourceIndex < 0
  )
    return fail('MEASURE_NOT_FOUND', '目标小节不存在')
  const source = track.measures[Math.max(sourceIndex, 0)]
  if (!source) return fail('MEASURE_NOT_FOUND', '轨道没有可继承拍号的小节')
  if (
    command.type === LXMScoreCommandEnum.CopyMeasure &&
    cutsNumberedCrossBar(track, new Set([source.id]))
  )
    return fail(
      'MEASURE_RANGE_INVALID',
      '请同时复制跨小节简谱连音组涉及的两个小节'
    )
  if (sourceIndex >= 0 && hasNumberedCrossBarAfter(source))
    return fail(
      'NUMBERED_INVALID',
      '不能在跨小节简谱连音组的两个小节之间插入小节'
    )
  let inserted: ILXMMeasure
  let numberedCopies: typeof track.numberedMarks = []
  let numberedOmittedMarks: typeof track.numberedMarks = []
  if (command.type === LXMScoreCommandEnum.CopyMeasure) {
    const copySource = track.measures[sourceIndex]!
    const numberedCopy = copyNumberedVoices(track, [copySource], factory)
    numberedCopies = numberedCopy.marks
    numberedOmittedMarks = numberedCopy.omittedMarks
    const copiedBeats = copySource.beats.map((beat) => ({
      ...beat,
      id: factory.createBeatId(),
      rhythm: { ...beat.rhythm },
      notes: beat.notes.map((note) => ({
        ...note,
        id: factory.createNoteId()
      }))
    }))
    const beatIds = new Map(
      copySource.beats.map((beat, index) => [beat.id, copiedBeats[index]!.id])
    )
    inserted = {
      ...copySource,
      ...copyMeasureRepeatFields(copySource),
      ...copyMeasureJumpMarks(
        copySource,
        new Map(
          (copySource.jumpMarks ?? []).map((mark) => [
            mark.id,
            factory.createJumpMarkId()
          ])
        )
      ),
      timeSignature: { ...copySource.timeSignature },
      numberedVoice: numberedCopy.voices[0]!,
      tuplets: copySource.tuplets.map((group) => ({
        ...group,
        id: factory.createTupletId(),
        ratio: { ...group.ratio },
        beatIds: group.beatIds.map((id) => beatIds.get(id)!)
      })),
      id: factory.createMeasureId(),
      barline: 'single',
      lyrics: copySource.lyrics.map((lyric) => ({
        ...lyric,
        id: factory.createLyricId(),
        eventId: numberedCopy.ids.get(lyric.eventId)!
      })),
      chordSymbols: copySource.chordSymbols.map((symbol) => ({
        ...symbol,
        id: factory.createChordSymbolId(),
        beatId: beatIds.get(symbol.beatId)!,
        chord: {
          ...symbol.chord,
          diagram: symbol.chord.diagram
            ? cloneChordDiagram(symbol.chord.diagram)
            : null
        }
      })),
      beats: copiedBeats
    }
  } else {
    const rests = createMeasureRestBeats(
      source.timeSignature,
      factory.createBeatId
    )
    if (!rests)
      return fail('RHYTHM_NOT_REPRESENTABLE', '该拍号容量无法创建默认休止小节')
    inserted = {
      id: factory.createMeasureId(),
      timeSignature: { ...source.timeSignature },
      barline: 'single',
      chordSymbols: [],
      lyrics: [],
      tuplets: [],
      numberedVoice: { events: [], tuplets: [] },
      beats: rests
    }
  }
  const copied =
    command.type === LXMScoreCommandEnum.CopyMeasure
      ? copyMeasureTechniques(track, source, inserted, factory)
      : { techniques: [], effects: [] }
  const effects = [
    ...collectNumberedMarkOmissionEffects(
      document,
      track.id,
      source.id,
      numberedOmittedMarks
    ),
    ...copied.effects
  ]
  const nextMeasures = [...track.measures]
  nextMeasures.splice(sourceIndex + 1, 0, inserted)
  const result = finalize(
    {
      ...document,
      documentRevision: document.documentRevision + 1,
      score: {
        ...document.score,
        tracks: document.score.tracks.map((item) =>
          item.id === track.id
            ? pruneInvalidTechniques({
                ...track,
                measures: nextMeasures,
                numberedMarks: [...track.numberedMarks, ...numberedCopies],
                techniques: [...track.techniques, ...copied.techniques]
              })
            : item
        )
      }
    },
    document,
    command
  )
  return result.ok && result.changed && effects.length > 0
    ? { ...result, effects: [...(result.effects ?? []), ...effects] }
    : result
}

/** 影响报告和文档提交共享一次命令结果，失败与 no-op 不产生虚假提示。 */
export const applyScoreCommand = (
  document: ILXMDocument,
  command: ILXMScoreCommand
): ILXMApplyScoreCommandResult => {
  const result = applyScoreCommandInternal(document, command)
  if (!result.ok || !result.changed) return result
  const effects = [
    ...(result.effects ?? []),
    ...collectCommandEffects(document, result.document, command).filter(
      // 延续命令把长休止拆出一拍，并未压缩后续音乐时长。
      (effect) =>
        command.type !== LXMScoreCommandEnum.ExtendBeat ||
        effect.kind !== 'beat.compressed'
    )
  ]
  const unique = [
    ...new Map(effects.map((e) => [JSON.stringify(e), e])).values()
  ]
  return unique.length > 0 ? { ...result, effects: unique } : result
}
