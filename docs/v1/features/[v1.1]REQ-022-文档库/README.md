# REQ-022 六线猫文档库

## v1.2 文档库复查

[BUG-110、BUG-111 飞书记录](https://pcnhehlhivqu.feishu.cn/wiki/UEivw1G7Liuaqnk20d1cqCoxnHb?sheet=0d8c47&range=A111%3AJ112) · [文档概览](http://localhost:3000/docs) · [使用手册正文](../../../../apps/website/data/docs/help)

- BUG-110 在 1440 × 900 下检查概览、三章手册和 14 篇 API 文档。页面标题 26px、二级标题 20px、正文和目录项 14px、侧栏标题和三级标题 16px。检查 [绘制与分页](http://localhost:3000/docs/api/scene) 时，长方法名可在参数列表前折行。字号和横向溢出由 [浏览器回归](../../../../apps/website/tests/docs-layout.browser.cjs) 检查。
- BUG-111 打开 [导出图片与打印](http://localhost:3000/docs/help/basics#export-pages) 和 [休止、空拍与撤销](http://localhost:3000/docs/help/practice#rest)，确认三处加粗文字都不显示星号。按 `/` 搜索「输入品位」，结果应显示「0 到 9 · 0 为空弦」。[Markdown 回归](../../../../apps/website/tests/docs-markdown.test.tsx) 覆盖正式正文和摘要分隔。
- 本地已验证手册配图、章节定位、搜索、试听、代码复制和无脚本访问。手册补充网页版与桌面版的保存方式、歌词录入和休止操作的影响范围。API 示例的七个 Core 脚本已执行，两个本地安装包已从下方指定版本的源码打包。线上未验证。

## API 文档实现

[JavaScript Core](http://localhost:3000/docs/api/core) · [React 编辑器](http://localhost:3000/docs/api/react) · [Skills](http://localhost:3000/docs/api/skills) · [旧评审链接](prototype/api/README.md)

三个接入页与 11 篇接口参考共用[官网正文](../../../../apps/website/data/docs/api)。示例使用 [GitHub 公开源码中的 1.0.1 版本](https://github.com/li-jingxuan/liuxianmao/tree/701eafb3c83ce5f7ab57589033bbdb54828f5985)。浏览器验收见 [docs-api.browser.cjs](../../../../apps/website/tests/docs-api.browser.cjs)。

开发与生产环境均提供《理想》原谱下载 `/docs/ideal.lxm` 和首小节试听 `/docs/ideal.lxm?preview=1`，与在线编辑器共用同一份示例谱。下载包含 42 小节，首小节试听约 2.67 秒。整谱展开反复后有 1376 个声音事件，时长 168 秒。

### API 搜索与引用

[站点地图](../../../../apps/website/public/sitemap.xml) 包含 3 篇接入指南和 11 篇接口参考。新增文章时同步更新[文档目录](../../../../apps/website/lib/docs/catalog.ts)与地图。每页独立的搜索标题与描述用于 HTML、Open Graph、Twitter 卡片和 JSON-LD。分享图使用公开品牌标志。站内搜索索引与谱例下载响应带 `X-Robots-Tag: noindex`。

[结构化数据](../../../../apps/website/lib/docs/seo.ts) 用 `WebPage` 关联 `TechArticle` 或 `APIReference`，附带面包屑、GitHub 引用及对应正文标题的章节链接。[浏览器验收](../../../../apps/website/tests/docs-seo.browser.cjs) 覆盖首份 HTML、查询参数、无脚本访问和模拟爬虫请求。上线后需复核正式站响应与收录情况。验收全部 21 个网址时请确认部署已开放 `/editor`。

## 使用手册重设计 · 三章评审稿

[打开《理想》图文手册](prototype/guide/index.html) · [编辑器基础](prototype/guide/index.html#basics) · [节奏型练习](prototype/guide/index.html#rhythm) · [小节编辑](prototype/guide/index.html#measures)

本轮只评审使用帮助。第一章通过工作台上的四个编号认识功能区，第二章对照谱面与面板读懂当前选区，第三章在同一份示例谱上练习快捷键、节奏型、小节编辑和调速。正文与图注在 [chapters.js](prototype/guide/chapters.js)，配图取自当前分支的编辑器。原型可直接打开，右上角的「打开编辑器」指向本地 `http://localhost:3000/editor`。

以下记录对应原版文档库，API 接入方式以本页顶部的实现说明为准。

## 原版需求记录

原型已确认。需求位于飞书「v1.0」工作表 A23，条目版本为 v1.1，本专题按条目版本命名。[飞书需求](https://pcnhehlhivqu.feishu.cn/wiki/UEivw1G7Liuaqnk20d1cqCoxnHb?sheet=D9eELE&range=A23%3AJ23)

## 需求与范围

- 编辑器用户从「使用帮助」查阅新建、导入、保存和导出曲谱的操作。
- 开发者从「API 文档」查阅 JavaScript Core 和 React 编辑器的接入方式、接口与示例。
- 文档以 Markdown 编写。网站提供品牌导航、阅读布局、目录、内容处理和发布路由。
- 界面以六线猫首页为基线，评审采用 1440px 及以上的桌面视口。

## 交互稿

[打开交互原型](prototype/index.html)。原型使用 `#` 保存文章和章节位置，可直接打开 HTML 文件。也可从仓库根目录运行以下命令，再打开浏览器中的本地评审地址。[本地评审地址](http://127.0.0.1:8765/)

```sh
python3 -m http.server 8765 --bind 127.0.0.1 --directory 'docs/v1/features/[v1.1]REQ-022-文档库/prototype'
```

| 场景       | 建议产品地址                                           | 评审重点                                                            |
| ---------- | ------------------------------------------------------ | ------------------------------------------------------------------- |
| 文档首页   | `/docs`                                                | 从主站导航进入文档库，按使用帮助或 API 文档找到对应入口。           |
| 使用帮助   | `/docs/help/getting-started`、`/docs/help/score-files` | 从第一次写谱读到保存、导入和导出，按编辑器里的菜单名称找到操作。    |
| API 文档   | `/docs/api/core`、`/docs/api/react`                    | 在 Core 与 React 两条路径间切换，查阅安装条件、接入示例和公共接口。 |
| 文档章节   | `/docs/api/core#load-document`                         | 从本页目录或直达链接定位章节，刷新后保留章节位置。                  |
| 文档找不到 | `/docs/api/missing`（示例）                            | 说明该文档无法找到，提供返回文档首页和重新查找的途径。              |

文档首页把两个阅读入口放在首屏。文章使用三栏布局，左侧按类别切换文章，中间为正文，右侧显示本页目录。标题、正文和代码都左对齐。顶部沿用首页品牌、导航形态和 76px 高度，使用首页的 Helvetica Neue／苹方字体栈。颜色沿用墨蓝 `#18263f`、辅助文字 `#556174`、品牌蓝 `#244edb`、边界线 `#d6deeb`、页面底 `#fbfcff` 和白色 `#fff`。[首页导航](../../../../apps/website/components/marketing/site-chrome.tsx) · [首页视觉基线](../../../../apps/website/components/marketing/site.module.scss)

键盘可跳过导航直达正文。当前文章、当前章节和键盘焦点分别给出可辨识的状态。章节定位留出顶栏空间。代码块复制成功给出反馈，过宽内容可在文章列内横向滚动。

原型提案包含全库搜索，供评审首版是否纳入。搜索覆盖使用帮助和 API 文档，可按正文主题或接口名找文档。无结果时允许清空关键词后继续浏览，关闭搜索后可回到阅读位置。

## 内容与复用边界

首批内容包括首次写谱、曲谱文件、JavaScript Core 和 React 编辑器四篇样例。操作说明以当前编辑器行为为准。API 从包文档取材，保持候选包安装条件和公开签名与实际发布状态一致。[编辑器交互](../../design-baseline/editor.md) · [曲谱文件与试听](../../design-baseline/score-files.md) · [Core API](../../../../packages/lxm-editor/docs/api-v1.md) · [React 接入](../../../../packages/lxm-editor-react/README.md)

网站维护 Markdown 文档的分类、顺序和发布路径，根据正文标题生成本页目录，并负责 `/docs` 路由、首页入口、品牌页头页尾和未知路径的 404 状态。首页的 Core 与 React 指南入口指向对应文章。[首页开发者接入入口](../../../../apps/website/app/page.tsx)

## 评审与验收

1. 从文档首页分别进入使用帮助和 API 文档，再通过左侧目录切换文章。当前位置和正文标题一致。
2. 在 Core 文章点「本页目录」定位目标章节。重新打开章节链接时，目标标题完整显示在顶栏下方。
3. 复制 API 示例并确认反馈，粘贴所得内容与代码正文一致。遇到长命令或宽表格可以滚动查看。
4. 搜索 `loadDocument`、`导入` 和无匹配词，分别核对 API 命中、帮助命中和空结果恢复。能用键盘打开、操作并关闭搜索。
5. 打开不存在的文档地址，能从提示返回文档首页。用 Tab 核对焦点可见，并在 1440px 视口确认顶栏、标题、两侧目录和正文列完整可用。

首版由 `gpt-6.2-astra` 在 Chrome 1440 × 900 独立验收，发现文末目录高亮和宽表格溢出两项问题。修正后复验通过。滚到 Core 文末能高亮末节，往回滚时高亮随章节恢复。将 API 表格临时扩展到 14 列后，仍可用键盘在表格内横向滚动，页面宽度保持 1440px。文章切换和章节链接刷新也通过了回归复验。

## 实现与验收记录

网站沿用原型的两个分类和四篇 Markdown 样文，包含全库搜索。主导航可进入 `/docs`，首页的 Core 和 React 指南指向站内对应文章。文档页复用站点公共页脚，因此会显示备案号。文章正文留待用户审阅，样文位于 [`apps/website/data/docs`](../../../../apps/website/data/docs)。

网站的 [DocsMarkdown](../../../../apps/website/components/docs/docs-markdown.tsx) 直接用 ReactMarkdown 渲染标准 HTML，通过 `remark-gfm` 支持表格和脚注。正文沿用站点全局样式。目录和搜索索引用 remark 从同一份 Markdown 源文提取，正文渲染时复用索引中的章节 ID。对外链接使用 `## 章节名 {#section-id}` 固定锚点，未指定 ID 时根据标题生成。文章和搜索索引在网站构建时生成，索引在首次打开搜索时加载。

首版在 1440 × 900 做了三轮浏览器验收。

1. 对照原型核对顶栏、概览、三栏阅读页和 404，修复文档页受到编辑器全局样式限制而无法滚动的问题。
2. 由 `gpt-6.2-astra` 独立对照概览、Core、帮助、搜索三态和 404，检查键盘焦点与滚动后的导航位置。
3. 使用生产构建验收四篇文章、章节直达和刷新、浏览器返回、首次按需搜索与索引复用、复制及手动复制回退、宽表格和 404 恢复。生产样式复核补齐了概览谱面图的右边距。
