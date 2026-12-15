# 六线猫 v2 设计基线

本目录以 `v2.0` 分支 `c09b713` 为起点，随专题实现更新。v2 是工作区版本，桌面安装包和 `.lxm` 格式各自编号。新需求或缺陷在[功能与缺陷专题](../features/README.md)登记，并引用将要改变的模块行为。上一版的设计与验收记录见 [v1 基线](../../v1/design-baseline/README.md)。

| 模块             | 使用入口                             | 基线                                       |
| ---------------- | ------------------------------------ | ------------------------------------------ |
| 编辑工作台       | 首页 `/`、`/editor`、桌面编辑区      | [会话、TAB、简谱与歌词](editor.md)         |
| 和弦与指法       | TAB 单拍、和弦侧栏、和弦库           | [选用指法与应用到谱面](chords.md)          |
| 文件、输出与试听 | 新建、导入、导出、打印、耳机按钮     | [曲谱文件与播放](score-files.md)           |
| 桌面谱库         | 桌面应用启动页、编辑区「返回谱库」   | [本地保存与谱库管理](desktop-library.md)   |
| 吉他进阶         | `/guitar-advanced`、综合考试与进度页 | [学习、考试与本地记录](guitar-advanced.md) |

## 公共包与宿主

- `@liuxianmao/lxm-editor` 可在 Node.js 等 JavaScript 环境中独立使用。`ILXMDocument` 描述小节、拍、音符及其关联。Core 负责格式校验、命令与历史，布局计算供绘制、点击命中与选区共用，播放计划从同一文档计算演奏顺序和声音事件。[公共 API](../../../packages/lxm-editor/docs/api-v1.md) · [领域模块](../../../packages/lxm-editor/src/core/README.md) · [布局模块](../../../packages/lxm-editor/src/layout/README.md)
- `@liuxianmao/lxm-editor-react` 供 React 19 宿主创建独立的 `EditorSession` 并挂载 `LxmEditor`。宿主可执行命令、撤销、重做、替换文档和订阅已提交快照。网站提供资源地址和路由，Electron 通过 `EditorHost` 与 preload 对接文件、打印和窗口关闭。[React 接入指南](../../../packages/lxm-editor-react/README.md) · [会话契约](../../../packages/lxm-editor-react/src/editor-session.ts) · [Web 装配](../../../apps/website/app/editor/editor-workspace.tsx) · [桌面桥接](../../../apps/desktop/src/electron/preload.cts) · [接入 Skill](../../../skills/README.md)

## 发布入口与复核范围

- 官网账号和识谱接口的普通 JSON 响应使用 `code`、`data`、`msg`，保留真实 HTTP 状态。SSE、文件下载和 204 空响应保持原协议。[BUG-109 接口示例与发布顺序](../features/BUG-109-统一服务端API响应/README.md)
- 首页与下载页共用「登录 / 注册」。手机号或邮箱首次验码通过后自动注册，登录后可修改展示用的用户名、选择设置密码或修改已有密码。改密后只保留当前会话。写谱和下载仍可匿名使用。[008 官网验收](../features/REQ-v2.0-008-登录注册、密码修改功能界面设计与实现/README.md#官网验收) · [006 认证接口](../features/REQ-v2.0-006-注册登录能力/README.md#服务端-api)
- 首页介绍写谱能力，`/download` 提供桌面版 1.0.1 的 Windows x64 和 macOS arm64 下载入口。[首页](../../../apps/website/app/page.tsx) · [下载页](../../../apps/website/app/download/page.tsx) · [桌面打包目标](../../../apps/desktop/electron-builder.yml)
- 网站生产环境分别通过 `LXM_WEBSITE_WEB_EDITOR` 和 `LXM_WEBSITE_GUITAR_ADVANCED` 开放对应入口，值为 `1` 时启用，关闭时直接访问对应深链返回 404。仓库中的阿里云 v2 Compose 已开启两项。`/technique-test` 仅在开发环境显式开启内部预览时可用。官网与服务端可独立发布。[发布开关](../../../apps/website/lib/site/release.ts) · [路由检查](../../../apps/website/proxy.ts) · [Compose 配置](../../../deploy/aliyun-v2/compose.yaml) · [部署说明](../../../deploy/aliyun-v2/README.md)
- 新设计与验收从 1440px 宽开始。Web 和桌面共享整页编辑器，CSS 最小内容宽度为 1400px，窄窗可横向滚动。模块页列出源码与回归用例供复核，已知差异见[网站示例](editor.md#网站示例)与[进阶验收](guitar-advanced.md#待复核的考试流程)。[项目约定](../../../AGENTS.md#需求与实现要求) · [整页样式](../../../packages/lxm-editor-react/src/editor-page.module.scss)
