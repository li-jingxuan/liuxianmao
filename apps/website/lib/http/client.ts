import type { JsonResponse, RequestOptions } from './types'

// 保留 localhost 开发页跨端口直连。127.0.0.1 页面使用 Next 同源代理，
// 避免混用不同站点导致 Cookie 丢失。生产构建不能指向访问者本机。
const localPage =
  process.env.NODE_ENV === 'development' &&
  typeof window !== 'undefined' &&
  window.location.protocol === 'http:' &&
  window.location.hostname === 'localhost'
const baseUrl =
  process.env.NEXT_PUBLIC_API_BASE_URL ??
  (localPage ? 'http://localhost:3100' : '')
const apiOrigin = normalizeBaseUrl(baseUrl)

/** 初始化时统一校验域名并去掉末尾斜杠，避免业务路径被重复拼接。 */
function normalizeBaseUrl(value: string): string {
  if (!value) return ''

  const url = new URL(value)
  if (
    !['https:', 'http:'].includes(url.protocol) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  )
    throw new TypeError('baseUrl 只允许协议、域名和可选端口')

  console.log(`API 基础地址: ${url.origin}`)
  return url.origin
}

/**
 * 账号、识谱上传和取件共用同一 API 地址。指定域名时允许浏览器携带该域的登录 Cookie。
 * 账号写入和识谱提交都可能已在服务端生效，连接中断时由用户决定是否重试。
 * 调用方负责信号的生命周期，避免将账号短请求的超时套用到识谱长连接。
 */
export async function request(
  path: string,
  options: RequestOptions = {}
): Promise<Response> {
  options.signal?.throwIfAborted()
  // 业务层只能传入 API 路径，取件响应中的地址也不能改变请求域名。
  if (!path.startsWith('/api/')) throw new TypeError('无效的 API 路径')
  return fetch(`${apiOrigin}${path}`, {
    ...options,
    mode: apiOrigin ? 'cors' : 'same-origin',
    credentials: apiOrigin ? 'include' : 'same-origin',
    cache: 'no-store',
    redirect: 'error'
  })
}

/** 网关可能返回 HTML 或空体。保留 HTTP 状态供业务判断，取消和网络异常继续向上传递。 */
export async function readJson(response: Response): Promise<unknown> {
  if (response.status === 204) return null
  try {
    return await response.json()
  } catch (error) {
    if (error instanceof SyntaxError) return null
    throw error
  }
}

async function requestJson(
  path: string,
  options: RequestOptions
): Promise<JsonResponse> {
  const response = await request(path, options)
  return { response, data: await readJson(response) }
}

export function getJson(
  path: string,
  signal?: AbortSignal
): Promise<JsonResponse> {
  return requestJson(path, { method: 'GET', signal })
}

/** 只在显式提交 JSON 时指定类型。上传图片时浏览器需要自行填写 multipart 边界。 */
export function postJson(
  path: string,
  body: object,
  signal?: AbortSignal
): Promise<JsonResponse> {
  return requestJson(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal
  })
}

/** JSON 和事件流的顶层对象都需要逐字段校验，数组和 null 不能充当记录。 */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
