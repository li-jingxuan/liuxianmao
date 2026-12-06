# REQ-023 六线猫 npm 双包首发

REQ-023 公开发布 React 编辑器组件和 JavaScript Core。飞书「v1.0」工作表第 24 行原登记为 `v1.1`，已确认两个 npm 包的首个公开版本均为 **`1.0.1`**。交付包括 npm 制品、接入文档和官网开发者入口。 [飞书 REQ-023](https://pcnhehlhivqu.feishu.cn/wiki/UEivw1G7Liuaqnk20d1cqCoxnHb?sheet=D9eELE&range=A24:J24)

## 发布内容

| 包 | 拟发布版本 | 接入契约 |
| --- | --- | --- |
| `@liuxianmao/lxm-editor` | `1.0.1` | 独立 JS Core，发布 ESM、TypeScript 声明、公共 API 手册及 Node 和浏览器示例。支持曲谱校验、编辑命令、布局、绘制图元和播放计划。外部应用可单独安装。 |
| `@liuxianmao/lxm-editor-react` | `1.0.1` | 嵌入编辑器，发布组件、会话 API、类型、`styles.css`、`page.css` 和运行资源。安装时精确带入 `@liuxianmao/lxm-editor@1.0.1`，宿主提供 React 19 和 React DOM 19。 |

沿用现有 ESM 入口。发布前清点文档承诺的根入口导出，确认 `decodeScoreFile`、`createBlankScore` 等现有导出和类型都能从安装包使用。`.lxm` 继续按现有 Schema 8 读写，Schema 4–7 继续走显式迁移。 [Core 配置](../../../../packages/lxm-editor/package.json) · [React 配置](../../../../packages/lxm-editor-react/package.json) · [Core 交付基线](../REQ-090-JS内核与公共API/README.md) · [React 交付基线](../REQ-091-React编辑器组件/README.md)

## 构建前准备

1. **为两包自有代码采用 MIT。** 两个包的 `package.json` 填写 `license: "MIT"` 及源码仓库信息，归档随附 MIT 许可全文和版权声明。各素材按下节列出的许可和范围处理。
2. **用当前默认 npm 账号发布。** 已确认发布账号为 `li-jingxuan`。发布目标为 `https://registry.npmjs.org`，访问级别为 `public`。账号及其发布令牌需要有 `@liuxianmao` 命名空间的写权限。 [组织 scope 发包说明](https://docs.npmjs.com/creating-and-publishing-an-organization-scoped-package/)
3. **同步版本与文档。** 两个 manifest 升到 `1.0.1`，React 改为 `workspace:1.0.1`，同步工作区锁文件和仓库外示例依赖。随包 README、Core API 手册和接入 Skill 切换到实际包名、版本和安装步骤。确认文档里的相对链接在 npm 包内能打开，仓库外内容可从对应版本的 GitHub 链接找到。拟用 Git 标签 `v1.0.1` 固定发布提交，发布前核对同名标签及公开仓库的可访问性。 [Core API 手册](../../../../packages/lxm-editor/docs/api-v1.md) · [React 外部示例](../../../../skills/lxm-editor/examples/react/README.md)

## 随包素材

React 随包提供字体、试听音色、和弦库和工具栏图标，支持外部项目直接安装、写谱和试听。

| 素材 | 首发处理 |
| --- | --- |
| Bravura 乐谱字体 | 保留随包的原版 `Bravura.otf`，附 `Bravura-OFL.txt`，沿用 SIL OFL 1.1。 |
| Meta Steel Guitar 试听音色 | 保留当前 54 个采样锚点及各自的 OGG 和 AAC 版本，沿用 CC0 1.0，随附 `LICENSE` 和 `SOURCE.md`。 |
| 和弦指法与演示曲谱 | 和弦库由仓库模板生成，已运行脚本验证当前数据和清单可复现。示例使用空白 TAB 或合成练习谱。 |
| 18 个音乐工具栏图标 | React 默认图标采用新绘制的 SVG，沿用原有按钮及语义 ID，成品 CSS 内联新图标。网站继续通过资源配置加载其已有图标。 |
| 六线猫 Logo | 公共组件默认显示中性音乐图标，六线猫网站和桌面端通过 `resources.brandIconUrl` 设置品牌图。 |

React 包内的资源声明列出素材来源、许可及许可文本路径。归档检查覆盖单独文件以及内联到 CSS 和 JavaScript 的资源。 [资源声明](../../../../packages/lxm-editor-react/THIRD_PARTY_NOTICES.md) · [图标内联样式](../../../../packages/lxm-editor-react/src/EditorShell/shared/editor-tool-panel.module.scss) · [和弦库生成脚本](../../../../packages/lxm-editor/scripts/generate-chord-catalog.mjs)

## 资源怎么进入 npm 包

发包从完整的 monorepo 检出开始。`pnpm pack` 执行包的 `prepack`，React 包通过 Vite 生成 JS、CSS 和资源，随后用 TypeScript 生成声明。npm 收到的是以 `dist/` 为主体的 tarball。和弦与音色可以继续共用仓库中的源文件，外部应用从包的构建产物加载默认资源。 [React 包配置](../../../../packages/lxm-editor-react/package.json) · [Vite 构建](../../../../packages/lxm-editor-react/vite.config.ts)

| 资源 | 构建时从哪读取 | 安装后在哪里 |
| --- | --- | --- |
| Bravura 字体 | React 包的 `src/resources/Bravura.otf` | Vite 库构建内联到 `dist/styles.css`，OFL 文本在包根目录。 |
| 工具栏图标 | React 包的 `src/resources/music-controls/`。 | SVG 内联到 `dist/styles.css`。 |
| 顶栏标记 | React 包的 `src/resources/BrandIcon.tsx`。 | 默认中性 SVG 随组件渲染，宿主可以传入品牌图 URL。 |
| 和弦库 | 网站的 `public/assets/chords/` | 默认内置数据是一个按需加载的 JS chunk。`dist/assets/chords/` 同时带 JSON 清单和版本数据，供选择自托管的宿主部署。 |
| 试听音色 | 网站的 `public/assets/audio/meta-steel-guitar-v1/` | 构建选取 54 个采样锚点，每个包含 OGG 和 AAC 两个版本，以 Base64 编进按需加载的 JS chunks。包内 `dist/assets/meta-steel-guitar/` 存放许可和来源说明。 |

以下是 React `1.0.1` 候选包的目录。`package/` 是 tarball 的根，安装后对应 `node_modules/@liuxianmao/lxm-editor-react/`。带哈希的模块文件名随构建变化。

```text
package/
├── package.json
├── README.md
├── LICENSE                   # 自有代码的 MIT 许可
├── THIRD_PARTY_NOTICES.md     # 资源声明
├── Bravura-OFL.txt
├── page.css                   # 可选的整页宿主样式
└── dist/
    ├── index.js               # React ESM 入口
    ├── index.d.ts             # 类型入口
    ├── styles.css             # 编辑器样式、字体与工具栏图标
    ├── styles.css.d.ts
    ├── _lxm-editor-resource_chord-catalog-<hash>.js
    ├── _lxm-editor-resource_INSGuitarSteel_…-<hash>.js
    ├── ...                    # 其余音频模块和类型声明
    └── assets/
        ├── chords/
        │   ├── manifest.json
        │   └── catalog-2026.11.11.2.json
        └── meta-steel-guitar/
            ├── LICENSE
            └── SOURCE.md
```

宿主安装组件包后，从 `@liuxianmao/lxm-editor-react` 导入组件并引入 `@liuxianmao/lxm-editor-react/styles.css`。Vite 或 Next.js 等宿主打包器会随应用处理默认资源。Core 由包管理器作为独立依赖安装，其 tarball 内有 `dist/public.js`、`dist/public.d.ts`、其余运行模块、API 手册和合成示例。 [React 接入指南](../../../../packages/lxm-editor-react/README.md) · [Core 包配置](../../../../packages/lxm-editor/package.json)

已解包核验 `1.0.1` 候选包。两包均包含 MIT 许可，React 精确依赖 Core `1.0.1`，随包带 18 个 SVG、Bravura、和弦库和 108 个音频模块（54 个 OGG 和 54 个 AAC）。两包的导出路径、随包文档相对链接和 React 资源许可文件均可解析。

## 候选包与验收

在干净检出使用 Node.js 22 和仓库固定的 pnpm 9.15.9 安装冻结锁文件。先打包 Core，再打包 React。两包的 `prepack` 会依次构建各自产物。

```sh
pnpm install --frozen-lockfile &&
pnpm --dir packages/lxm-editor pack --pack-destination "$LXM_RELEASE_DIR" &&
pnpm --dir packages/lxm-editor-react pack --pack-destination "$LXM_RELEASE_DIR"
```

`LXM_RELEASE_DIR` 使用已创建的仓库外归档目录的绝对路径。用 `pnpm pack` 将 React 的工作区依赖转换为标准 npm 版本。解包确认 React 的依赖值为 `1.0.1`，生产入口、声明和 CSS 的引用都可解析，归档内无内部曲谱、配置或本地路径。记录两个 tarball 的清单、体积和 SHA-256。 [pnpm 工作区发布规则](https://pnpm.io/workspaces#publishing-workspace-packages)

将两份 `1.0.1` tarball 放进可解析公共依赖的临时 registry。从仓库外的空项目分别验收，覆盖这次改动涉及的 Core 测试、两包类型与构建检查、官网接入文案回归，以及下列真实安装场景。

| 场景 | 通过标准 |
| --- | --- |
| Core 单装 | Node ESM 运行随包示例，覆盖读谱、编辑、撤销、序列化后重开、坏谱校验和旧谱迁移。浏览器运行原生示例，确认谱面点选、编辑与重绘。依赖树独立于 React 和 Next.js。 |
| React 单装 | 项目仅直接依赖组件包及 React peers，安装树自动解析到同版本 Core。外部 Vite 生产构建可挂载编辑器，完成编辑、试听、保存和重开。检查自定义工具栏，以及双实例的文档、快捷键和事件隔离。 |
| 入口与类型 | 同时直接安装两个包时，只解析一份匹配版本的 Core。以 `skipLibCheck: false` 验证 Bundler 与 NodeNext 的根入口声明解析，重点检查 React 声明里的无扩展名相对引用。验证两个 CSS 入口可用于打包。 |
| Next.js 与默认资源 | 外部 Next App Router 按接入指南使用 Client Component。生产构建、直接刷新和水合通过。根路径及带子路径的宿主可加载默认字体、图标、和弦库和试听资源。省略 `resources` 配置并检查 AAC 回退。 |

## 正式发布顺序

1. **放行候选包。** 在临时 registry 完成验收后，核对发布提交、两份 tarball 的哈希与 npm 权限。建议用已验收的正式 tarball 直接首发。若需要邀请外部开发者提前试装，另行构建同版本号的双包预发行版 `1.0.1-rc.1` 并发布到 `next`，React 精确依赖同一个 RC。仅给正式版改挂 `next` 仍会让版本公开，首发缺少 `latest` 时，无版本安装也可能解析到它。
2. **先发布 Core。** 对已验收的 Core tarball 使用 `npm publish <core.tgz> --access public --tag latest --registry=https://registry.npmjs.org`。从无项目访问令牌的干净环境按 `@liuxianmao/lxm-editor@1.0.1` 安装，核对 registry 的 `dist.integrity` 与本地制品，跑 Node 示例。
3. **再发布 React。** Core 确认可安装后，对已验收的 React tarball 使用同样的发布参数。重新建项目，只装 React 包和宿主 peers，确认自动拉取 Core `1.0.1`，运行最小接入示例。最后用无版本号的安装命令分别确认两个 `latest` 均解析到 `1.0.1`。
4. **更新接入入口。** 两包通过公共 npm 复验后，更新官网 `/#developers` 的发布文案和版本化指南链接，同步 GitHub 发版记录里的 npm 链接和 API 文档。归档源码提交、Git 标签、包清单、哈希、registry 完整性值、环境和验收结果，作为 REQ-023 的验收证据。 [官网开发者入口源码](../../../../apps/website/app/page.tsx) · [现有发版规则](../REQ-089-GitHub开源与README/README.md#github-与-npm-发版)

## 发布中断与修复

- **Core 上传失败。** 暂停 React，先查询公共 registry 上的目标版本和 `dist.integrity`。若请求超时但制品已完整上传，验明后继续。若版本尚未写入，修复权限或网络后重试同一份 tarball。
- **Core 已公开，React 发布失败。** Core 安装正常时继续提供独立接入。修复账号或网络问题后重试同一份 React tarball。若要修改制品，重建并验收受影响的组合，已占用的版本号用修订版承接。
- **公开版本本身有缺陷。** 暂缓更新官网。首发没有已验证的历史 `latest` 可回退，给有问题的版本加 npm deprecation 提示，发布并复验修订版本，例如 `1.0.2`。若 Core 出问题，连同依赖它的 React 一起发布匹配修订版，按 Core → React 的顺序恢复。 [npm 弃用版本说明](https://docs.npmjs.com/deprecating-and-undeprecating-packages-or-package-versions/)

## 当前进度

- 两个 `1.0.1` 候选包已构建并核对内容。Core 1420 项测试、两包与网站和桌面宿主的类型检查通过。React lint 仍报告一项已有的菜单无障碍警告。
- 临时 registry 的 Core 单装通过 Node 与原生浏览器示例。React 单装解析出一份 Core `1.0.1`，严格 TypeScript 的 NodeNext 与 Bundler 配置通过。外部 Vite 宿主验证了建谱、保存、重开、自定义工具栏和双会话隔离，根路径和 `/embed/` 路径均能加载和弦库及试听音源，强制 OGG 解码失败后可回退到 AAC。
- 外部 Next.js 16.2.9 App Router 宿主通过 `/embed` 生产构建、客户端建谱、直接刷新、水合和 Bravura 加载。两个 CSS 入口与 JavaScript 从 `/embed/_next/static/` 加载成功。
- 两个候选包通过 `npm publish --dry-run`。使用 `li-jingxuan` 的发布令牌上传 Core 时，registry 对 `@liuxianmao/lxm-editor` 返回 `404 Scope not found`。两个版本的公共查询均为 HTTP 404。待创建 `liuxianmao` npm 组织或取得现有组织的发布权限后，继续先发 Core 再发 React。 [创建 npm 组织](https://docs.npmjs.com/creating-an-organization/)

| `1.0.1` 候选包 | 字节数 | SHA-256 |
| --- | ---: | --- |
| Core | 364322 | `659591318fa79a228f2a055868edae8fd916d3355c90e12784330582fe44095b` |
| React | 9433952 | `22d40e82f76ac08e68d28501587f3535a14afcdf8af15d29f3fbc0d6ea084a8e` |
