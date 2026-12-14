/** 官网 API 只需要读取和提交。请求域名、凭据、重定向和缓存策略由公共请求入口统一指定。 */
export interface RequestOptions {
  method?: 'GET' | 'POST'
  body?: BodyInit
  headers?: HeadersInit
  signal?: AbortSignal
}

/** HTTP 状态和未校验的数据一起交给业务模块，避免把类型断言当作接口校验。 */
export interface JsonResponse {
  response: Response
  data: unknown
}

/** 只消费 fetch 提供的字节流，调用方须先检查空响应和媒体类型。 */
export type ResponseBody = NonNullable<Response['body']>

/** 同一个 SSE 事件可以包含多行 data，合并后仍是文本，由调用者决定如何解码。 */
export interface ServerEvent {
  type: string
  data: string
}
