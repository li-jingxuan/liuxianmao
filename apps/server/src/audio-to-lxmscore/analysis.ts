import {
  normalizeAudioChordQuality,
  type AudioAnalysis,
  type AudioIssue
} from '@liuxianmao/lxm-editor'
import { z } from 'zod'
import { lockPulse, type Envelope } from './pulse.ts'
import { quantize } from './quantize.ts'
import { vocalRequestSchema, vocalSchema } from './vocal-schema.ts'

export type Source = AudioAnalysis['source']
/** 核心窗无缝铺满选区；模型坐标始终相对含上下文的输入起点。 */
export function windows({ startFrame, endFrame, sampleRate }: Source) {
  const plan = []
  for (let start = startFrame; start < endFrame; start += 30 * sampleRate) {
    const end = Math.min(endFrame, start + 30 * sampleRate)
    plan.push({
      windowId: plan.length,
      start,
      end,
      left: Math.max(startFrame, start - 2 * sampleRate),
      right: Math.min(endFrame, end + 2 * sampleRate)
    })
  }
  return plan
}
export type Window = ReturnType<typeof windows>[number]
const midi = z.int().min(0).max(127)
const pitch = z.string().regex(/^[A-G][#b]?$/)
const period = {
  startMs: z.number().nonnegative(),
  endMs: z.number().positive()
}
const labels = {
  intro: '前奏',
  verse: '主歌',
  chorus: '副歌',
  bridge: '过渡',
  instrumental: '间奏',
  outro: '尾奏',
  unknown: '待辨识',
  silence: '静音',
  percussion: '打击乐',
  rest: '休止'
}
// 旧任务仍只接收旋律与和声。保留原字段次序，保证历史回执按原 JSON 摘要核验。
export const melodyAnswerSchema = z.strictObject({
  windowId: z.int().nonnegative(),
  complete: z.literal(true),
  bpm: z.number().min(20).max(300).nullable(),
  meter: z.enum(['2/4', '3/4', '4/4', '6/8']).nullable(),
  tonic: pitch.nullable(),
  mode: z.enum(['major', 'minor']).nullable(),
  downbeatsMs: z.array(z.number().nonnegative()).max(100),
  sections: z
    .array(
      z.strictObject({
        ...period,
        role: z.enum(Object.keys(labels) as (keyof typeof labels)[]),
        vocals: z.boolean()
      })
    )
    .min(1)
    .max(128),
  notes: z
    .array(
      z.strictObject({
        ...period,
        voice: z.enum(['lead', 'instrumental']),
        midi,
        continued: z.boolean(),
        continues: z.boolean(),
        alternatives: z.array(midi).max(3)
      })
    )
    .max(512),
  chords: z
    .array(
      z.strictObject({
        ...period,
        root: pitch,
        bass: pitch,
        // 保留模型原始性质供调用回执核对；常见符号和未支持的扩展和弦在汇合时判定。
        quality: z.string().regex(/^[a-zA-Z0-9#♯♭Δ°ø()+/_. -]{1,32}$/)
      })
    )
    .max(128)
})
// 新分层请求必须同时回答字音、奏法和技巧，听不清时返回空数组。旧答可缺技巧，
// 旧旋律单可缺整个分层对象；仅回读使用兼容定义，不给历史回执追填字段。
export const layeredAnswerSchema = z.strictObject({
  ...melodyAnswerSchema.shape,
  performance: vocalRequestSchema
})
export const answerSchema = z.strictObject({
  ...melodyAnswerSchema.shape,
  performance: vocalSchema.optional()
})
export type Answer = z.infer<typeof answerSchema>
export function requireComplete(ok: unknown): asserts ok {
  if (!ok) throw new Error('AUDIO_INCOMPLETE')
}

type Span = { start: number; end: number }
type PendingSustain = Span & { right: number }
type Pulse = NonNullable<ReturnType<typeof lockPulse>>

/**
 * 两窗都把同声部的音延到边界另一侧，但各自的起止估计有漂移。只有在原音已锁定节拍、
 * 共同发声覆盖较短音的一半且至少有一个最小记谱单位时，才用核心区所有权裁决：
 * 左窗拥有起音和主音，右窗拥有收音。音高不同时两端分歧不得超过附点八分音符；
 * 同音只额外允许收音相差到一拍，仍必须核验共同区间，不能只凭音高推断同一延音。
 * 单侧延音标记、擦边短音和无声间隙都不是跨窗证据。
 */
function supportedOverlap(
  left: PendingSustain,
  right: Span,
  w: Window,
  pulse: Pulse,
  samePitch: boolean
) {
  const start = Math.max(left.start, w.left)
  const end = Math.min(right.end, left.right)
  const from = Math.max(start, right.start)
  const to = Math.min(left.end, end)
  return (
    from < w.start &&
    to > w.start &&
    to - from >=
      Math.max(
        pulse.beat / 8,
        Math.min(left.end - start, end - right.start) / 2
      ) &&
    Math.abs(start - right.start) <= pulse.beat * 0.75 &&
    Math.abs(left.end - end) <= pulse.beat * (samePitch ? 1 : 0.75) &&
    pulse.audible(from, to)
  )
}

/**
 * 音高冲突时，不能仅凭“同一声部”吞掉邻近的重起。两份原答都必须实际跨过界线，
 * 且在共同可听的上下文里，起音和尾音落在识别指标的误差内。短音再要求至少一半
 * 的较短片段重合，避免绝对误差比音长还大。仅在比较时裁剪，不调整任何已识别的音。
 */
function sameSustain(
  left: PendingSustain,
  right: Span,
  w: Window,
  sampleRate: number
) {
  if (left.end <= w.start || right.start >= w.start) return false
  const start = Math.max(left.start, w.left)
  const end = Math.min(right.end, left.right)
  const shared = Math.min(left.end, end) - Math.max(start, right.start)
  const shorter = Math.min(left.end - start, end - right.start)
  return (
    shared * 2 >= shorter &&
    Math.abs(start - right.start) <= Math.round(sampleRate * 0.08) &&
    Math.abs(left.end - end) <=
      Math.max(Math.round(sampleRate * 0.12), shorter * 0.2)
  )
}

/** 同一延音只有一个 noteId 和一个校对入口。保留起音窗的主音和候选顺序，追加续音证据。 */
function extendPitchIssue(
  issues: AudioIssue[],
  note: AudioAnalysis['melody'][number],
  incoming: Answer['notes'][number]
) {
  const existing = issues.findLast(
    (q) => q.kind === 'pitch' && q.noteId === note.noteId
  )
  const conflict = note.soundingMidi !== incoming.midi
  if (!existing && !conflict && !incoming.alternatives.length) return
  const pitches = new Set([
    note.soundingMidi,
    ...(existing?.candidates ?? []).map((c) => c.soundingMidi),
    incoming.midi,
    ...incoming.alternatives
  ])
  const entry = existing ?? {
    id: `q${issues.length + 1}`,
    kind: 'pitch' as const,
    noteId: note.noteId,
    startFrame: note.startFrame,
    endFrame: note.endFrame,
    reason: '音高有多个候选，请对听确认。',
    candidates: []
  }
  entry.endFrame = note.endFrame
  entry.candidates = [...pitches].map((soundingMidi) => ({ soundingMidi }))
  if (conflict)
    entry.reason = '跨窗延音的音高识别不一致，暂保留起音窗音高，请对听确认。'
  if (!existing) issues.push(entry)
}

/** 将 AI 听音结果按起音归属合并。必须逐窗见到明确覆盖，不能以其余窗口或和弦推断缺失主线。 */
export function assemble(
  source: Source,
  answers: Answer[],
  legacyCheckpoint: boolean | 'beforeSeams' = false,
  envelope?: Envelope
) {
  // true 对应和弦归一化之前的成品；中间版本已归一化和弦，仍使用严格同音拼接。
  const legacyChords = legacyCheckpoint === true
  const { startFrame, endFrame, sampleRate } = source
  requireComplete(
    Number.isSafeInteger(sampleRate) &&
      sampleRate > 0 &&
      Number.isSafeInteger(startFrame) &&
      Number.isSafeInteger(endFrame) &&
      startFrame >= 0 &&
      startFrame < endFrame &&
      endFrame <= source.validFrames
  )
  const plan = windows(source)
  requireComplete(answers.length === plan.length)
  // 在访问估速、强拍和上下文之前逐窗解析，不能让损坏的输入参与全局投票。
  answers = answers.map((raw, i) => {
    const a = answerSchema.parse(raw)
    requireComplete(a.windowId === i)
    return a
  })
  const pulse =
    !legacyCheckpoint && envelope
      ? lockPulse(source, plan, answers, envelope)
      : undefined
  const analysis: AudioAnalysis = {
    schemaVersion: 1,
    source,
    layers: { melody: 'available', chords: 'unavailable' },
    sections: [],
    keyRegions: [],
    anchors: [],
    melody: [],
    chords: []
  }
  const issues: AudioIssue[] = []
  const issue = (item: Omit<AudioIssue, 'id'>) =>
    issues.push({ ...item, id: `q${issues.length + 1}` })
  const downbeats: number[] = []
  let missingChords = false
  // 保存左窗裁剪前的真实区间。仅凭裁剪后的 endFrame 无法区分延音与边界重起。
  let continued: PendingSustain | undefined
  const firstKey = answers.find((a) => a.tonic && a.mode)
  const firstTempo = answers.find((a) => a.bpm && a.meter)
  requireComplete(firstKey && firstTempo)
  let key = firstKey
  for (const w of plan) {
    const a = answers[w.windowId]
    const frame = (ms: number) => {
      const pos = w.left + Math.round((ms * sampleRate) / 1000)
      requireComplete(
        pos <= w.right && ms <= ((w.right - w.left) * 1000) / sampleRate
      )
      return pos
    }
    const bounds = (event: { startMs: number; endMs: number }) => {
      const start = frame(event.startMs),
        end = frame(event.endMs)
      requireComplete(start < end)
      return { start, end }
    }
    if (a.tonic && a.mode) key = a
    const tonic = key.tonic!,
      mode = key.mode!
    const offset =
      'C D EF G A B'.indexOf(tonic[0]) +
      (tonic[1] === '#' ? 1 : tonic[1] === 'b' ? -1 : 0)
    const previous = analysis.keyRegions.at(-1)
    if (previous?.tonic === tonic && previous.mode === mode)
      previous.endFrame = w.end
    else
      analysis.keyRegions.push({
        startFrame: w.start,
        endFrame: w.end,
        tonic,
        mode,
        oneMidi: 60 + ((offset + 12 + (mode === 'minor' ? 3 : 0)) % 12)
      })
    for (const ms of a.downbeatsMs) {
      const p = frame(ms)
      if ((p > w.start && p < w.end) || (p === w.start && p > startFrame))
        downbeats.push(p)
    }
    // 末窗自身必须完整声明无主线，且与原音的衰减相符。只收回左窗估计在上下文
    // 中的尾音；核心区内的音一个也不删。下面仍逐段检查休止范围、连续性和越界。
    if (
      pulse &&
      continued &&
      w.end === endFrame &&
      !a.notes.length &&
      a.sections.every(
        (s) => !s.vocals && (s.role === 'rest' || s.role === 'silence')
      ) &&
      continued.end > w.start &&
      continued.end - w.start <= pulse.beat &&
      pulse.quietTail(w.start)
    ) {
      issue({
        kind: 'tempo',
        startFrame: w.start,
        endFrame: continued.end,
        reason: '左窗尾音与末窗休止冲突，原音已衰减，按末窗休止收音，请对听。'
      })
      continued = undefined
    }
    let context: (Span & { note: Answer['notes'][number] }) | undefined
    let previousEnd = w.left
    for (const n of a.notes) {
      const { start, end } = bounds(n)
      // 上下文现在也可能成为重起证据，不能跳过其顺序和单声部互斥校验。
      if (envelope) requireComplete(start >= previousEnd)
      previousEnd = end
      if (end <= w.start) {
        context = { start, end, note: n }
        continue
      }
      if (start >= w.end) continue
      const last = analysis.melody.at(-1)
      // 右窗上下文若也记录了上一音在界线附近收束，之后的无延音标记起音必须独立。
      // 不能只凭“同音”吞掉第二个起音，也不能把相隔很远的两个音硬接上。
      if (
        pulse &&
        continued &&
        last &&
        context &&
        !n.continued &&
        start >= w.start &&
        start - w.start <= pulse.beat / 8 &&
        continued.end > w.start &&
        continued.end - w.start <= pulse.beat / 4 &&
        context.note.voice === last.voice &&
        w.start - context.end <= pulse.beat / 8 &&
        Math.abs(context.start - continued.start) <= pulse.beat / 8 &&
        pulse.audible(context.start, context.end)
      ) {
        extendPitchIssue(issues, last, context.note)
        issue({
          kind: 'tempo',
          noteId: last.noteId,
          startFrame: last.startFrame,
          endFrame: last.endFrame,
          reason: '右窗上下文确认前音已收束，按核心边界保留独立重起，请对听。'
        })
        continued = undefined
      }
      // 必须由上一窗尚未闭合的同声部音符接续。边界上的无标记起音始终独立，
      // 不用相近音高、候选或时间容差跨过空隙。重复续音也不能消耗同一条左窗记录。
      if (start < w.start || (n.continued && w.start > startFrame)) {
        requireComplete(
          last &&
            continued &&
            last.endFrame === w.start &&
            last.voice === n.voice &&
            start <= w.start
        )
        const close = sameSustain(continued, { start, end }, w, sampleRate)
        const samePitch = last.soundingMidi === n.midi
        // 旧版明确标在核心边界的成对延音没有交叠时长，按原有标记和同音规则处理。
        // 新录音若双方都跨界且时值不吻合，必须另外证明交叠充分且持续有声。
        const explicit =
          samePitch &&
          n.continued &&
          start === w.start &&
          continued.end === w.start
        requireComplete(
          (samePitch && (!pulse || explicit)) ||
            (!legacyCheckpoint &&
              (close ||
                (pulse &&
                  supportedOverlap(
                    continued,
                    { start, end },
                    w,
                    pulse,
                    samePitch
                  ))))
        )
        last.endFrame = Math.min(end, w.end)
        if (!legacyCheckpoint) extendPitchIssue(issues, last, n)
        if (pulse && !close)
          issue({
            kind: 'tempo',
            noteId: last.noteId,
            startFrame: last.startFrame,
            endFrame: last.endFrame,
            reason:
              '跨窗时值有分歧，采用左窗起音、右窗收音，请对听核实延音或重起。'
          })
      } else {
        requireComplete(!continued && (!last || start >= last.endFrame))
        const note = {
          noteId: `n${analysis.melody.length + 1}`,
          startFrame: start,
          endFrame: Math.min(end, w.end),
          voice: n.voice,
          soundingMidi: n.midi
        }
        analysis.melody.push(note)
        if (n.alternatives.length)
          issue({
            kind: 'pitch',
            startFrame: start,
            endFrame: note.endFrame,
            noteId: note.noteId,
            reason: '音高有多个候选，请对听确认。',
            candidates: [...new Set([n.midi, ...n.alternatives])].map(
              (soundingMidi) => ({ soundingMidi })
            )
          })
      }
      continued =
        end > w.end || (n.continues && w.end < endFrame)
          ? { start, end, right: w.right }
          : undefined
      if (
        (n.continued && start === startFrame) ||
        (n.continues && end === endFrame)
      )
        issue({
          kind: 'gap',
          startFrame: Math.max(start, w.start),
          endFrame: Math.min(end, w.end),
          reason: '选区边缘延音被截断，请核对。'
        })
    }
    if (continued) requireComplete(analysis.melody.at(-1)?.endFrame === w.end)
    let cursor = w.start
    for (const s of a.sections) {
      const { start, end } = bounds(s)
      if (end <= w.start || start >= w.end) continue
      const region = {
        startFrame: Math.max(w.start, start),
        endFrame: Math.min(w.end, end)
      }
      requireComplete(region.startFrame === cursor)
      cursor = region.endFrame
      const heard = analysis.melody.filter(
        (n) => n.startFrame < cursor && n.endFrame > region.startFrame
      )
      if (s.vocals) requireComplete(heard.some((n) => n.voice === 'lead'))
      if (['silence', 'percussion', 'rest'].includes(s.role))
        requireComplete(!heard.length)
      else if (s.role === 'unknown')
        issue({ ...region, kind: 'gap', reason: '局部旋律无法辨认，待补。' })
      else requireComplete(heard.length)
      // 一段里只识别到开头一个音，不能证明其余整段已完成。锁拍时限制有声段
      // 中无法解释的连续空白；真实长休止须由独立段落声明，绝不填充占位音。
      if (pulse && heard.length && s.role !== 'unknown') {
        let through = region.startFrame
        for (const note of heard) {
          requireComplete(note.startFrame - through <= pulse.bar * 1.35)
          through = note.endFrame
        }
        requireComplete(cursor - through <= pulse.bar * 1.35)
      }
      const prev = analysis.sections.at(-1)
      if (prev?.role === s.role) prev.endFrame = cursor
      else
        analysis.sections.push({
          ...region,
          id: `s${analysis.sections.length + 1}`,
          role: s.role,
          label: labels[s.role]
        })
      // 未知只允许标记局部听不清的地方；连续未知段先合并计长，防止拆段掩盖缺失。
      if (envelope && s.role === 'unknown') {
        const bar = (a.meter ?? firstTempo.meter!).split('/').map(Number)
        const measureFrames =
          pulse?.bar ??
          (60 * sampleRate * bar[0] * 4) / (bar[1] * (a.bpm ?? firstTempo.bpm!))
        requireComplete(
          cursor - analysis.sections.at(-1)!.startFrame <= measureFrames * 1.35
        )
      }
    }
    requireComplete(cursor === w.end)
    const before = analysis.chords.length
    for (const chord of a.chords) {
      const { start, end } = bounds(chord)
      if (end <= w.start || start >= w.end) continue
      // 与本机编配使用同一套性质和别名（如 maj → major）。不支持的性质不能
      // 擅自简化成大三和弦，也不能让可选和声阻止交付已验证的主旋律。
      const { root, bass } = chord
      // 旧线程仅为核对已保存的摘要重现原值，交付始终走当前归一化规则。
      const quality = legacyChords
        ? chord.quality
        : normalizeAudioChordQuality(chord.quality)
      if (!quality) {
        missingChords = true
        continue
      }
      analysis.chords.push({
        startFrame: Math.max(start, w.start),
        endFrame: Math.min(end, w.end),
        root,
        bass,
        quality
      })
    }
    // 仅出现在左右上下文的和弦不能算作当前核心窗的识别结果。
    if (legacyChords ? !a.chords.length : analysis.chords.length === before)
      missingChords = true
  }
  requireComplete(analysis.melody.length && !continued)
  // 简谱只支持两个下加点、三个上加点。全曲以首调编谱，校对又会读取所在调区，
  // 所以用整首最低实音为各调区选择能覆盖吉他音域的“1”的参考八度。仅调整
  // 参考值的八度，不改音级、旋律 MIDI、指法或播放音高；不可弹的实音仍由编谱拒绝。
  if (!legacyCheckpoint) {
    const lowest = Math.min(...analysis.melody.map((n) => n.soundingMidi))
    for (const region of analysis.keyRegions)
      if (lowest < region.oneMidi - 24) region.oneMidi -= 12
  }
  if (pulse) {
    // 基础谱只能显示一个调号。关系大小调共享相同的简谱“1”，不应把两者的标签差
    // 当作转调；其余局部调性保留在原帧区间，并显式提示，不吸附到音阶或改写和声。
    const reference = analysis.keyRegions[0].oneMidi
    for (const region of analysis.keyRegions) {
      if ((region.oneMidi - reference) % 12 === 0) continue
      issue({
        kind: 'layer',
        startFrame: region.startFrame,
        endFrame: region.endFrame,
        reason: `此段识别为 ${region.tonic} ${region.mode === 'major' ? '大' : '小'}调，与全谱首调调号不同，请核对是否转调。`
      })
    }
  }
  analysis.layers.chords = analysis.chords.length
    ? missingChords
      ? 'partial'
      : 'available'
    : 'unavailable'
  if (analysis.layers.chords !== 'available')
    issue({
      kind: 'layer',
      startFrame,
      endFrame,
      reason: '部分或全部和弦无法确认。'
    })
  // 有稳定原音证据时共用一个节拍参考；其余录音和历史检查点仍采用实测小节起点。
  // 两种路径共用小节容量校验，区间首尾按实际时长保留弱起和残节。
  const starts = pulse?.starts ?? [startFrame, ...downbeats, endFrame]
  let quarter = 0
  for (let i = 0; i < starts.length; i++) {
    const frame = starts[i]
    const a =
      answers[
        Math.min(
          answers.length - 1,
          Math.floor((frame - startFrame) / (30 * sampleRate))
        )
      ]
    const bpm = pulse?.bpm ?? a.bpm ?? firstTempo.bpm!
    const meter = (a.meter ?? firstTempo.meter!).split('/').map(Number) as [
      number,
      number
    ]
    analysis.anchors.push({
      frame,
      quarter,
      measure: i + 1,
      tick: 0,
      meter,
      bpm
    })
    if (frame === endFrame) break
    const duration = ((starts[i + 1] - frame) * bpm) / (60 * sampleRate)
    const capacity = (meter[0] * 4) / meter[1]
    requireComplete(duration > 0 && duration <= capacity * 1.35)
    quarter +=
      i === 0 || i === starts.length - 2
        ? Math.min(capacity, Math.max(1, Math.round(duration * 8)) / 8)
        : capacity
  }
  if (pulse || answers.some((a) => a.bpm !== firstTempo.bpm))
    issue({
      kind: 'tempo',
      startFrame,
      endFrame,
      reason: pulse
        ? `分窗强拍已按原音稳定脉冲校准为 ${pulse.bpm} BPM，弱起和重拍位置请对听。`
        : '原曲速度有变化，谱面速度为近似值。'
    })
  if (pulse) quantize(analysis)
  return { analysis, issues }
}
