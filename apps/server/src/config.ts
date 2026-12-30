// @env node
import { randomBytes } from 'node:crypto'
import { existsSync } from 'node:fs'
import { readFile, writeFile } from 'node:fs/promises'
import { isAbsolute, resolve } from 'node:path'
import { loadEnvFile } from 'node:process'
import { setTimeout as delay } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

// src/ 和 dist/ 都在服务包根目录下。以文件位置为基准，从工作区或容器启动时都能找到同一个数据目录。
const packageDirectory = fileURLToPath(new URL('../', import.meta.url))
const defaultRecognitionModelId = 'gpt-6.3-astra'
const defaultApiBaseUrl = 'https://api2.yoshub.com/v1'

export type AudioRecognitionMode = 'off' | 'verified' | 'local-test'

/** 从服务包目录读取 .env，已注入的环境变量优先。没有 .env 时仍可启动本地框架。 */
export function loadLocalEnvironment(): void {
  try {
    loadEnvFile(resolve(packageDirectory, '.env'))
  } catch (error) {
    if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT'))
      throw error
  }
}

/**
 * 仅供 --dev 在未显式配置时调用。独立密钥随本地数据库保存，避免热重启或切换
 * 模型后同一浏览器的当日额度被重置。调用前数据库已创建数据目录。
 */
export async function loadDevFingerprintKey(
  dataDirectory: string
): Promise<string> {
  const path = resolve(dataDirectory, 'dev-recognition-fingerprint.key')
  if (!existsSync(path)) {
    // 首次启动可能有多个进程同时发现文件缺失。只允许一个进程独占创建，其他进程读同一份。
    try {
      await writeFile(path, randomBytes(32).toString('hex'), {
        flag: 'wx',
        mode: 0o600
      })
    } catch (error) {
      if (!(
        error instanceof Error &&
        'code' in error &&
        error.code === 'EEXIST'
      ))
        throw error
    }
  }
  // 并行启动可能在创建和写完之间读到空文件。只短暂等待读取，绝不覆盖损坏的文件。
  for (const wait of [0, 10, 50, 100]) {
    if (wait) await delay(wait)
    const key = await readFile(path, 'utf8')
    if (/^[a-f0-9]{64}$/.test(key)) return key
  }
  throw new Error('本地识谱指纹密钥无效。')
}

/**
 * 在打开数据库和监听端口前校验启动配置。调用方显式传入环境变量和参数，
 * 测试可以独立验证默认值和错误分支。视觉模型的密钥由启动入口检查。
 */
export function readConfig(
  env: Partial<
    Record<
      | 'PORT'
      | 'DATA_DIR'
      | 'MODEL'
      | 'API_BASE_URL'
      | 'AUDIO_RECOGNITION_ENABLED'
      | 'NODE_ENV'
      | 'RECOGNITION_FINGERPRINT_KEY',
      string
    >
  >,
  args: readonly string[]
) {
  // 仅显式的容器参数允许绑定所有网卡，本地开发模式也只监听回环地址。
  const isContainer = args.length === 1 && args[0] === '--container'
  const isDevelopment = args.length === 1 && args[0] === '--dev'
  if (args.length > 0 && !isContainer && !isDevelopment) {
    throw new Error('启动只接受 --container 或 --dev 参数。')
  }

  // 只对缺省值使用默认端口。校验原始字符串，排除空值、小数和科学记数等写法。
  const portValue = env.PORT ?? '3100'
  const port = Number(portValue)
  if (!/^\d+$/.test(portValue) || port < 1 || port > 65_535) {
    throw new Error('PORT 必须是 1 至 65535 的整数。')
  }

  // 先保留调用方提供的原始路径。容器必须显式传入绝对路径，以免将数据库建在镜像工作目录。
  const dataDirectory = env.DATA_DIR
  if (dataDirectory !== undefined && dataDirectory.trim() === '') {
    throw new Error('DATA_DIR 不能为空。')
  }
  if (isContainer && (!dataDirectory || !isAbsolute(dataDirectory))) {
    throw new Error('容器启动须显式指定绝对 DATA_DIR 路径。')
  }

  // 只接受显式 true；缺省、空值或拼写错误都不授权发送音频，也不阻断图片服务。
  // 常规启动也会读本机 .env 并监听回环，因此必须同时核对 --dev 和实际监听地址。
  const host = isContainer ? '0.0.0.0' : '127.0.0.1'
  let audioRecognition: AudioRecognitionMode = 'off'
  if (env.AUDIO_RECOGNITION_ENABLED?.trim() === 'true') {
    audioRecognition =
      isDevelopment &&
      host === '127.0.0.1' &&
      env.NODE_ENV?.trim().toLowerCase() !== 'production'
        ? 'local-test'
        : 'verified'
  }

  // 本地相对路径按包根解析，容器传入的绝对挂载路径仍指向原目录。
  return {
    port,
    host,
    audioRecognition,
    dataDirectory: resolve(packageDirectory, dataDirectory ?? '.data'),
    // Compose 和本地配置都可以省略模型名或留空，统一使用服务的默认模型。
    modelId: env.MODEL?.trim() || defaultRecognitionModelId,
    // 兼容尚未配置地址的本地和容器环境。保留网关路径前缀，由模型客户端追加 /responses。
    apiBaseUrl:
      env.API_BASE_URL?.trim().replace(/\/+$/, '') || defaultApiBaseUrl,
    // 显式配置始终优先。仅 --dev 可在数据库就绪后从本地数据目录补齐缺省值。
    recognitionFingerprintKey:
      env.RECOGNITION_FINGERPRINT_KEY?.trim() || undefined
  }
}
