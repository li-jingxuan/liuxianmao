import type { ReactNode } from "react";
import "@liuxianmao/lxm-editor-react/styles.css";

// 工作区样式和内置乐谱字体随编辑器路由加载，直接访问或从首页进入都能取得完整样式。
export default function EditorLayout({ children }: { children: ReactNode }) {
  return children;
}
