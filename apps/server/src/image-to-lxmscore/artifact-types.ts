import type { ReadStream } from "node:fs";
import type { openDatabase } from "../db/connection.ts";

export type ServerDatabase = ReturnType<typeof openDatabase>["db"];

export interface ArtifactInput {
  fileName: string;
  bytes: Buffer;
}

export interface PublishedArtifact {
  fileName: string;
  downloadUrl: string;
  expiresAt: string;
}

export interface DownloadableArtifact {
  fileName: string;
  size: number;
  stream: ReadStream;
}

export interface ArtifactStore {
  publish: (
    input: ArtifactInput,
    signal: AbortSignal,
  ) => Promise<PublishedArtifact>;
  open: (id: string) => Promise<DownloadableArtifact>;
  cleanupExpired: () => Promise<void>;
}
