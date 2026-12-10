export const recognitionPath = "/api/score-recognition";
export const downloadPath = `${recognitionPath}/files`;
export const recognitionTimeoutMs = 120_000;
export const maxActiveBatches = 2;
export const cleanupIntervalMs = 60_000;

export const maxImageCount = 5;
export const maxImageBytes = 10 * 1024 * 1024;
export const maxRequestBytes = 52 * 1024 * 1024;
// 压缩文件可能只有几 KiB，完整解码时仍可能占用大量内存，因此逐页限制解码的像素数。
export const maxImagePixels = 25_000_000;

export const artifactIdBytes = 16;
export const artifactTtlMs = 30 * 60 * 1_000;
export const cleanupBatchSize = 100;

export const krillBaseUrl = "https://api-slb.kbsfdxc.net/codex/v1";
export const recognitionModelId = "gpt-6.2-astra";
