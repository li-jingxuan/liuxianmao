// @env node
import {
  APICallError,
  NoObjectGeneratedError,
  NoOutputGeneratedError
} from 'ai'
import { HttpError } from '../middleware.ts'
import type { LogWriter } from '../logger-types.ts'
import type { ArtifactStore } from './artifacts/types.ts'
import {
  buildScore,
  ScoreMeasureError,
  ScoreOutputError
} from './score/build.ts'
import { invalidBoundaries, missingLayers } from './score/coverage.ts'
import { ModelOutputError } from './model/index.ts'
import type { ModelQueue } from './model-queue.ts'
import { reviewScore } from './review.ts'
import { recognitionTimeoutError } from './quota.ts'
import type { RecognizedTabPage } from './model/types.ts'
import type {
  PageError,
  PageProgress,
  RecognitionModel,
  RecognitionResult,
  UploadedImage
} from './types.ts'

/** 记录失败是在请求模型时发生，还是在读取模型结果时发生。仅供服务日志使用。 */
interface ModelFailure {
  stage: 'model_request' | 'model_output'
  upstreamStatus?: number
}

/** 可定位到某页的失败在 JSON 和 SSE 中使用同样的错误字段。 */
export class RecognitionPageError extends HttpError {
  /** 可公开给前端的出错页，保留原上传页号，便于原位替换。 */
  readonly pages: readonly PageError[]
  /** 有模型故障时记录诊断信息，下载和识别响应均无需读取此字段。 */
  readonly modelFailure?: ModelFailure

  constructor(
    status: number,
    code: string,
    message: string,
    pages: readonly PageError[],
    modelFailure?: ModelFailure
  ) {
    super(status, code, message)
    this.pages = pages
    this.modelFailure = modelFailure
  }
}

/**
 * 同批谱页并行识别，全部通过后按上传顺序合成并保存一份 .lxm。
 * 普通 JSON 和 SSE 共用此函数。SSE 用 report 发送逐页进度，普通请求传入空回调。
 * 图片问题会逐页收集。模型调用失败、整批超时或服务停机时直接结束本批。
 */
export async function recognizeImages(
  images: readonly UploadedImage[],
  model: RecognitionModel,
  queue: ModelQueue,
  artifacts: ArtifactStore,
  requestId: string,
  signal: AbortSignal,
  report: (progress: PageProgress) => void,
  deadline: number,
  logger?: LogWriter
): Promise<RecognitionResult> {
  // 路由负责断连、超时和停机。另设本批的取消信号，让模型故障也能立即中断其余请求。
  const modelFailure = new AbortController()
  const modelSignal = AbortSignal.any([signal, modelFailure.signal])

  async function recognizePage(
    image: UploadedImage
  ): Promise<RecognizedTabPage | PageError> {
    modelSignal.throwIfAborted()
    const { pageNumber } = image
    report({ pageNumber, stage: 'recognizing' })
    let page: Awaited<ReturnType<RecognitionModel>>
    try {
      // 每页独立排队，只在实际调用模型时占名额。取消同批其他页时，已排队的任务立即移除。
      page = await queue.run(modelSignal, deadline, () =>
        model(image, modelSignal)
      )
    } catch (error) {
      // SDK 异常可能包含上传内容或上游响应，只提取 HTTP 状态和固定阶段。取消优先交给路由处理。
      modelSignal.throwIfAborted()
      if (Date.now() >= deadline) {
        // 即使计时器因事件循环繁忙尚未触发，也要中止其余页，不能误报为模型故障。
        const expired = recognitionTimeoutError()
        modelFailure.abort(expired)
        throw expired
      }
      const status = APICallError.isInstance(error)
        ? error.statusCode
        : undefined
      // 上游有时返回 2xx，却没有给出 SDK 能读取的响应。这样的错误也归入输出失败。
      const invalidOutput =
        (status !== undefined && status >= 200 && status < 300) ||
        error instanceof ModelOutputError ||
        NoObjectGeneratedError.isInstance(error) ||
        NoOutputGeneratedError.isInstance(error)
      const problem = {
        pageNumber,
        code: 'MODEL_UNAVAILABLE',
        message:
          status === 401 || status === 403
            ? '识谱服务无法访问模型，请联系服务管理员。'
            : '模型暂时未返回有效结果。'
      }
      const failure = new RecognitionPageError(
        502,
        problem.code,
        problem.message,
        [problem],
        {
          stage: invalidOutput ? 'model_output' : 'model_request',
          upstreamStatus: status
        }
      )
      // 用首个已脱敏的故障作为取消原因。其余页即使同时抛错或稍后返回，也不再发送进度。
      modelFailure.abort(failure)
      report({ ...problem, stage: 'failed' })
      throw failure
    }
    modelSignal.throwIfAborted()
    if (page.kind !== 'tab') {
      const problem = {
        pageNumber,
        code: page.kind === 'not_tab' ? 'NOT_TAB' : 'UNREADABLE_TAB',
        message: page.reason
      }
      report({ ...problem, stage: 'failed' })
      return problem
    }

    if (page.unsupportedReason) {
      const problem = {
        pageNumber,
        code: 'INVALID_SCORE',
        message: page.unsupportedReason
      }
      report({ ...problem, stage: 'failed' })
      return problem
    }

    report({ pageNumber, stage: 'converting' })
    return page
  }

  // 上传已限制每批最多五页。进度随模型返回即时发送，Promise.all 的结果仍按上传顺序排列。
  // 图片本身的问题作为结果收集，让用户能一次看到全部问题页，只有模型故障或取消才提前终止。
  checkDeadline()
  const results = await Promise.all(images.map(recognizePage))
  checkDeadline()
  const pages: RecognizedTabPage[] = []
  const problems: PageError[] = []
  for (const result of results) {
    if ('kind' in result) pages.push(result)
    else problems.push(result)
  }

  // 有问题页时返回完整清单。只发布能覆盖本次全部页的成品。
  if (problems.length > 0) {
    if (problems.some(({ code }) => code === 'INVALID_SCORE')) {
      throw new RecognitionPageError(
        422,
        'INVALID_SCORE',
        '谱面包含当前无法转换的内容。',
        problems
      )
    }
    throw new RecognitionPageError(
      422,
      'UNRECOGNIZABLE_PAGES',
      '请替换以下谱页后重新提交。',
      problems
    )
  }

  // 同步合谱占用事件循环时 timeout 的回调可能还未触发。所有阶段共享预占时刻，复核不得重新计时。
  function checkDeadline() {
    signal.throwIfAborted()
    if (Date.now() >= deadline) throw recognitionTimeoutError()
  }
  function incomplete(failures: { pageNumber: number; message: string }[]) {
    if (!failures.length) return
    // 输入图片未被判定损坏，不能发送会强制换图的 INVALID_SCORE。页进度和最终错误共用同一份内容。
    const code = 'INCOMPLETE_TRANSCRIPTION'
    const errors = failures.map((problem) => ({ ...problem, code }))
    for (const problem of errors) report({ ...problem, stage: 'failed' })
    throw new RecognitionPageError(
      502,
      code,
      errors.map((error) => error.message).join(''),
      errors
    )
  }
  checkDeadline()
  incomplete(
    invalidBoundaries(pages).map((pageNumber) => ({
      pageNumber,
      message: `第 ${pageNumber} 页谱行或小节不完整，请用原图重试。`
    }))
  )
  let score: ReturnType<typeof buildScore>
  try {
    score = buildScore(pages)
  } catch (error) {
    checkDeadline()
    if (error instanceof ScoreOutputError)
      throw new HttpError(
        500,
        'INTERNAL_ERROR',
        '曲谱未通过导入校验，请稍后重试。'
      )
    // 编辑器预检失败后整批终止，避免把缺页或打不开的曲谱交给用户。
    const code = 'INVALID_SCORE'
    const message = '识别结果无法合成可导入的曲谱。'
    if (error instanceof ScoreMeasureError) {
      // 只有合谱自身生成的小节校验文案可公开。编辑器或第三方的原始异常仍用通用提示。
      const problem = {
        pageNumber: error.pageNumber,
        code,
        message: error.message
      }
      report({ ...problem, stage: 'failed' })
      throw new RecognitionPageError(422, code, message, [problem])
    }
    throw new HttpError(422, code, message)
  }

  checkDeadline()
  const first = score
  score = await reviewScore(
    first,
    pages,
    images,
    model,
    queue,
    signal,
    deadline
  )
  checkDeadline()
  // 只取服务端枚举和有效数量，不展开复核对象。此处尚未提交额度，日志也不能预报发布成功。
  logger?.write('info', 'score_recognition.coverage', {
    pageCount: pages.length,
    ...score.counts,
    checks: [
      ...new Set(
        first.issues.map(({ level, range }) => `${level}.${range.field}`)
      )
    ],
    correctionAccepted: first !== score,
    reviewCount: score.reviews.length
  })
  incomplete(missingLayers(score.issues))
  // 取件地址与额度一起提交后才能标记成功。提交后的断线不能把已发布结果改判为失败。
  checkDeadline()
  const artifact = await artifacts.publish(score, signal, requestId, deadline)
  for (const { pageNumber } of images)
    report({ pageNumber, stage: 'succeeded' })
  // 自动补全不属于失败页。只在成品可用时给 JSON 和 SSE 同一份复核清单，普通成功响应保持原样。
  return {
    ...artifact,
    pageCount: images.length,
    ...(score.reviews.length ? { reviews: score.reviews } : {})
  }
}
