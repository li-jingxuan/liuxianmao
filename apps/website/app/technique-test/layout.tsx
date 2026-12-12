import type { ReactNode } from 'react'
import '@liuxianmao/lxm-editor-react/styles.css'

// 技巧验收页直接挂载编辑器，因此在该路由单独声明工作区样式。
export default function TechniqueTestLayout({
  children
}: {
  children: ReactNode
}) {
  return children
}
