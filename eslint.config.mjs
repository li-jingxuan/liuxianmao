import baseConfig from './packages/eslint-config/base.js'

// 为仓库根目录和没有独立配置的目录提供基础规则。
// 从根目录运行时，递归跳过各包的构建产物。
export default [
  { ignores: ['**/{dist,build,.next,out,.turbo}/**'] },
  ...baseConfig
]
