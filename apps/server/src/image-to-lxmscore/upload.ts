// @env node
import type { IncomingMessage } from "node:http";
import busboy from "busboy";
import sharp from "sharp";
import { HttpError } from "../middleware.ts";
import {
  maxImageBytes,
  maxImageCount,
  maxImagePixels,
  maxRequestBytes,
} from "./constants.ts";
import type { PageError, UploadedImage } from "./types.ts";
import type { PendingImage } from "./upload-types.ts";

const pngSignature = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
]);

/** 可定位到某一上传页的请求错误，供 JSON 和 SSE 入流前的错误响应共用。 */
export class UploadPageError extends HttpError {
  readonly pages: readonly PageError[];

  constructor(
    status: number,
    pageNumber: number,
    code: string,
    message: string,
  ) {
    super(status, code, message);
    this.pages = [{ pageNumber, code, message }];
  }
}

function requestTooLarge(): HttpError {
  return new HttpError(413, "UPLOAD_TOO_LARGE", "上传请求不能超过 52 MiB。");
}

function invalidMultipart(): HttpError {
  return new HttpError(400, "INVALID_MULTIPART", "上传表单不完整或格式无效。");
}

/** 丢弃剩余请求体，保留 HTTP 连接供 Koa 写出错误响应。 */
function discardRequest(request: IncomingMessage): void {
  if (request.destroyed || request.readableEnded) return;
  // 丢弃期间客户端仍可能断开，监听到 close 后撤销，用空回调处理流的错误事件。
  const ignoreError = () => {};
  request.on("error", ignoreError);
  request.once("close", () => request.off("error", ignoreError));
  request.resume();
}

/** 读取并按 multipart 中的顺序给谱页编号。仅在成功结束表单解析后交给图片解码。 */
async function readMultipart(
  request: IncomingMessage,
  signal: AbortSignal,
): Promise<PendingImage[]> {
  let parser: ReturnType<typeof busboy>;
  try {
    signal.throwIfAborted();
    if (Number(request.headers["content-length"]) > maxRequestBytes) {
      throw requestTooLarge();
    }
    if (
      !/^multipart\/form-data(?:\s*;|\s*$)/i.test(
        request.headers["content-type"] ?? "",
      )
    ) {
      throw new HttpError(
        415,
        "UNSUPPORTED_UPLOAD_TYPE",
        "请使用 multipart/form-data 上传谱图。",
      );
    }
    try {
      parser = busboy({
        headers: request.headers,
        limits: {
          files: maxImageCount,
          // Busboy 到达 fileSize 时就触发 limit；留一字节，刚好 10 MiB 仍会被接受。
          fileSize: maxImageBytes + 1,
          fieldSize: 0,
          fields: 1,
          parts: maxImageCount + 1,
        },
      });
    } catch {
      throw invalidMultipart();
    }
  } catch (error) {
    discardRequest(request);
    throw error;
  }

  return new Promise((resolve, reject) => {
    const images: PendingImage[] = [];
    let bytes = 0;
    let pageNumber = 0;
    let settled = false;

    function detach() {
      request.unpipe(parser);
      request.off("data", onRequestData);
      request.off("error", onRequestError);
      request.off("close", onRequestClose);
      signal.removeEventListener("abort", onAbort);
    }

    function fail(error: unknown) {
      if (settled) return;
      settled = true;
      detach();
      images.length = 0;
      discardRequest(request);
      // Busboy 在同步解析回调后还会访问当前文件流，延至微任务销毁解析器。
      queueMicrotask(() => parser.destroy());
      reject(error);
    }

    function onAbort() {
      fail(signal.reason);
    }

    function onRequestError() {
      fail(invalidMultipart());
    }

    function onRequestClose() {
      if (!request.complete) fail(invalidMultipart());
    }

    function onRequestData(chunk: Buffer) {
      // 计数对象是 HTTP 请求体的原始字节，涵盖边界、表单字段及没有 Content-Length 的请求。
      bytes += chunk.length;
      if (bytes > maxRequestBytes) fail(requestTooLarge());
    }

    parser.on("file", (fieldName, stream) => {
      stream.on("error", onRequestError);
      if (settled || fieldName !== "images") {
        fail(
          new HttpError(
            400,
            "UNEXPECTED_UPLOAD_FIELD",
            "上传表单只接受 images 文件字段。",
          ),
        );
        stream.resume();
        return;
      }

      const currentPage = ++pageNumber;
      const chunks: Buffer[] = [];
      let size = 0;
      stream.on("data", (chunk: Buffer) => {
        if (settled) return;
        size += chunk.length;
        chunks.push(chunk);
      });
      stream.once("limit", () => {
        fail(
          new UploadPageError(
            413,
            currentPage,
            "IMAGE_TOO_LARGE",
            `第 ${currentPage} 页不能超过 10 MiB。`,
          ),
        );
      });
      stream.once("end", () => {
        if (!settled)
          images[currentPage - 1] = {
            pageNumber: currentPage,
            data: Buffer.concat(chunks, size),
          };
        chunks.length = 0;
      });
    });
    parser.on("field", () => {
      fail(
        new HttpError(
          400,
          "UNEXPECTED_UPLOAD_FIELD",
          "上传表单只接受 images 文件字段。",
        ),
      );
    });
    parser.on("filesLimit", () => {
      fail(
        new UploadPageError(
          400,
          maxImageCount + 1,
          "TOO_MANY_IMAGES",
          "一次最多上传 5 张谱图。",
        ),
      );
    });
    parser.on("partsLimit", () => fail(invalidMultipart()));
    parser.on("error", onRequestError);
    parser.once("finish", () => {
      if (settled) return;
      if (images.length === 0) {
        fail(new HttpError(400, "NO_IMAGES", "请上传至少一张谱图。"));
        return;
      }
      settled = true;
      detach();
      resolve(images);
    });

    signal.addEventListener("abort", onAbort, { once: true });
    request.once("error", onRequestError);
    request.once("close", onRequestClose);
    // 先计数再把每块数据交给解析器，使整体上限优先于同一数据块中的表单错误。
    request.on("data", onRequestData);
    request.pipe(parser);
  });
}

/** 部分 libvips 构建只把 APNG 首帧当作 PNG。按 PNG 块边界检查其动画控制块。 */
function isAnimatedPng(data: Buffer): boolean {
  for (let offset = 8; offset + 12 <= data.length; ) {
    const length = data.readUInt32BE(offset);
    const chunkType = data.toString("ascii", offset + 4, offset + 8);
    if (chunkType === "acTL") return true;
    if (chunkType === "IEND") break;
    offset += length + 12;
  }
  return false;
}

/** 按文件签名筛选允许使用的解码器。MIME 和文件名由上传方提供，只用于表单传输。 */
function imageFormat(data: Buffer): "png" | "jpeg" | "webp" | undefined {
  if (data.subarray(0, pngSignature.length).equals(pngSignature)) return "png";
  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return "jpeg";
  if (
    data.toString("ascii", 0, 4) === "RIFF" &&
    data.toString("ascii", 8, 12) === "WEBP"
  )
    return "webp";
}

/** 校验 Sharp 实际识别的格式和完整像素数据，再使用原图及可信的 MIME 类型。 */
async function validateImage(
  { pageNumber, data }: PendingImage,
  signal: AbortSignal,
): Promise<UploadedImage> {
  signal.throwIfAborted();
  const expectedFormat = imageFormat(data);
  if (!expectedFormat) {
    throw new UploadPageError(
      415,
      pageNumber,
      "UNSUPPORTED_IMAGE_TYPE",
      `第 ${pageNumber} 页仅支持 PNG、JPEG 或 WebP。`,
    );
  }
  try {
    const image = sharp(data, {
      failOn: "warning",
      limitInputPixels: maxImagePixels,
    });
    const { format, pages } = await image.metadata();
    signal.throwIfAborted();
    if (format !== expectedFormat)
      throw new Error("图片签名与解码格式不一致。");
    // 扩展 WebP 的 VP8X 标志还可以识别只有一帧的动画文件。
    const animatedWebp =
      format === "webp" &&
      data.toString("ascii", 12, 16) === "VP8X" &&
      (data[20] & 0x02) !== 0;
    if (
      (pages ?? 1) > 1 ||
      (format === "png" && isAnimatedPng(data)) ||
      animatedWebp
    ) {
      throw new UploadPageError(
        415,
        pageNumber,
        "ANIMATED_IMAGE",
        `第 ${pageNumber} 页必须是静态图片。`,
      );
    }
    // metadata 只解析头部。完整解码可发现截断、坏块和其他无法读取像素的情况。
    await image.raw().toBuffer();
    signal.throwIfAborted();
    return { pageNumber, data, mediaType: `image/${format}` };
  } catch (error) {
    signal.throwIfAborted();
    if (error instanceof UploadPageError) throw error;
    throw new UploadPageError(
      415,
      pageNumber,
      "INVALID_IMAGE",
      `第 ${pageNumber} 页无法按 PNG、JPEG 或 WebP 解码，或超过 2500 万像素。`,
    );
  }
}

/** 接收最多五张谱图，按上传顺序逐页解码确认，全部通过后才交给识谱流程。 */
export async function readImages(
  request: IncomingMessage,
  signal: AbortSignal,
): Promise<UploadedImage[]> {
  const pending = await readMultipart(request, signal);
  const images: UploadedImage[] = [];
  for (const image of pending) {
    images.push(await validateImage(image, signal));
  }
  return images;
}
