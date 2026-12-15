import {
  LXM_ARPEGGIO_DIRECTIONS,
  LXM_BARLINE_TYPES,
  LXM_KEY_SIGNATURES,
  LXM_RHYTHM_BASES
} from '@liuxianmao/lxm-editor'
import { z } from 'zod'

// 同一时刻弹响的音放在同一组。休止也有时值，用空 notes 表示。
const beat = z
  .object({
    rhythm: z
      .object({ base: z.enum(LXM_RHYTHM_BASES), dots: z.number() })
      .strict(),
    notes: z.array(
      z
        .object({
          string: z.number(),
          // 局部看不清的品位用 null 区分于谱上明确写出的 x，前者需要提示复核。
          fret: z.union([z.number(), z.literal('x'), z.literal('-')]).nullable()
        })
        .strict()
    ),
    chord: z.string().nullable()
  })
  .strict()

// 技巧只列在实际标注的小节里。beat 从 1 开始，击弦用目标音所在拍，琶音用起音所在拍。
const technique = z.union([
  z
    .object({
      type: z.literal('hammerOn'),
      beat: z.number(),
      string: z.number()
    })
    .strict(),
  z
    .object({
      type: z.literal('arpeggio'),
      beat: z.number(),
      minString: z.number(),
      maxString: z.number(),
      direction: z.enum(LXM_ARPEGGIO_DIRECTIONS)
    })
    .strict()
])

// 拍号未标出时填 null，合谱时会沿用前面的拍号。barline 记录这一小节右侧的小节线。
const measure = z
  .object({
    timeSignature: z
      .object({ numerator: z.number(), denominator: z.number() })
      .strict()
      .nullable(),
    barline: z.enum(LXM_BARLINE_TYPES).nullable(),
    partial: z.enum(['pickup', 'closing']).nullable(),
    beats: z.array(beat),
    techniques: z.array(technique)
  })
  .strict()

/**
 * 规定模型每页要返回的 JSON 字段。接口要求字段都出现，谱面没标出的信息用 null 表示。
 * 这里只检查数据形状，弦号、时值和跨页关系由合谱流程进一步检查。
 */
export const recognitionOutputSchema = z
  .object({
    kind: z.enum(['tab', 'not_tab', 'unreadable']),
    reason: z.string().nullable(),
    // 图片不是六线谱或无法辨认时，模型应把整个 tab 字段填为 null。
    tab: z
      .object({
        title: z.string().nullable(),
        arranger: z.string().nullable(),
        tuning: z.array(z.string()).nullable(),
        capo: z.number().nullable(),
        tempoBpm: z.number().nullable(),
        keySignature: z.enum(LXM_KEY_SIGNATURES).nullable(),
        startsRepeat: z.boolean().nullable(),
        unsupportedReason: z.string().nullable(),
        measures: z.array(measure)
      })
      .strict()
      .nullable()
  })
  .strict()
