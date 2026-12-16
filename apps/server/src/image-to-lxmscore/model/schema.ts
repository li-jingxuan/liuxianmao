import {
  LXM_BARLINE_TYPES,
  LXM_KEY_SIGNATURES,
  LXM_RHYTHM_BASES
} from '@liuxianmao/lxm-editor'
import { z } from 'zod'
import { diagramSchema } from './diagram.ts'
import { numberedEventSchema, numberedMarkSchema } from './numbered.ts'
import { techniqueSchema } from './techniques.ts'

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
    chord: z.string().nullable(),
    diagramRef: z.number().nullable()
  })
  .strict()

// 先让模型独立点数，再做逐节转录。无法计数与确认没有这类内容是两个不同结论。
const visibility = z.strictObject({
  state: z.enum(['present', 'absent', 'uncertain']),
  count: z.number().nullable()
})
const system = z.strictObject({
  first: z.number(),
  last: z.number(),
  diagrams: visibility,
  numbered: visibility,
  lyrics: visibility,
  techniques: visibility
})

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
    numberedEvents: z.array(numberedEventSchema),
    numberedMarks: z.array(numberedMarkSchema),
    techniques: z.array(techniqueSchema)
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
        systems: z.array(system),
        diagrams: z.array(diagramSchema),
        measures: z.array(measure)
      })
      .strict()
      .nullable()
  })
  .strict()

// 复核只能补指定小节内的内容，不提供改拍号、TAB 时值、全曲信息或首轮清单的入口。
// 指法随具体拍位提交，合并时重新编号，杜绝修改共享图影响目标范围外的和弦。
export const correctionSchema = z.strictObject({
  pageNumber: z.number(),
  changes: z.array(
    z.union([
      z.strictObject({
        field: z.literal('diagrams'),
        measure: z.number(),
        beat: z.number(),
        chord: z.string(),
        diagram: diagramSchema
      }),
      z.strictObject({
        field: z.literal('numbered'),
        measure: z.number(),
        events: z.array(numberedEventSchema),
        marks: z.array(numberedMarkSchema)
      }),
      z.strictObject({
        field: z.literal('lyrics'),
        measure: z.number(),
        event: z.number(),
        lyrics: numberedEventSchema.shape.lyrics
      }),
      z.strictObject({
        field: z.literal('techniques'),
        measure: z.number(),
        techniques: z.array(techniqueSchema)
      })
    ])
  )
})
