// @env node
import { createOpenAI } from '@ai-sdk/openai'
import { generateText, Output } from 'ai'
import type { AudioRecognitionMode } from '../config.ts'
import {
  layeredAnswerSchema,
  melodyAnswerSchema,
  type Answer,
  type Window
} from './analysis.ts'
import { vocalPrompt } from './vocal-schema.ts'

/** 仅适配器在获得“未执行”的可靠证据时可抛出。网络断开或超时不能映射成此类。 */
export class UnexecutedAudioRequest extends Error {}

export interface AudioChannel {
  identity: string
  notice: string
  // 仅本地测试允许单价未知（null），此时 budget 按尝试次数计，不能按免费处理。
  maxCostPerCall: number | null
  budget: number
  /** 只有明确支持分层且本单有听写授权时才能选择此入口。旧渠道默认仍只接收旋律任务。 */
  recognizePerformance?: AudioChannel['recognize']
  recognize: (
    wav: Buffer,
    window: Window,
    rate: number,
    signal: AbortSignal,
    review: boolean
  ) => Promise<{ answer: Answer; inputTokens: number; outputTokens: number }>
}

// 只有经授权完成听音盲测、留存核对和费用评估后才能在代码中登记精确组合。
// 首版没有已核验渠道。禁止仅凭密钥、名称或图片成功推断可发送用户音频。
const verified: {
  baseURL: string
  modelId: string
  terms: Omit<AudioChannel, 'recognize'> & { maxCostPerCall: number }
}[] = []

// 本地测试渠道已分别验证旋律和分层证据，尚未核实留存、价格或联合请求的稳定性。
// 通过独立身份防止跨渠道恢复旧单；可听写不表示用户已授权，仍须逐单核对受理凭据。
// 600 秒首轮最多 20 窗；同一任务的复核和补发也占用这 20 次，不能据此推算实际账单。
const localTest = {
  baseURL: 'https://api.kbsfdxc.com/coding/v1',
  modelId: 'gpt-6.3-astra',
  terms: {
    identity: 'local-test:kbsfdxc:coding/v1:gpt-6.3-astra',
    notice:
      '仅限本地测试。第三方留存规则和单价尚未核实，可能产生费用。仅提交你有权发送给第三方测试的音频。',
    maxCostPerCall: null,
    budget: 20
  }
}

export function audioChannel(
  apiKey: string | undefined,
  modelId: string,
  baseURL: string,
  mode: AudioRecognitionMode = 'off'
): AudioChannel | undefined {
  if (mode === 'off' || !apiKey?.trim()) return
  // 优先使用正式审核条款。测试例外也必须精确匹配网关路径和模型，禁止按域名或前缀放行。
  const matches = (item: { modelId: string; baseURL: string }) =>
    item.modelId === modelId && item.baseURL === baseURL
  const record =
    verified.find(matches) ??
    (mode === 'local-test' && matches(localTest) ? localTest : undefined)
  if (!record) return
  return {
    ...record.terms,
    recognize: chatRecognizer(apiKey, modelId, baseURL),
    // 仅为已限定的本地测试组合开放听写，未来新增正式渠道仍须逐一核验该用途。
    ...(record === localTest
      ? { recognizePerformance: chatRecognizer(apiKey, modelId, baseURL, true) }
      : {})
  }
}

/** 仅使用 Chat 的音频部件；请求体不携带文件名、标签、账号和编配偏好。关闭重试和 HTTP 重定向。 */
export function chatRecognizer(
  apiKey: string,
  modelId: string,
  baseURL: string,
  performance = false
): AudioChannel['recognize'] {
  // 音频与区间沿用原请求；分层在同一轮结构化答复中完成，不能额外付费补发歌词请求。
  const instruction = performance ? vocalPrompt : '不生成、不补全、不听写歌词。'
  const model = createOpenAI({
    apiKey,
    baseURL,
    fetch: (url, options) => fetch(url, { ...options, redirect: 'error' })
  }).chat(modelId)
  return async (wav, w, rate, signal, review) => {
    const result = await generateText({
      model,
      maxRetries: 0,
      abortSignal: signal,
      maxOutputTokens: 16000,
      providerOptions: { openai: { store: false } },
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              // 两侧上下文用于核对同一延音；若按核心边界截断，就无法区分重起和音高分歧。
              text: `${review ? '仔细复核' : '识别'}已授权录音，windowId=${w.windowId}。整窗 ${((w.right - w.left) * 1000) / rate} ms，核心区 [${((w.start - w.left) * 1000) / rate},${((w.end - w.left) * 1000) / rate}) ms。所有时间相对整窗开始，按毫秒升序，不超出整窗。notes 仅转录实际听到的单线主唱和器乐主题。音符不可重叠；跨核心边界的延音保留整窗内实际起止时间，不按核心区截断。同音重起分开记录，continued/continues 仅标记延续进出整窗的音。音高不确定时保留候选。sections 连续覆盖核心区，明确主唱活动、静音、休止与未知。给出四分音符速度、拍号、每小节第一拍时间、调性与有依据的和弦。无法确定调拍填 null，无法完整听取不得返回成功。${instruction}`
            },
            { type: 'file', mediaType: 'audio/wav', data: wav }
          ]
        }
      ],
      output: Output.object({
        schema: performance ? layeredAnswerSchema : melodyAnswerSchema
      })
    })
    const { inputTokens, outputTokens } = result.usage
    if (result.finishReason !== 'stop' || !inputTokens || !outputTokens)
      throw new Error('AUDIO_CALL_UNKNOWN')
    return { answer: result.output, inputTokens, outputTokens }
  }
}

/** PCM 已在隔离进程裁到授权范围，二次检查实际字节数，写纯音频头，杜绝上下文带出选区。 */
export function wavWindow(
  pcm: Buffer,
  w: Window,
  rate: number,
  origin: number
) {
  const start = (w.left - origin) * 2,
    end = (w.right - origin) * 2
  if (start < 0 || end > pcm.length || start >= end || end - start > 68 * rate)
    throw new Error('AUDIO_INCOMPLETE')
  const h = Buffer.alloc(44)
  h.write('RIFF')
  h.writeUInt32LE(36 + end - start, 4)
  h.write('WAVEfmt ', 8)
  h.writeUInt32LE(16, 16)
  h.writeUInt16LE(1, 20)
  h.writeUInt16LE(1, 22)
  h.writeUInt32LE(rate, 24)
  h.writeUInt32LE(rate * 2, 28)
  h.writeUInt16LE(2, 32)
  h.writeUInt16LE(16, 34)
  h.write('data', 36)
  h.writeUInt32LE(end - start, 40)
  return Buffer.concat([h, pcm.subarray(start, end)])
}
