// @env node
import {
  APICallError,
  NoObjectGeneratedError,
  NoOutputGeneratedError
} from 'ai'
import { HttpError } from '../middleware.ts'
import { buildScore, ScoreMeasureError } from './score.ts'
import type { RecognizedTabPage } from './model-types.ts'
import type {
  PageError,
  PageProgress,
  RecognitionDependencies,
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
 * 按上传顺序逐页识别，全部通过后合成并保存一份 .lxm。
 * 普通 JSON 和 SSE 共用此函数。SSE 用 report 发送逐页进度，普通请求传入空回调。
 * 图片问题会逐页收集。模型调用失败、整批超时或服务停机时直接结束本批。
 */
export async function recognizeImages(
  images: readonly UploadedImage[],
  model: RecognitionModel,
  artifacts: RecognitionDependencies['artifacts'],
  signal: AbortSignal,
  report: (progress: PageProgress) => void
): Promise<RecognitionResult> {
  const pages: RecognizedTabPage[] = [] // 保留可合并的谱页，顺序与上传一致。
  const problems: PageError[] = [] // 记录用户需要处理的页和具体原因。

  // 循环里等待本页识别完成才发下一页。一页只调用一次，模糊或不支持的页会记下来再继续。
  for (const image of images) {
    signal.throwIfAborted()
    const { pageNumber } = image
    report({ pageNumber, stage: 'recognizing' })
    let page: Awaited<ReturnType<RecognitionModel>>
    try {
      page = await model(image, signal)
    } catch (error) {
      // SDK 异常可能包含上传内容或上游响应，只提取 HTTP 状态和固定阶段。取消优先交给路由处理。
      signal.throwIfAborted()
      const status = APICallError.isInstance(error)
        ? error.statusCode
        : undefined
      // 上游有时返回 2xx，却没有给出 SDK 能读取的响应。这样的错误也归入输出失败。
      const invalidOutput =
        (status !== undefined && status >= 200 && status < 300) ||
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
      report({ ...problem, stage: 'failed' })
      throw new RecognitionPageError(
        502,
        problem.code,
        problem.message,
        [problem],
        {
          stage: invalidOutput ? 'model_output' : 'model_request',
          upstreamStatus: status
        }
      )
    }
    signal.throwIfAborted()
    if (page.kind !== 'tab') {
      const problem = {
        pageNumber,
        code: page.kind === 'not_tab' ? 'NOT_TAB' : 'UNREADABLE_TAB',
        message: page.reason
      }
      problems.push(problem)
      report({ ...problem, stage: 'failed' })
      continue
    }

    if (page.unsupportedReason) {
      const problem = {
        pageNumber,
        code: 'INVALID_SCORE',
        message: page.unsupportedReason
      }
      problems.push(problem)
      report({ ...problem, stage: 'failed' })
      continue
    }

    pages.push(page)
    // 本页已进入待合谱列表。真正拼接小节会等全部谱页检查完毕。
    report({ pageNumber, stage: 'converting' })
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

  let score: ReturnType<typeof buildScore>
  try {
    score = buildScore(pages)
  } catch (error) {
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

  // 取件地址可用后才把页面标记为成功，取消后停止发送成功进度。
  const artifact = await artifacts.publish(score, signal)
  signal.throwIfAborted()
  for (const { pageNumber } of images)
    report({ pageNumber, stage: 'succeeded' })
  return { ...artifact, pageCount: images.length }
}
