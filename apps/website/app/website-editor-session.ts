"use client";

import { createEditorSession } from "@liuxianmao/lxm-editor-react";
import ideal from "../../../packages/lxm-editor/example/ideal-score.lxm.json";

/** 各环境使用同一份《理想》，与文档下载和试听共用原谱。 */
export const websiteEditorSession = createEditorSession(ideal);

/** 确认放弃网站编辑内容后恢复本站示例。通用组件的空会话与默认谱由接入方决定。 */
export function resetWebsiteEditorSession() {
  websiteEditorSession.replaceDocument(ideal);
}
