// @env node
import { argon2, randomBytes, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const derive = promisify(argon2)
const prefix = '$argon2id$v=19$m=19456,t=2,p=1$'
const encode = (value: Buffer) => value.toString('base64').replace(/=+$/, '')

// 使用 Node 24.7+ 的异步 Argon2id，避免在主线程执行计算。参数与盐随哈希一起保存。
export async function passwordHash(message: string, nonce = randomBytes(16)) {
  const hash = await derive('argon2id', {
    message,
    nonce,
    memory: 19456,
    passes: 2,
    parallelism: 1,
    tagLength: 32
  })
  return `${prefix}${encode(nonce)}$${encode(hash)}`
}

export async function matchesPassword(
  password: string,
  stored: string | null | undefined
) {
  // 账号不存在或未设密码也进行同样的派生，避免用明显的耗时差异暴露注册状态。
  const salt = stored?.startsWith(prefix)
    ? stored.slice(prefix.length).split('$')[0]
    : undefined
  const actual = await passwordHash(
    password,
    salt ? Buffer.from(salt, 'base64') : undefined
  )
  return (
    !!stored &&
    Buffer.byteLength(stored) === actual.length &&
    timingSafeEqual(Buffer.from(actual), Buffer.from(stored))
  )
}
