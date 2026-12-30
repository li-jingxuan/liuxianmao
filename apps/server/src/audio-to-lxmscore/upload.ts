// @env node
import { execFile } from 'node:child_process'
import { createWriteStream } from 'node:fs'
import type { IncomingMessage } from 'node:http'
import { fileURLToPath } from 'node:url'
import { pipeline } from 'node:stream/promises'
import busboy from 'busboy'
import { z } from 'zod'
import { HttpError } from '../middleware.ts'
import { maxAudioBytes, type Job } from './jobs.ts'

const requestSchema = z.strictObject({
  jobId: z.uuidv4(),
  // 保留旧客户端只授权听音的语义。必须显式传布尔 true 才可听写；字符串、顶层
  // lyrics 之类的编配选项一律不能提升授权范围，也不能由服务端默认勾选。
  consent: z.strictObject({
    accepted: z.literal(true),
    performance: z.boolean().optional()
  }),
  maxSeconds: z.int().min(1).max(600),
  range: z
    .strictObject({
      startMs: z.int().min(0).max(600000),
      endMs: z.int().positive().max(600000)
    })
    .optional()
})
const invalid = () =>
  new HttpError(
    422,
    'AUDIO_CONFIRMATION_REQUIRED',
    '请确认上传文件、授权范围与用量。'
  )
const large = () =>
  new HttpError(
    413,
    'AUDIO_TOO_LARGE',
    'MP3 不得超过 30 MiB，请求不得超过 31 MiB。'
  )

/** 表单和文件分开按实收字节限流。只给解析器一次写文件的机会，限制触发也要等待文件关闭。 */
export async function upload(
  req: IncomingMessage,
  path: string,
  signal: AbortSignal
) {
  const limit = maxAudioBytes + 1024 * 1024
  if (Number(req.headers['content-length']) > limit) throw large()
  if (!/^multipart\/form-data;/i.test(req.headers['content-type'] ?? ''))
    throw new HttpError(415, 'AUDIO_FORMAT', '请上传 MP3 文件。')
  let parser: ReturnType<typeof busboy>
  try {
    parser = busboy({
      headers: req.headers,
      limits: {
        files: 1,
        fields: 1,
        parts: 3,
        fieldSize: 4096,
        fileSize: maxAudioBytes + 1
      }
    })
  } catch {
    throw invalid()
  }
  let bytes = 0,
    field: string | undefined,
    write: Promise<void> | undefined
  let failure: HttpError | undefined
  const reject = () => {
    failure ??= invalid()
  }
  parser
    .on('fieldsLimit', reject)
    .on('filesLimit', reject)
    .on('partsLimit', reject)
  parser.on('field', (name, value, info) => {
    if (name !== 'request' || info.valueTruncated) reject()
    field = value
  })
  parser.on('file', (name, file) => {
    if (name !== 'audio') reject()
    file.once('limit', () => {
      failure = large()
    })
    write = pipeline(
      file,
      createWriteStream(path, { flags: 'wx', mode: 0o600, flush: true }),
      { signal }
    ).catch(() => {
      failure ??= new HttpError(503, 'AUDIO_STORAGE', '上传失败，请重试。')
      parser.destroy(failure)
    })
  })
  const idle = () => parser.destroy(invalid())
  const timer = setTimeout(idle, 150000)
  const count = (chunk: Buffer) => {
    timer.refresh()
    bytes += chunk.length
    if (bytes > limit) parser.destroy(large())
  }
  const stop = () => parser.destroy(invalid())
  try {
    signal.throwIfAborted()
    await new Promise<void>((resolve, reject) => {
      signal.addEventListener('abort', stop, { once: true })
      parser.once('error', reject).once('finish', resolve)
      req
        .once('aborted', stop)
        .once('error', stop)
        .on('data', count)
        .pipe(parser)
    })
  } catch (error) {
    req.unpipe(parser)
    req.resume()
    throw error instanceof HttpError ? error : invalid()
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', stop)
    req.off('aborted', stop).off('error', stop).off('data', count)
    await write
  }
  if (failure) throw failure
  if (!field || !write) throw invalid()
  try {
    return requestSchema.parse(JSON.parse(field))
  } catch {
    throw invalid()
  }
}

/** 子进程只运行固定 WASM 解码器，不继承凭据、NODE_OPTIONS 或模型客户端。
 * 输出尾部的帧数用于复查原音和受理时一致，超时、异常退出均不能当成静音。 */
export function decode(path: string, signal: AbortSignal, row?: Job) {
  const worker = fileURLToPath(
    new URL(
      import.meta.url.endsWith('.ts')
        ? './audio-worker.ts'
        : './audio-worker.js',
      import.meta.url
    )
  )
  return new Promise<{ sampleRate: number; validFrames: number; pcm: Buffer }>(
    (resolve, reject) => {
      execFile(
        process.execPath,
        [
          '--max-old-space-size=128',
          '--permission',
          // 固定模块与原音需要读权限；禁写文件、启动子进程或加载原生插件。
          '--allow-fs-read=*',
          worker,
          path,
          String(row?.start_frame ?? 0),
          String(row?.end_frame ?? 0)
        ],
        {
          signal,
          env: {},
          timeout: 30000,
          killSignal: 'SIGKILL',
          maxBuffer: 600 * 48000 * 2 + 8,
          encoding: 'buffer'
        },
        (error, bytes) => {
          if (error?.code === 2)
            return reject(
              new HttpError(422, 'AUDIO_RANGE', '整首不得超过 10 分钟。')
            )
          if (error || bytes.length < 8)
            return reject(
              new HttpError(415, 'AUDIO_FORMAT', '无法完整解码 MP3。')
            )
          const sampleRate = bytes.readUInt32BE(bytes.length - 8),
            validFrames = bytes.readUInt32BE(bytes.length - 4)
          if (
            row &&
            (row.sample_rate !== sampleRate ||
              row.valid_frames !== validFrames ||
              bytes.length !== 8 + 2 * (row.end_frame - row.start_frame))
          )
            return reject(new Error('原音帧范围不匹配'))
          resolve({ sampleRate, validFrames, pcm: bytes.subarray(0, -8) })
        }
      )
    }
  )
}
