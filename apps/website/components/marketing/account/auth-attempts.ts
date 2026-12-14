import { maxCodeFailures } from './constants'
import type { AttemptEvent, Attempts, Challenge } from './types'

// 截止时刻按毫秒保存，界面向上取整到秒。即使标签页休眠错过了多次计时，
// 唤醒或重开弹窗时仍可从同一时刻算出剩余时间，不会重新计满整个冷却期。
export function remaining(deadline: number | undefined, now: number): number {
  return Math.max(0, Math.ceil(((deadline ?? 0) - now) / 1000))
}

export function isLastFailure(challenge: Challenge): boolean {
  return challenge.failures + 1 >= maxCodeFailures
}

/** 登录的两种方式共用规范化联系方式，资料操作以模式为键。发码与提交
 * 分别限频，因此更新一个期限时必须保留另一个，也不能影响其他联系方式。 */
export function updateAttempts(
  attempts: Attempts,
  key: string,
  event: AttemptEvent,
  now: number
): Attempts {
  const next = { ...attempts[key] }
  switch (event.type) {
    case 'sent': {
      const { requestId, expiresAt, resendAfter } = event.receipt
      next.challenge = { requestId, expiresAt, failures: 0 }
      next.sendAfter = now + resendAfter * 1000
      break
    }
    case 'sendFailed':
      // 429、503 在新请求创建前返回，原码仍可核验。502 是投递失败，
      // 服务端已替换旧请求，即使未返回新冷却时间也必须丢弃原编号。
      if (event.resendAfter) next.sendAfter = now + event.resendAfter * 1000
      if (event.status === 502) delete next.challenge
      break
    case 'invalidCode': {
      const { challenge } = next
      if (!challenge) return attempts
      if (isLastFailure(challenge)) delete next.challenge
      else next.challenge = { ...challenge, failures: challenge.failures + 1 }
      break
    }
    case 'throttled':
      next.retryAfter = now + event.resendAfter * 1000
      break
  }
  return { ...attempts, [key]: next }
}
