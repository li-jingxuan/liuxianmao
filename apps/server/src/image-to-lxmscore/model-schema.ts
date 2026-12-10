import {
  LXM_BARLINE_TYPES,
  LXM_KEY_SIGNATURES,
  LXM_RHYTHM_BASES,
} from "@liuxianmao/lxm-editor";
import { z } from "zod";

const beat = z
  .object({
    rhythm: z
      .object({ base: z.enum(LXM_RHYTHM_BASES), dots: z.number() })
      .strict(),
    notes: z.array(
      z
        .object({
          string: z.number(),
          fret: z.union([z.number(), z.literal("x"), z.literal("-")]),
        })
        .strict(),
    ),
    chord: z.string().nullable(),
  })
  .strict();

const measure = z
  .object({
    timeSignature: z
      .object({ numerator: z.number(), denominator: z.number() })
      .strict()
      .nullable(),
    barline: z.enum(LXM_BARLINE_TYPES).nullable(),
    partial: z.enum(["pickup", "closing"]).nullable(),
    beats: z.array(beat),
  })
  .strict();

/** Responses 的严格结构化输出要求对象根节点及必填属性，未知值用 null 表示。 */
export const recognitionOutputSchema = z
  .object({
    kind: z.enum(["tab", "not_tab", "unreadable"]),
    reason: z.string().nullable(),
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
        measures: z.array(measure),
      })
      .strict()
      .nullable(),
  })
  .strict();
