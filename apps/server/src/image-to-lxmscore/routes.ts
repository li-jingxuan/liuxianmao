// @env node
import { PassThrough } from "node:stream";
import type Router from "@koa/router";
import type { RouteDependencies } from "../router/types.ts";
import { HttpError } from "../middleware.ts";
import {
  downloadPath,
  maxActiveBatches,
  recognitionPath,
  recognitionTimeoutMs,
} from "./constants.ts";
import { recognizeImages } from "./recognize.ts";
import type { RecognitionErrorBody } from "./types.ts";
import { readImages } from "./upload.ts";

/** 只公开明确约定的业务错误。上游和系统异常的原始内容可能包含上传图片或密钥。 */
function errorBody(error: HttpError): RecognitionErrorBody {
  const body: RecognitionErrorBody["error"] = {
    code: error.code,
    message: error.message,
  };
  if ("pages" in error && Array.isArray(error.pages)) body.pages = error.pages;
  return { error: body };
}

export function registerRecognitionRoutes(
  router: Router,
  options: RouteDependencies,
): void {
  const recognition = options.recognition;
  let activeBatches = 0;

  router.post(recognitionPath, async (ctx) => {
    if (!options.isAccepting())
      throw new HttpError(503, "SERVER_STOPPING", "服务正在停止。");
    if (!recognition?.model) {
      throw new HttpError(503, "MODEL_UNAVAILABLE", "图片识谱尚未配置。");
    }
    if (activeBatches >= maxActiveBatches) {
      throw new HttpError(503, "SERVER_BUSY", "识谱服务正忙，请稍后重新提交。");
    }

    activeBatches += 1;
    const disconnected = new AbortController();
    const closeRequest = () => {
      if (!ctx.res.writableFinished) disconnected.abort();
    };
    ctx.res.once("close", closeRequest);
    const shutdown = recognition.shutdownSignal;
    const uploadSignal = shutdown
      ? AbortSignal.any([shutdown, disconnected.signal])
      : disconnected.signal;
    const finish = () => {
      ctx.res.off("close", closeRequest);
      activeBatches -= 1;
    };

    let streaming = false;
    let timeout: AbortSignal | undefined;
    /** SSE 开始后状态码仍是 200，另外记错误码才能按请求 ID 找到失败原因。 */
    const publicError = (error: unknown): HttpError => {
      let failure: HttpError;
      if (shutdown?.aborted)
        failure = new HttpError(503, "SERVER_STOPPING", "服务正在停止。");
      else if (timeout?.aborted)
        failure = new HttpError(
          504,
          "RECOGNITION_TIMEOUT",
          "识谱超时，请稍后重试。",
        );
      else if (error instanceof HttpError) failure = error;
      else failure = new HttpError(500, "INTERNAL_ERROR", "服务内部错误。");
      options.logRequestError?.(
        failure.status === 500 ? error : failure,
        ctx,
        timeout ? "recognition" : "upload",
      );
      return failure;
    };

    try {
      // 图片先校验，再确定是否开始 SSE。这样格式错误仍能用普通 HTTP 状态码告知调用方。
      const images = await readImages(ctx.req, uploadSignal);
      uploadSignal.throwIfAborted();
      timeout = AbortSignal.timeout(recognitionTimeoutMs);
      const signal = AbortSignal.any([uploadSignal, timeout]);
      const model = recognition.model;
      ctx.vary("Accept");
      if (
        ctx.accepts("application/json", "text/event-stream") !==
        "text/event-stream"
      ) {
        ctx.set("Cache-Control", "private, no-store");
        ctx.body = await recognizeImages(
          images,
          model,
          recognition.artifacts,
          signal,
          () => {},
        );
        return;
      }

      const stream = new PassThrough();
      ctx.set("Content-Type", "text/event-stream; charset=utf-8");
      ctx.set("Cache-Control", "no-store, no-transform");
      ctx.set("X-Accel-Buffering", "no");
      ctx.body = stream;
      streaming = true;

      const send = (event: string, data: object) => {
        if (!disconnected.signal.aborted && !stream.destroyed) {
          stream.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
        }
      };
      // 先给 Koa 一个可立即输出的流，识别在后台完成。这个请求最多五页，事件数量有明确上限。
      void (async () => {
        try {
          const result = await recognizeImages(
            images,
            model,
            recognition.artifacts,
            signal,
            (page) => send("page", page),
          );
          send("completed", result);
        } catch (error) {
          if (!disconnected.signal.aborted)
            send("failed", errorBody(publicError(error)));
        } finally {
          finish();
          stream.end();
        }
      })();
    } catch (error) {
      if (disconnected.signal.aborted || !ctx.writable) return;
      const failure = publicError(error);
      ctx.status = failure.status;
      ctx.body = errorBody(failure);
    } finally {
      if (!streaming) finish();
    }
  });

  router.get(`${downloadPath}/:file`, async (ctx) => {
    const name: string = ctx.params.file;
    if (!recognition || !name.endsWith(".lxm")) {
      throw new HttpError(404, "NOT_FOUND", "下载文件不存在。");
    }
    const file = await recognition.artifacts.open(name.slice(0, -4));
    ctx.attachment(file.fileName);
    ctx.set("Content-Type", "application/json; charset=utf-8");
    ctx.set("Cache-Control", "private, no-store");
    ctx.length = file.size;
    ctx.body = file.stream;
  });
}
