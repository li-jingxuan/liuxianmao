import type { ILXMDocument } from "./core/types";

/** 导入预检保留源版本和升级状态，供宿主预览与确认打开时显示。 */
export type FileResult =
  | {
      ok: true;
      document: ILXMDocument;
      sourceVersion: number;
      upgraded: boolean;
    }
  | { ok: false; errors: string[]; reason?: "format" | "version" | "syntax" };

export type ExportResult =
  | { ok: true; text: string; name: string }
  | { ok: false; errors: string[] };
