/** 技巧的横向占位在断行前确定，与最终模板共用文字和图元尺寸。 */
import type { ILXMFret, ILXMTrack } from '../../core/types'
import {
  LXM_FRET_TEXT_FONT_SIZE,
  LXM_FRET_TEXT_HALO_WIDTH,
  LXM_NATURAL_HARMONIC_TEXT_FONT_SIZE,
  LXM_TECHNIQUE_ARROW_HEIGHT,
  LXM_TECHNIQUE_ARROW_WIDTH,
  LXM_TECHNIQUE_FRET_GAP_X,
  LXM_TECHNIQUE_TEXT_FONT_SIZE,
  LXM_TECHNIQUE_TEXT_HIT_FONT_SIZE,
  LXM_TECHNIQUE_TEXT_HALO_WIDTH,
  LXM_TECHNIQUE_CURVE_WING_WIDTH,
  LXM_TECHNIQUE_CURVE_INK_GAP
} from '../layout-constants'
import { getTextBounds } from './technique-geometry'

export const TECHNIQUE_WAVE_MIN_WIDTH = 12
export const TECHNIQUE_WAVE_MAX_WIDTH = 20
/** 推弦与叠加揉弦共用抬升高度，紧凑调整不能使二者终点错位。 */
export const TECHNIQUE_BEND_RISE = 12
export const TECHNIQUE_BEND_RUN = 10
export const TECHNIQUE_LABEL_GAP = 3

/** 推弦叠加揉弦时从 Full 的右侧展开，避免把整段揉弦抬到标签上方。 */
export const vibratoStartOffset = (half: number, hasBend: boolean): number =>
  half +
  LXM_TECHNIQUE_FRET_GAP_X +
  (hasBend
    ? TECHNIQUE_BEND_RUN +
      // 文字缩小不移动既有揉弦的点击区；保留原 Full/half 的展开起点。
      Math.max(
        techniqueLabelWidth('Full', LXM_TECHNIQUE_TEXT_HIT_FONT_SIZE),
        techniqueLabelWidth('1/2', LXM_TECHNIQUE_TEXT_HIT_FONT_SIZE)
      ) /
        2 +
      6
    : 0)

export interface TechniqueInsets {
  left: number
  right: number
}

/** 统一使用完整字形与白色描边，不能把两位品位当作固定 6px 半宽。 */
export const fretHalfWidth = (fret: ILXMFret, natural = false): number =>
  getTextBounds(
    {
      text: natural ? `<${fret}>` : String(fret),
      x: 0,
      y: 0,
      fontSize: natural
        ? LXM_NATURAL_HARMONIC_TEXT_FONT_SIZE
        : LXM_FRET_TEXT_FONT_SIZE,
      textAnchor: 'middle'
    },
    LXM_FRET_TEXT_HALO_WIDTH
  ).width / 2

export const strumOffsetFromFrets = (widestFretHalf: number): number =>
  widestFretHalf + LXM_TECHNIQUE_FRET_GAP_X + LXM_TECHNIQUE_ARROW_WIDTH / 2

export const techniqueLabelWidth = (
  label: string,
  fontSize = LXM_TECHNIQUE_TEXT_FONT_SIZE
): number =>
  getTextBounds({
    text: label,
    x: 0,
    y: 0,
    fontSize,
    textAnchor: 'start'
  }).width

/** 击/勾弦标签与最终 SVG 共用字号和描边，断行前就预留完整可见宽度。 */
export const curveLabelWidth = (label: 'H' | 'P'): number =>
  techniqueLabelWidth(label) + LXM_TECHNIQUE_TEXT_HALO_WIDTH * 2

/** 多个同拍技巧取最严格占位，避免叠加宽度造成不必要的稀疏排版。 */
export const buildTechniqueInsets = (
  track: ILXMTrack
): ReadonlyMap<string, TechniqueInsets> => {
  const beats = new Map(
    track.measures.flatMap((measure) =>
      measure.beats.map((beat) => [beat.id, beat])
    )
  )
  const notes = new Map(
    track.measures.flatMap((m) =>
      m.beats.flatMap((b) =>
        b.notes.map((n) => [n.id, { note: n, beatId: b.id }] as const)
      )
    )
  )
  const naturalNotes = new Set(
    track.techniques.flatMap((t) =>
      t.type === 'naturalHarmonic' ? [t.fromNoteId] : []
    )
  )
  const result = new Map<string, TechniqueInsets>()
  const bendNotes = new Set(
    track.techniques.flatMap((t) => (t.type === 'bend' ? [t.fromNoteId] : []))
  )
  const reserve = (beatId: string, left: number, right: number) => {
    const old = result.get(beatId)
    result.set(beatId, {
      left: Math.max(old?.left ?? 0, left),
      right: Math.max(old?.right ?? 0, right)
    })
  }
  for (const t of track.techniques) {
    if (t.type === 'palmMute' || t.type === 'letRing') {
      reserve(
        t.fromBeatId,
        0,
        techniqueLabelWidth(t.type === 'palmMute' ? 'P.M.' : 'let ring') +
          TECHNIQUE_LABEL_GAP +
          2
      )
      continue
    }
    if (t.type === 'strum' && t.showFrets) {
      const beat = beats.get(t.beatId)
      if (beat) {
        const half = Math.max(
          0,
          ...beat.notes.map((note) =>
            fretHalfWidth(note.fret, naturalNotes.has(note.id))
          )
        )
        reserve(
          t.beatId,
          strumOffsetFromFrets(half) + LXM_TECHNIQUE_ARROW_WIDTH / 2,
          0
        )
      }
      continue
    }
    if (t.type === 'strum' || t.type === 'arpeggio') continue
    if (!('fromNoteId' in t)) continue
    const target = notes.get(t.fromNoteId)
    if (!target) continue
    const half = fretHalfWidth(
      target.note.fret,
      naturalNotes.has(target.note.id)
    )
    const start = half + LXM_TECHNIQUE_FRET_GAP_X
    if (t.type === 'hammerOn' || t.type === 'pullOff' || t.type === 'tie') {
      const end = notes.get(t.toNoteId)
      if (!end) continue
      // 标签位于两音中心；两侧都必须容纳同拍最宽品位，不能只测目标弦。
      const beatHalf = (beatId: string) =>
        Math.max(
          0,
          ...(beats.get(beatId)?.notes ?? []).map((note) =>
            fretHalfWidth(note.fret, naturalNotes.has(note.id))
          )
        )
      const labelWidth =
        t.type === 'tie'
          ? 0
          : curveLabelWidth(t.type === 'hammerOn' ? 'H' : 'P')
      const crowded = [target, end].some(({ note, beatId }) =>
        beats.get(beatId)?.notes.some((n) => n.string === note.string - 1)
      )
      if (t.type === 'tie' && !crowded) continue
      // 相邻弦已有数字时，弧线端点局部内收；预留标签及两段弧翼的真实空间。
      const labelHalf = crowded
        ? (labelWidth +
            2 * LXM_TECHNIQUE_CURVE_WING_WIDTH +
            2 * LXM_TECHNIQUE_CURVE_INK_GAP -
            4) /
          2
        : labelWidth / 2
      reserve(
        target.beatId,
        beatHalf(target.beatId),
        beatHalf(target.beatId) + labelHalf
      )
      reserve(
        end.beatId,
        beatHalf(end.beatId) + labelHalf,
        beatHalf(end.beatId)
      )
      continue
    }
    const markerRadius = Math.max(
      LXM_TECHNIQUE_ARROW_WIDTH,
      LXM_TECHNIQUE_ARROW_HEIGHT
    )
    if (t.type === 'bend')
      reserve(
        target.beatId,
        half,
        start +
          TECHNIQUE_BEND_RUN +
          Math.max(
            markerRadius,
            techniqueLabelWidth(t.semitones === 1 ? '1/2' : 'Full') / 2
          ) +
          1
      )
    else if (t.type === 'vibrato')
      reserve(
        target.beatId,
        half,
        vibratoStartOffset(half, bendNotes.has(t.fromNoteId)) +
          TECHNIQUE_WAVE_MIN_WIDTH +
          1
      )
    else if (t.type === 'trill')
      reserve(
        target.beatId,
        half,
        techniqueLabelWidth(`tr ${t.auxiliaryFret}`) +
          TECHNIQUE_LABEL_GAP +
          TECHNIQUE_WAVE_MIN_WIDTH +
          1
      )
    else if (t.type === 'naturalHarmonic') reserve(target.beatId, half, half)
    else if (t.type === 'artificialHarmonic')
      reserve(
        target.beatId,
        Math.max(half, techniqueLabelWidth('A.H.') / 2),
        Math.max(half, techniqueLabelWidth('A.H.') / 2)
      )
    else if (t.type === 'slideUp' || t.type === 'slideDown') {
      reserve(target.beatId, half, start + 8)
      const end = notes.get(t.toNoteId)
      if (end) {
        const endHalf = fretHalfWidth(
          end.note.fret,
          naturalNotes.has(end.note.id)
        )
        reserve(end.beatId, endHalf, endHalf)
      }
    }
  }
  return result
}
