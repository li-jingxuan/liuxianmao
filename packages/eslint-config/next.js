import nextCoreWebVitals from 'eslint-config-next/core-web-vitals'
import nextTypeScript from 'eslint-config-next/typescript'
import prettier from 'eslint-config-prettier/flat'
import { baseConfig } from './base.js'

// 在 Next.js 与 React 规则之后关闭排版冲突，保留框架相关的代码检查。
export default [
  ...baseConfig,
  ...nextCoreWebVitals,
  ...nextTypeScript,
  prettier
]
