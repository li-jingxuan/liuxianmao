// @env node
import sms from '@alicloud/dypnsapi20170525'
import mail from '@alicloud/dm20151123'
import { $OpenApiUtil } from '@alicloud/openapi-core'

// 测试注入替身。生产环境没有配置的通道保持关闭，绝不回退到固定验证码。
export interface Channels {
  sms?: {
    send(phone: string, id: string): Promise<void>
    check(phone: string, id: string, code: string): Promise<boolean>
  }
  mail?: { key: string; send(email: string, code: string): Promise<void> }
}

export function aliyunChannels(env: NodeJS.ProcessEnv): Channels {
  const channels: Channels = {}
  const accessKeyId = env.AUTH_ACCESS_KEY_ID?.trim()
  const accessKeySecret = env.AUTH_ACCESS_KEY_SECRET?.trim()
  if (!accessKeyId || !accessKeySecret) return channels

  const config = (endpoint: string) =>
    new $OpenApiUtil.Config({
      accessKeyId,
      accessKeySecret,
      endpoint,
      connectTimeout: 3000,
      readTimeout: 5000
    })
  // 阿里云赠送签名也需要显式传入。只配置邮件的环境可能共用这对凭据，
  // 所以缺少签名时保持短信关闭，不能替所有环境默认启用计费的发送能力。
  const signName = env.AUTH_SMS_SIGN?.trim()
  const templateCode = env.AUTH_SMS_TEMPLATE?.trim() || '100001'
  if (signName) {
    const SmsClient = sms.default
    const client = new SmsClient(config('dypnsapi.aliyuncs.com'))
    // 存储使用 +86；接口单独传国家码。发、验两次沿用同一个请求 ID。
    const params = (phone: string, outId: string) => ({
      phoneNumber: phone.slice(3),
      countryCode: '86',
      outId
    })
    channels.sms = {
      async send(phone, id) {
        const { body } = await client.sendSmsVerifyCode(
          new sms.SendSmsVerifyCodeRequest({
            ...params(phone, id),
            signName,
            templateCode,
            templateParam: JSON.stringify({ code: '##code##', min: '5' }),
            codeLength: 6,
            codeType: 1,
            validTime: 300,
            interval: 60,
            duplicatePolicy: 1,
            returnVerifyCode: false
          })
        )
        if (!body?.success || body.code !== 'OK') throw new Error('短信未受理')
      },
      async check(phone, id, verifyCode) {
        const { body } = await client.checkSmsVerifyCode(
          new sms.CheckSmsVerifyCodeRequest({
            ...params(phone, id),
            verifyCode
          })
        )
        // UNKNOWN 是接口文档定义的核验失败。响应缺字段或上游异常时不扣本地尝试次数。
        if (body?.success && body.code === 'OK') {
          if (body.model?.verifyResult === 'PASS') return true
          if (body.model?.verifyResult === 'UNKNOWN') return false
        }
        throw new Error('核验未完成')
      }
    }
  }
  const accountName = env.AUTH_MAIL_FROM?.trim()
  const key = env.AUTH_MAIL_KEY?.trim()
  if (accountName && key && key.length >= 32) {
    const MailClient = mail.default
    const client = new MailClient(config('dm.aliyuncs.com'))
    channels.mail = {
      key,
      async send(toAddress, code) {
        const { body } = await client.singleSendMail(
          new mail.SingleSendMailRequest({
            accountName,
            addressType: 1,
            replyToAddress: false,
            toAddress,
            subject: '六线猫登录验证码',
            textBody: `你的六线猫登录验证码为 ${code}，5 分钟内有效。请勿告诉他人。如非本人操作，请忽略此邮件。`
          })
        )
        if (!body?.envId) throw new Error('邮件未受理')
      }
    }
  }
  return channels
}
