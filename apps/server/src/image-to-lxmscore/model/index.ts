// @env node
import { createOpenAI } from '@ai-sdk/openai'
import { streamText, NoObjectGeneratedError, Output } from 'ai'
import type { z } from 'zod'
import type { LogWriter } from '../../logger-types.ts'
import type { RecognitionModel, UploadedImage } from '../types.ts'
import { firstPassInstructions, reviewInstructions } from './instructions.ts'
import { correctionSchema, recognitionOutputSchema } from './schema.ts'

/** SDK 可能在被截断的响应中解析出完整 JSON。显式区分协议错误与网络失败，日志不携带响应原文。 */
export class ModelOutputError extends Error {}

/** 两次请求共享模型、图片精度和隐私设置，使用不同的严格结构，禁止供应商 SDK 自动重试。 */
export function createRecognitionModel(
  apiKey: string,
  modelId: string,
  logger?: LogWriter
): RecognitionModel {
  const model = createOpenAI({
    apiKey,
    baseURL: 'https://api.kbsfdxc.com/codex/v1'
  }).responses(modelId)

  async function request<T>(
    image: UploadedImage,
    signal: AbortSignal,
    schema: z.ZodType<T>,
    system: string,
    text: string
  ): Promise<T> {
    const start = Date.now()
    let finishReason, usage
    try {
      // 长谱逐页输出数千个音符字段。持续接收上游数据，避免非流式响应长时间无字节而断开。
      // 只在整个响应正常结束后取完整对象，不向浏览器发送局部 JSON，也不记录 SDK 原始异常。
      let streamError: unknown
      const result = streamText({
        model,
        onError: ({ error }) => {
          streamError = error
        },
        system,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text },
              {
                type: 'file',
                data: image.data,
                mediaType: image.mediaType,
                providerOptions: { openai: { imageDetail: 'high' } }
              }
            ]
          }
        ],
        output: Output.object({ schema }),
        abortSignal: signal,
        maxRetries: 0,
        providerOptions: { openai: { store: false } }
      })
      await result.consumeStream({
        onError: (error) => {
          streamError = error
        }
      })
      if (streamError) throw streamError
      finishReason = await result.finishReason
      usage = await result.usage
      if (finishReason !== 'stop')
        throw new ModelOutputError('模型未正常结束。')
      return await result.output
    } catch (error) {
      // SDK 可能在读取最终结构时才发现 JSON 残缺。保留之前取得的结束原因和用量，不能把未知值记作零。
      if (NoObjectGeneratedError.isInstance(error)) {
        finishReason ??= error.finishReason
        usage ??= error.usage
      }
      throw error
    } finally {
      logger?.write('info', 'score_recognition.model', {
        pageNumber: image.pageNumber,
        stage: system === firstPassInstructions ? 'transcribe' : 'review',
        durationMs: Date.now() - start,
        finishReason: finishReason ?? null,
        inputTokens: usage?.inputTokens ?? null,
        outputTokens: usage?.outputTokens ?? null
      })
    }
  }

  const recognize: RecognitionModel = async (image, signal) => {
    const output = await request(
      image,
      signal,
      recognitionOutputSchema,
      firstPassInstructions,
      `请转录上传顺序中的第 ${image.pageNumber} 页。`
    )
    const reason = output.reason?.trim()
    if (output.kind === 'not_tab')
      return { kind: 'not_tab', reason: reason || '图片中未发现吉他六线谱。' }
    if (output.kind === 'unreadable')
      return {
        kind: 'unreadable',
        reason: reason || '图片中的六线谱无法清楚辨认。'
      }
    if (!output.tab) throw new ModelOutputError('识谱模型缺少六线谱内容。')
    return { kind: 'tab', ...output.tab }
  }
  recognize.review = (image, page, target, signal) => {
    // 保留原页编号。只附带目标小节，避免长谱整页重传消耗复核预算。
    const measures = page.measures.flatMap((content, index) =>
      target.ranges.some(
        ({ first, last }) => first <= index + 1 && last >= index + 1
      )
        ? [{ measure: index + 1, content }]
        : []
    )
    return request(
      image,
      signal,
      correctionSchema,
      reviewInstructions,
      JSON.stringify({ ...target, measures, diagrams: page.diagrams })
    )
  }
  return recognize
}
