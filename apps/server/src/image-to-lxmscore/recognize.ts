// @env node
import { HttpError } from "../middleware.ts";
import { buildScore } from "./score.ts";
import type { RecognizedTabPage } from "./model-types.ts";
import type {
  PageError,
  PageProgress,
  RecognitionDependencies,
  RecognitionModel,
  RecognitionResult,
  UploadedImage,
} from "./types.ts";

/** 可定位到某页的失败在 JSON 和 SSE 中使用同样的错误字段。 */
export class RecognitionPageError extends HttpError {
  readonly pages: readonly PageError[];

  constructor(
    status: number,
    code: string,
    message: string,
    pages: readonly PageError[],
  ) {
    super(status, code, message);
    this.pages = pages;
  }
}

/** 两种响应共用这条流程，页序和成品字节始终由服务决定。 */
export async function recognizeImages(
  images: readonly UploadedImage[],
  model: RecognitionModel,
  artifacts: RecognitionDependencies["artifacts"],
  signal: AbortSignal,
  report: (progress: PageProgress) => void,
): Promise<RecognitionResult> {
  const pages: RecognizedTabPage[] = [];
  const problems: PageError[] = [];

  // 一页只问模型一次。即使某页模糊，也继续检查后面的页，方便用户一次换完问题图片。
  for (const image of images) {
    signal.throwIfAborted();
    const { pageNumber } = image;
    report({ pageNumber, stage: "recognizing" });
    let page: Awaited<ReturnType<RecognitionModel>>;
    try {
      page = await model(image, signal);
    } catch {
      // 模型异常可能带请求内容。只公开固定文案和页号，取消时保留原有的超时或停机原因。
      signal.throwIfAborted();
      const problem = {
        pageNumber,
        code: "MODEL_UNAVAILABLE",
        message: "模型暂时未返回有效结果。",
      };
      report({ ...problem, stage: "failed" });
      throw new RecognitionPageError(502, problem.code, problem.message, [
        problem,
      ]);
    }
    signal.throwIfAborted();
    if (page.kind !== "tab") {
      const problem = {
        pageNumber,
        code: page.kind === "not_tab" ? "NOT_TAB" : "UNREADABLE_TAB",
        message: page.reason,
      };
      problems.push(problem);
      report({ ...problem, stage: "failed" });
      continue;
    }

    if (page.unsupportedReason) {
      const problem = {
        pageNumber,
        code: "INVALID_SCORE",
        message: page.unsupportedReason,
      };
      problems.push(problem);
      report({ ...problem, stage: "failed" });
      continue;
    }

    pages.push(page);
    report({ pageNumber, stage: "converting" });
  }

  if (problems.length > 0) {
    if (problems.some(({ code }) => code === "INVALID_SCORE")) {
      throw new RecognitionPageError(
        422,
        "INVALID_SCORE",
        "谱面包含当前无法转换的内容。",
        problems,
      );
    }
    throw new RecognitionPageError(
      422,
      "UNRECOGNIZABLE_PAGES",
      "请替换以下谱页后重新提交。",
      problems,
    );
  }

  let score: ReturnType<typeof buildScore>;
  try {
    score = buildScore(pages);
  } catch {
    // 编辑器预检失败后整批终止，避免把缺页或打不开的曲谱交给用户。
    throw new HttpError(422, "INVALID_SCORE", "识别结果无法合成可导入的曲谱。");
  }

  const artifact = await artifacts.publish(score, signal);
  signal.throwIfAborted();
  for (const { pageNumber } of images)
    report({ pageNumber, stage: "succeeded" });
  return { ...artifact, pageCount: images.length };
}
