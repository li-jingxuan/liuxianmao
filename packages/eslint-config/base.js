import js from '@eslint/js'
import prettier from 'eslint-config-prettier/flat'
import prettierPlugin from 'eslint-plugin-prettier'
import { neostandard } from 'neostandard'
import tseslint from 'typescript-eslint'

const IGNORED_PATHS = ['dist/**', 'build/**', '.next/**', 'node_modules/**']

// 保留项目现有的 TypeScript 推荐规则和未使用变量约定，Standard 负责补充代码检查。
// 关闭 Standard 的排版规则，由根目录的 Prettier 配置统一处理格式。
export const baseConfig = [
  {
    ignores: IGNORED_PATHS
  },
  js.configs.recommended,
  ...neostandard({
    ts: true,
    noStyle: true,
    files: ['**/*.{mts,cts}'],
    filesTs: ['**/*.{mts,cts}']
  }),
  ...tseslint.configs.recommended,
  {
    // VS Code 启用格式诊断；命令行 lint 允许逐步迁移现有文件的格式。
    plugins: { prettier: prettierPlugin },
    rules: {
      // 允许把相关变量放在同一条声明中，也允许用 void 显式丢弃异步调用的返回值。
      'one-var': 'off',
      'no-void': 'off',
      // Promise 执行器沿用测试中常见的 done，以及只处理拒绝时使用的占位参数 _。
      'promise/param-names': [
        'error',
        {
          resolvePattern: '^(?:_?resolve|done|_)$',
          rejectPattern: '^_?reject(?:Promise)?$'
        }
      ],
      '@typescript-eslint/no-unused-vars': [
        'warn',
        {
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_'
        }
      ]
    }
  }
]

// eslint-config-prettier 默认关闭 max-len。基础包和 Next.js 的配置都在最后展开这组规则，
// 保证从仓库根目录或各工作区执行 lint 时，代码和注释的行宽上限一致。
export const formattingConfig = [
  prettier,
  {
    rules: {
      // 制表符宽度与根目录 Prettier 一致。ESLint 按整行豁免字符串和模板字面量，
      // 避免为换行修改识谱提示词、浏览器选择器或 SVG 路径中的实际文本。
      'max-len': [
        'warn',
        {
          code: 120,
          tabWidth: 2,
          ignoreStrings: true,
          ignoreTemplateLiterals: true
        }
      ]
    }
  }
]

export default [...baseConfig, ...formattingConfig]
