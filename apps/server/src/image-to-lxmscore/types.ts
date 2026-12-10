import type { createArtifactStore } from "./artifacts.ts";
import type { RecognizedPage } from "./model-types.ts";

export interface UploadedImage {
  pageNumber: number;
  data: Buffer;
  mediaType: string;
}

export type RecognitionModel = (
  image: UploadedImage,
  signal: AbortSignal,
) => Promise<RecognizedPage>;

export interface PageError {
  pageNumber: number;
  code: string;
  message: string;
}

export type PageProgress =
  | { pageNumber: number; stage: "recognizing" | "converting" | "succeeded" }
  | (PageError & { stage: "failed" });

export interface RecognitionResult {
  fileName: string;
  downloadUrl: string;
  expiresAt: string;
  pageCount: number;
}

export interface RecognitionErrorBody {
  error: { code: string; message: string; pages?: readonly PageError[] };
}

export interface RecognitionDependencies {
  model?: RecognitionModel;
  artifacts: Awaited<ReturnType<typeof createArtifactStore>>;
  shutdownSignal?: AbortSignal;
}
