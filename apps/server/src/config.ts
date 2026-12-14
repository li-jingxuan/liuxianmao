// @env node
import { isAbsolute, resolve } from 'node:path'
import { loadEnvFile } from 'node:process'
import { fileURLToPath } from 'node:url'
import { defaultRecognitionModelId } from './image-to-lxmscore/constants.ts'

// src/ 和 dist/ 都在服务包根目录下。以文件位置为基准，从工作区或容器启动时都能找到同一个数据目录。
const packageDirectory = fileURLToPath(new URL('../', import.meta.url))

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
 * 在打开数据库和监听端口前校验启动配置。调用方显式传入环境变量和参数，
 * 测试可以独立验证默认值和错误分支。视觉模型的密钥由启动入口检查。
 */
export function readConfig(
  env: Partial<
    Record<
      'PORT' | 'DATA_DIR' | 'MODEL' | 'RECOGNITION_FINGERPRINT_KEY',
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

  // 本地相对路径按包根解析，容器传入的绝对挂载路径仍指向原目录。
  return {
    port,
    host: isContainer ? '0.0.0.0' : '127.0.0.1',
    dataDirectory: resolve(packageDirectory, dataDirectory ?? '.data'),
    // Compose 和本地配置都可以省略模型名或留空，统一使用服务的默认模型。
    modelId: env.MODEL?.trim() || defaultRecognitionModelId,
    // 未配置时保留框架、账号与持链取件能力。不得随机生成替代密钥，否则重启会重置当天的指纹额度。
    recognitionFingerprintKey:
      env.RECOGNITION_FINGERPRINT_KEY?.trim() || undefined
  }
}
