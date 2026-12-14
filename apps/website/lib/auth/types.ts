/** 导航展示的是接口返回的脱敏资料。登录请求必须使用用户输入的原始联系方式。 */
export type Profile = {
  id: string
  username: string | null
  phone: string | null
  email: string | null
  hasPassword: boolean
}

export type Contact = { kind: 'phone' | 'email'; target: string }
/** 验证码登录由请求编号关联联系方式，密码登录才直接提交手机号或邮箱。 */
export type Login =
  | { method: 'code'; requestId: string; code: string }
  | ({ method: 'password'; password: string } & Contact)

export interface CodeReceipt {
  requestId: string
  /** 服务端过期时刻为毫秒时间戳，重发间隔为秒。 */
  expiresAt: number
  resendAfter: number
}
