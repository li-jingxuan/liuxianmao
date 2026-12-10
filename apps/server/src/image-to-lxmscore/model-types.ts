import type { z } from "zod";
import type { recognitionOutputSchema } from "./model-schema.ts";

type TabContent = NonNullable<z.infer<typeof recognitionOutputSchema>["tab"]>;
type MeasureContent = TabContent["measures"][number];
type BeatContent = MeasureContent["beats"][number];

/** 把供应商所需的必填 nullable 字段放宽为内部可省略字段，便于逐页拼接和构造模拟结果。 */
export type RecognizedMeasure = Partial<Omit<MeasureContent, "beats">> & {
  beats: (Omit<BeatContent, "chord"> & Partial<Pick<BeatContent, "chord">>)[];
};

export type RecognizedTabPage = Partial<Omit<TabContent, "measures">> & {
  kind: "tab";
  reason?: string;
  measures: RecognizedMeasure[];
};

export type RecognizedPage =
  | RecognizedTabPage
  | { kind: "not_tab"; reason: string }
  | { kind: "unreadable"; reason: string };
