/** 音频用带状态条件的 DELETE 取消或删除；域名、凭据、重定向与缓存仍由公共入口指定。 */
export interface RequestOptions {
  method?: 'GET' | 'POST' | 'DELETE'
  body?: BodyInit
  headers?: HeadersInit
  signal?: AbortSignal
}

/** 公共层核对 code 后保留原始 HTTP 响应和公开提示，业务模块仍需校验 data 内的字段。 */
export interface JsonResponse {
  /** 已读取正文的原始响应。调用方仍可检查 HTTP 状态和响应头，不能再次读取正文。 */
  response: Response
  /** 已去掉一层响应包装，具体字段由账号或识谱模块校验。空响应和无效响应统一给 null。 */
  data: unknown
  /** 新版服务的 msg 或旧版服务的公开错误提示。没有可信提示时留空，由业务提供兜底文案。 */
  msg: string
}

/** 只消费 fetch 提供的字节流，调用方须先检查空响应和媒体类型。 */
export type ResponseBody = NonNullable<Response['body']>

/** 同一个 SSE 事件可以包含多行 data，合并后仍是文本，由调用者决定如何解码。 */
export interface ServerEvent {
  type: string
  data: string
}
