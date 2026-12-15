import nextCoreWebVitals from 'eslint-config-next/core-web-vitals'
import nextTypeScript from 'eslint-config-next/typescript'
import { baseConfig, formattingConfig } from './base.js'

// 先加载框架规则，再统一处理 Prettier 冲突并恢复工作区的 120 字符行宽检查。
export default [
  ...baseConfig,
  ...nextCoreWebVitals,
  ...nextTypeScript,
  ...formattingConfig
]
