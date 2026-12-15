// @env node
import type { IncomingMessage } from 'node:http'
import busboy from 'busboy'
import sharp from 'sharp'
import { HttpError } from '../middleware.ts'
import type { PageError, UploadedImage } from './types.ts'

/** 表单中已收完的原始文件，待校验文件签名和元数据后才有可信的媒体类型。 */
type PendingImage = Pick<UploadedImage, 'pageNumber' | 'data'>

// 请求体还包括表单边界和字段头，单独限制实际收到的总字节数。
const bytesPerMiB = 1024 * 1024
const maxImageCount = 5
const maxImageBytes = 10 * bytesPerMiB
const maxRequestBytes = 52 * bytesPerMiB
const maxImagePixels = 25_000_000

/** PNG 固定的 8 字节文件头，用于筛选允许交给 Sharp 读取的格式。 */
const pngSignature = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a
])

/** 可定位到某一上传页的请求错误，供 JSON 和 SSE 入流前的错误响应共用。 */
class UploadPageError extends HttpError {
  /** 与逐页识谱错误共用的响应结构，页码从 1 开始。 */
  readonly pages: readonly PageError[]

  constructor(
    status: number,
    pageNumber: number,
    code: string,
    message: string
  ) {
    super(status, code, message)
    this.pages = [{ pageNumber, code, message }]
  }
}

/** 声明的请求体长度或实际收到的总字节数超限时，使用同一错误响应。 */
function requestTooLarge(): HttpError {
  return new HttpError(
    413,
    'UPLOAD_TOO_LARGE',
    `上传请求不能超过 ${maxRequestBytes / bytesPerMiB} MiB。`
  )
}

/** 拒绝文本字段或使用其他字段名上传的文件。 */
function unexpectedField(): HttpError {
  return new HttpError(
    400,
    'UNEXPECTED_UPLOAD_FIELD',
    '上传表单只接受 images 文件字段。'
  )
}

/** 表单边界无效、解析失败或请求体尚未收完就断开时，统一报告表单错误。 */
function invalidMultipart(): HttpError {
  return new HttpError(400, 'INVALID_MULTIPART', '上传表单不完整或格式无效。')
}

/** 丢弃剩余请求体，保留 HTTP 连接供 Koa 写出错误响应。 */
function discardRequest(request: IncomingMessage): void {
  if (request.destroyed || request.readableEnded) return
  // 丢弃期间客户端仍可能断开，监听到 close 后撤销，用空回调处理流的错误事件。
  const ignoreError = () => {}
  request.on('error', ignoreError)
  request.once('close', () => request.off('error', ignoreError))
  request.resume()
}

/** 读取并按 multipart 中的顺序给谱页编号。整个表单解析成功后才检查图片。 */
async function readMultipart(
  request: IncomingMessage,
  signal: AbortSignal
): Promise<PendingImage[]> {
  let parser: ReturnType<typeof busboy>
  try {
    signal.throwIfAborted()
    // 有长度头时可以提前拒绝过大的请求。缺少长度头时，仍会按收到的数据累计检查。
    if (Number(request.headers['content-length']) > maxRequestBytes) {
      throw requestTooLarge()
    }
    if (
      !/^multipart\/form-data(?:\s*;|\s*$)/i.test(
        request.headers['content-type'] ?? ''
      )
    ) {
      throw new HttpError(
        415,
        'UNSUPPORTED_UPLOAD_TYPE',
        '请使用 multipart/form-data 上传谱图。'
      )
    }
    try {
      parser = busboy({
        headers: request.headers,
        limits: {
          files: maxImageCount,
          // Busboy 到达 fileSize 时就触发 limit；留一字节，刚好 10 MiB 仍会被接受。
          fileSize: maxImageBytes + 1,
          // 让解析器报告首个文本字段，由 field 回调拒绝。普通文本内容无需保留。
          fieldSize: 0,
          fields: 1,
          // Busboy 达到 parts 就会发出 partsLimit，将触发值设在五张图之外，恰好五张仍可通过。
          parts: maxImageCount + 1
        }
      })
    } catch {
      throw invalidMultipart()
    }
  } catch (error) {
    discardRequest(request)
    throw error
  }

  return new Promise((resolve, reject) => {
    // 已收完的文件暂存于内存。整个表单成功结束后才开始校验图片。
    const images: PendingImage[] = []
    let bytes = 0
    // 文件流到达时就分配页码，大小超限等错误可以定位到对应页。
    let pageNumber = 0
    // 取消、断开、解析错误等事件可能接连触发，由第一个完成或失败的事件决定结果。
    let settled = false

    /** 结束解析后解除请求与解析器的连接，并移除本轮注册的请求监听。 */
    function detach() {
      request.unpipe(parser)
      request.off('data', onRequestData)
      request.off('error', onRequestError)
      request.off('close', onRequestClose)
      signal.removeEventListener('abort', onAbort)
    }

    /** 整批失败时清空已收完的图片，再接收并丢弃剩余请求体，以便返回错误。 */
    function fail(error: unknown) {
      if (settled) return
      settled = true
      detach()
      images.length = 0
      discardRequest(request)
      // Busboy 在同步解析回调后还会访问当前文件流，延至微任务销毁解析器。
      queueMicrotask(() => parser.destroy())
      reject(error)
    }

    function onAbort() {
      fail(signal.reason)
    }

    function onRequestError() {
      fail(invalidMultipart())
    }

    function onRequestClose() {
      // close 也可能出现在请求完整接收后，只把中途断开视为表单损坏。
      if (!request.complete) fail(invalidMultipart())
    }

    function onRequestData(chunk: Buffer) {
      // 计数对象是 HTTP 请求体的原始字节，涵盖边界、表单字段及没有 Content-Length 的请求。
      bytes += chunk.length
      if (bytes > maxRequestBytes) fail(requestTooLarge())
    }

    parser.on('file', (fieldName, stream) => {
      stream.on('error', onRequestError)
      if (settled || fieldName !== 'images') {
        fail(unexpectedField())
        stream.resume()
        return
      }

      const currentPage = ++pageNumber
      // 单页按块暂存，文件结束后再合并成一份原图。size 只计该文件的内容。
      const chunks: Buffer[] = []
      let size = 0
      stream.on('data', (chunk: Buffer) => {
        if (settled) return
        size += chunk.length
        chunks.push(chunk)
      })
      stream.once('limit', () => {
        fail(
          new UploadPageError(
            413,
            currentPage,
            'IMAGE_TOO_LARGE',
            `第 ${currentPage} 页不能超过 ${maxImageBytes / bytesPerMiB} MiB。`
          )
        )
      })
      stream.once('end', () => {
        if (!settled)
          images[currentPage - 1] = {
            pageNumber: currentPage,
            data: Buffer.concat(chunks, size)
          }
        chunks.length = 0
      })
    })
    parser.on('field', () => fail(unexpectedField()))
    parser.on('filesLimit', () => {
      // 解析器到达文件数上限后跳过多出的文件，用第一张被跳过的图片页码报告错误。
      fail(
        new UploadPageError(
          400,
          maxImageCount + 1,
          'TOO_MANY_IMAGES',
          `一次最多上传 ${maxImageCount} 张谱图。`
        )
      )
    })
    parser.on('partsLimit', () => fail(invalidMultipart()))
    parser.on('error', onRequestError)
    parser.once('finish', () => {
      if (settled) return
      if (images.length === 0) {
        fail(new HttpError(400, 'NO_IMAGES', '请上传至少一张谱图。'))
        return
      }
      settled = true
      detach()
      resolve(images)
    })

    signal.addEventListener('abort', onAbort, { once: true })
    request.once('error', onRequestError)
    request.once('close', onRequestClose)
    // 先计数再把每块数据交给解析器，使整体上限优先于同一数据块中的表单错误。
    request.on('data', onRequestData)
    request.pipe(parser)
  })
}

/** 解码器有时只读出动态 PNG 的第一帧，因此再检查文件里是否带有动画标记。 */
function isAnimatedPng(data: Buffer): boolean {
  for (let offset = pngSignature.length; offset + 12 <= data.length; ) {
    // 每个块除内容外还有长度、类型和校验值，共占 12 字节。
    const length = data.readUInt32BE(offset)
    const chunkType = data.toString('ascii', offset + 4, offset + 8)
    if (chunkType === 'acTL') return true
    if (chunkType === 'IEND') break
    offset += length + 12
  }
  return false
}

/** 看文件开头的固定字节，筛出允许读取的图片格式。文件名和上传时声明的格式都由用户提供。 */
function imageFormat(data: Buffer): 'png' | 'jpeg' | 'webp' | undefined {
  if (data.subarray(0, pngSignature.length).equals(pngSignature)) return 'png'
  if (data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return 'jpeg'
  if (
    data.toString('ascii', 0, 4) === 'RIFF' &&
    data.toString('ascii', 8, 12) === 'WEBP'
  )
    return 'webp'
}

/** 仅检查签名、元数据和动画标记。像素数据损坏的图片仍可能通过，模型接收上传的原始字节。 */
async function validateImage(
  { pageNumber, data }: PendingImage,
  signal: AbortSignal
): Promise<UploadedImage> {
  signal.throwIfAborted()
  const expectedFormat = imageFormat(data)
  if (!expectedFormat) {
    throw new UploadPageError(
      415,
      pageNumber,
      'UNSUPPORTED_IMAGE_TYPE',
      `第 ${pageNumber} 页仅支持 PNG、JPEG 或 WebP。`
    )
  }
  try {
    const { format, pages } = await sharp(data, {
      failOn: 'warning',
      // Sharp 在读取元数据时就按头部宽高检查像素上限，无需把压缩图片展开为像素缓冲区。
      limitInputPixels: maxImagePixels
    }).metadata()
    signal.throwIfAborted()
    if (format !== expectedFormat) throw new Error('图片签名与实际格式不一致。')
    // 扩展 WebP 的 VP8X 标志还可以识别只有一帧的动画文件。
    const animatedWebp =
      format === 'webp' &&
      data.toString('ascii', 12, 16) === 'VP8X' &&
      (data[20] & 0x02) !== 0
    if (
      (pages ?? 1) > 1 ||
      (format === 'png' && isAnimatedPng(data)) ||
      animatedWebp
    ) {
      throw new UploadPageError(
        415,
        pageNumber,
        'ANIMATED_IMAGE',
        `第 ${pageNumber} 页必须是静态图片。`
      )
    }
    return { pageNumber, data, mediaType: `image/${format}` }
  } catch (error) {
    // 读取元数据期间可能发生取消，优先保留取消原因，避免将它报告成图片损坏。
    signal.throwIfAborted()
    if (error instanceof UploadPageError) throw error
    throw new UploadPageError(
      415,
      pageNumber,
      'INVALID_IMAGE',
      `第 ${pageNumber} 页无法读取图片信息，或超过 ${maxImagePixels / 10_000} 万像素。`
    )
  }
}

/** 按上传顺序逐页校验，任一页失败就拒绝整批，不预占额度或调用模型。 */
export async function readImages(
  request: IncomingMessage,
  signal: AbortSignal
): Promise<UploadedImage[]> {
  const pending = await readMultipart(request, signal)
  const images: UploadedImage[] = []
  for (const image of pending) {
    images.push(await validateImage(image, signal))
  }
  return images
}
