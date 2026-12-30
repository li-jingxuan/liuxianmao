import {
  STANDARD_GUITAR_TUNING,
  validateTechnique,
  type AudioIssue,
  type ILXMTechnique,
  type ILXMTrack
} from '@liuxianmao/lxm-editor'
import {
  techniqueLabels,
  type GuitarTechniqueEvidence
} from './vocal-schema.ts'

/** 只有真实器乐音和明确 MIDI 的独立拨弦才登记。保留原始帧与最终落谱的相对品，
 * 不靠量化后“看起来同拍”的 X、和声填充或人声去猜技巧。已切片的音不作为端点。 */
export interface GuitarEndpoint {
  startFrame: number
  endFrame: number
  noteId: string
  beatId: string
  string: number
  fret: number
  instrumental: boolean
}

function candidate(
  track: ILXMTrack,
  endpoints: GuitarEndpoint[],
  evidence: GuitarTechniqueEvidence,
  id: string
): ILXMTechnique | undefined {
  const {
    kind,
    startFrame,
    endFrame,
    string,
    fret,
    midi,
    targetFret,
    targetMidi
  } = evidence
  if (
    !string ||
    fret === undefined ||
    midi === undefined ||
    startFrame >= endFrame
  )
    return
  const open = STANDARD_GUITAR_TUNING[string - 1]?.midi
  if (open === undefined || midi !== open + fret) return
  const from = endpoints.find(
    (n) =>
      n.string === string &&
      n.startFrame === startFrame &&
      n.fret + track.capo === fret
  )
  if (!from) return
  const fromNoteId = from.noteId
  if (
    kind === 'hammerOn' ||
    kind === 'pullOff' ||
    kind === 'slideUp' ||
    kind === 'slideDown'
  ) {
    if (targetFret === undefined || targetMidi !== open + targetFret) return
    const to = endpoints.find(
      (n) =>
        n.string === string &&
        n.startFrame === from.endFrame &&
        n.endFrame === endFrame &&
        n.fret + track.capo === targetFret
    )
    if (!to) return
    // 滑音原生播放会把目标音并入起始音的音高曲线。器乐主线已确认两个独立
    // 起音时不能吞掉任一绑定；仅允许两端都是独立伴奏证据时使用该表现形式。
    if (
      (kind === 'slideUp' || kind === 'slideDown') &&
      (from.instrumental || to.instrumental)
    )
      return
    return { id, type: kind, fromNoteId, toNoteId: to.noteId }
  }
  if (from.endFrame !== endFrame) return
  if (kind === 'bend') {
    if (
      targetMidi === undefined ||
      (targetFret !== undefined && targetFret !== fret)
    )
      return
    const semitones = targetMidi - midi
    if (semitones === 1 || semitones === 2)
      return { id, type: 'bend', fromNoteId, semitones }
    return
  }
  if (targetMidi !== undefined || targetFret !== undefined) return
  // 泛音证据未区分人工与自然。只采用触弦位置与按品实响一致的自然泛音，
  // 其它位置不能为迎合标记改变已验证的实音。掌根闷音作用于整拍，不能误伤同拍其它弦。
  if (kind === 'harmonic' && [12, 19, 24].includes(from.fret))
    return { id, type: 'naturalHarmonic', fromNoteId }
  if (
    kind === 'palmMute' &&
    track.measures.some((m) =>
      m.beats.some((b) => b.id === from.beatId && b.notes.length === 1)
    )
  )
    return {
      id,
      type: 'palmMute',
      fromBeatId: from.beatId,
      toBeatId: from.beatId
    }
}

/** 先按绝对品与原始帧配对，再由编辑器检查方向、相邻性和冲突。对同一音
 * 不叠加相互影响的推、滑、泛音效果。听写已有同时间同技巧疑点时不重复刷屏。 */
export function attachTechniques(
  track: ILXMTrack,
  endpoints: GuitarEndpoint[],
  evidence: GuitarTechniqueEvidence[],
  issues: AudioIssue[]
) {
  const used = new Set<string>()
  for (const [i, e] of evidence.entries()) {
    const t = candidate(track, endpoints, e, `gt${i}`)
    const notes =
      t && 'fromNoteId' in t
        ? [t.fromNoteId, ...('toNoteId' in t ? [t.toNoteId] : [])]
        : []
    if (
      t &&
      !notes.some((n) => used.has(n)) &&
      validateTechnique(track, t).ok
    ) {
      track.techniques.push(t)
      for (const n of notes) used.add(n)
      continue
    }
    const { startFrame, endFrame, kind } = e
    const label = techniqueLabels[kind]
    const id = `tab-${kind}-${startFrame}-${endFrame}`
    if (
      !issues.some(
        (q) =>
          q.id === id ||
          (q.startFrame === startFrame &&
            q.endFrame === endFrame &&
            q.reason.includes(label))
      )
    )
      issues.push({
        id,
        kind: 'layer',
        startFrame,
        endFrame,
        reason: `${label}：弦品、起止或同拍发声无法无损匹配，保留原音待校。`
      })
  }
}
