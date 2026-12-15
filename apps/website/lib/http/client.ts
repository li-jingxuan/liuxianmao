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

/**
 * 账号和识谱共用的普通 JSON 读取入口。只拆最外层，业务对象内部即使含有同名字段也原样保留。
 * 识谱开始推送后按事件读取，成功下载的 .lxm 直接读取字节，这两类响应都不能在这里消费。
 * 解析失败时保留 HTTP 状态，便于调用方识别会话过期、上传超限等仍然有意义的结果。
 */
export async function readJson(response: Response): Promise<JsonResponse> {
  const empty = { response, data: null, msg: '' }
  // 退出成功按协议没有正文。保留 204 供账号模块确认退出，避免对空内容调用 json()。
  if (response.status === 204) return empty
  let body: unknown
  try {
    body = await response.json()
  } catch (error) {
    // 网关的 HTML 错误页或空正文会触发语法错误。主动取消和读流中断必须继续抛出，
    // 否则调用方可能误以为写操作已经收到明确答复，导致登录或识谱状态判断错误。
    if (error instanceof SyntaxError) return empty
    throw error
  }
  if (!isRecord(body)) return empty

  // 只要出现任一外层字段，就按新版协议完整校验，防止残缺响应回退为旧版成功数据。
  // 发码的 201 和普通 200 都对应 code 为 0。失败时数字 code 必须与 HTTP 状态一致。
  if ('code' in body || 'data' in body || 'msg' in body) {
    if (
      body.code !== (response.ok ? 0 : response.status) ||
      typeof body.msg !== 'string' ||
      !('data' in body)
    )
      return empty
    return { response, data: body.data, msg: body.msg }
  }

  // 官网和服务端可独立发布。官网先升级时，旧服务仍直接返回账号资料或额度对象。
  // 旧账号错误的提示在 error 字符串中，重发间隔在同级 resendAfter，保留原对象供表单读取。
  if (response.ok) return { response, data: body, msg: '' }
  const { error } = body
  if (typeof error === 'string') return { response, data: body, msg: error }
  // 旧识谱接口把整批原因和问题页放在 error 对象内。只映射新协议需要的字段，
  // 让新旧服务共用同一套页号校验和换图逻辑，避免把额外诊断信息直接显示给用户。
  if (isRecord(error) && typeof error.message === 'string') {
    return {
      response,
      data: { errorCode: error.code, pages: error.pages },
      msg: error.message
    }
  }
  return empty
}

/** 账号的查询和写入共用解包规则。网络失败直接交给调用方，避免自动重发已经生效的请求。 */
async function requestJson(
  path: string,
  options: RequestOptions
): Promise<JsonResponse> {
  return readJson(await request(path, options))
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
