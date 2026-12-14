import { describe, expect, it } from 'vitest'
import {
  remaining,
  updateAttempts
} from '../components/marketing/account/auth-attempts'

const target = 'cat@example.com'
const receipt = { requestId: 'first', expiresAt: 301_000, resendAfter: 60 }
const sent = updateAttempts({}, target, { type: 'sent', receipt }, 1000)

describe('验证码与提交限频', () => {
  it('只按截止时间计算剩余秒数，关窗重开或后台休眠不延长冷却', () => {
    const { sendAfter, challenge } = sent[target]
    expect(sendAfter).toBe(61_000)
    expect(challenge?.expiresAt).toBe(receipt.expiresAt)
    expect(remaining(sendAfter, 1000)).toBe(60)
    expect(remaining(sendAfter, 60_999)).toBe(1)
    expect(remaining(sendAfter, 61_000)).toBe(0)
    expect(remaining(sendAfter, 100_000)).toBe(0)
    expect(remaining(undefined, 1000)).toBe(0)
  })

  it('重发只替换当前联系方式的请求，清零错误次数并保留独立的提交冷却', () => {
    const failed = updateAttempts(sent, target, { type: 'invalidCode' }, 2000)
    const limited = updateAttempts(
      failed,
      target,
      { type: 'throttled', resendAfter: 90 },
      3000
    )
    const other = updateAttempts(
      limited,
      'name',
      { type: 'throttled', resendAfter: 10 },
      4000
    )
    const result = updateAttempts(
      other,
      target,
      {
        type: 'sent',
        receipt: { ...receipt, requestId: 'second', expiresAt: 361_000 }
      },
      61_000
    )
    expect(other[target].challenge?.failures).toBe(1)
    expect(result[target]).toEqual({
      challenge: { requestId: 'second', expiresAt: 361_000, failures: 0 },
      sendAfter: 121_000,
      retryAfter: 93_000
    })
    expect(result.name).toEqual({ retryAfter: 14_000 })
  })

  it.each([429, 503])(
    '发码返回 %i 时保留原码，同时接受服务端的新重发期限',
    (status) => {
      const result = updateAttempts(
        sent,
        target,
        { type: 'sendFailed', status, resendAfter: 20 },
        61_000
      )
      expect(result[target].challenge).toEqual(sent[target].challenge)
      expect(result[target].sendAfter).toBe(81_000)
    }
  )

  it.each([
    [0, 61_000],
    [30, 91_000]
  ])('投递失败时清除原码，重发间隔为 %i 秒', (resendAfter, expected) => {
    const result = updateAttempts(
      sent,
      target,
      { type: 'sendFailed', status: 502, resendAfter },
      61_000
    )
    expect(result[target].challenge).toBeUndefined()
    expect(result[target].sendAfter).toBe(expected)
  })

  it('同一请求第五次输错才失效，其他联系方式和重发期限不变', () => {
    const phone = '+8613800000000'
    let state = updateAttempts(sent, phone, { type: 'sent', receipt }, 2000)
    for (let index = 1; index <= 4; index++) {
      state = updateAttempts(state, target, { type: 'invalidCode' }, 3000)
      expect(state[target].challenge?.failures).toBe(index)
    }
    const result = updateAttempts(state, target, { type: 'invalidCode' }, 4000)
    expect(result[target].challenge).toBeUndefined()
    expect(result[target].sendAfter).toBe(61_000)
    expect(result[phone].challenge?.failures).toBe(0)
    expect(sent[target].challenge?.failures).toBe(0)
  })
})
