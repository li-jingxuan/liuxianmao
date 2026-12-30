import { z } from 'zod'

// 这里只定义听写证据，不包含谱面、路径、操作指令或整段自由文本。独立模块让模型
// 回答校验和窗口汇合可以使用同一个定义，不必在初始化阶段相互读取未定义的变量。
const span = {
  startMs: z.number().min(0).max(34000),
  endMs: z.number().positive().max(34000)
}
export const techniqueLabels = {
  hammerOn: '击弦',
  pullOff: '勾弦',
  slideUp: '上滑音',
  slideDown: '下滑音',
  bend: '推弦',
  palmMute: '掌根闷音',
  harmonic: '泛音'
}
export interface GuitarTechniqueEvidence {
  startFrame: number
  endFrame: number
  kind: keyof typeof techniqueLabels
  midi?: number
  targetMidi?: number
  string?: number
  fret?: number
  targetFret?: number
}
// 技巧和奏法正交：连续分解内也可有一处击弦。空值只说明录音不足以唯一确定
// 原始弦品或实响，禁止填入默认弦、调内音或下一个和弦；0 品也是有效观测。
const techniques = z
  .array(
    z.strictObject({
      ...span,
      kind: z.enum(
        Object.keys(techniqueLabels) as (keyof typeof techniqueLabels)[]
      ),
      midi: z.int().min(0).max(127).nullable(),
      targetMidi: z.int().min(0).max(127).nullable(),
      string: z.int().min(1).max(6).nullable(),
      fret: z.int().min(0).max(24).nullable(),
      targetFret: z.int().min(0).max(24).nullable()
    })
  )
  .max(128)

// 原答的 null 表示有人声但没有可信的字；二期回读落字时必须是明确文本。
// 两处共用同一字符和长度约束。用本地校验避免外部 JSON Schema 误解 Unicode 属性。
export const vocalText = z
  .string()
  .max(20)
  .refine((text) => /^\p{L}[\p{L}\p{M}'’-]*$/u.test(text))

export const vocalRequestSchema = z.strictObject({
  syllables: z
    .array(
      z.strictObject({
        ...span,
        text: vocalText.nullable()
      })
    )
    .max(512),
  accompaniment: z
    .array(
      z.strictObject({
        ...span,
        kind: z.enum(['pluck', 'strum']),
        direction: z.enum(['up', 'down']).nullable(),
        midi: z.int().min(0).max(127).nullable()
      })
    )
    .max(512),
  techniques
})

// 首轮历史任务没有技巧字段，回读不追加空数组，保证原有 JSON 摘要不变。
export const vocalSchema = z.strictObject({
  ...vocalRequestSchema.shape,
  techniques: techniques.optional()
})

export type VocalAnswer = z.infer<typeof vocalSchema>

/** 仅在已获听写授权的音频任务中拼入原听音提示。补听区需要真实起止，不能把
 * 上一窗延进来的半个字当成新字；伴奏段落和可单独分辨的拨弦使用相同的时间基准。 */
export const vocalPrompt =
  'performance 只转录本次上传音频实际可辨的主唱与吉他伴奏。不得查曲库、凭歌名、记忆或上下文续写；仅限当前音频，不能补全缺失段。所有时间为相对整窗开头的毫秒，含两侧补听区，升序排列。' +
  'syllables 逐字记录主唱实际起唱和收音，中文一字一条，无标点；一字多音只写一次并含全部拖腔，重复唱的字分别记。有人声但字听不清时 text=null。不要把器乐、伴唱、换气或休止填作字音。' +
  'accompaniment 按听到的实际奏法变化分段，每个连续段只写一条并给出完整起止，分解拨弦 pluck、扫弦 strum；段内 direction 和 midi 均为 null。孤立可辨的单次扫弦可标方向，单次拨弦可标实响 MIDI。听不清的奏法留空，不能只凭和弦推断。无人声或无吉他证据时相应数组为空。' +
  'techniques 只记听到的吉他击弦、勾弦、滑音、推弦、掌根闷音或泛音及实际起止毫秒；不得把人声滑腔、叉头、短音等同于技巧。实响 MIDI、弦号（1 是最高弦）和含夹位的绝对品位及目标音、目标品不确定就填 null。无证据返回空数组。'
