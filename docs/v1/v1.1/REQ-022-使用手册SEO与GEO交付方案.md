# REQ-022 六线猫使用手册 SEO 与 GEO 交付方案

**已在本地实施，线上未验证。** 让读者从搜索结果进入对应章，从联网回答定位到能跟做的小节。沿用 [REQ-022 文档库](../features/%5Bv1.1%5DREQ-022-文档库/README.md) 的 `/docs`「使用帮助」「API 文档」双入口和现有阅读布局。本文记录概览与手册三章，后续扩展的 14 篇 API 文档见 [API 搜索与引用](../features/%5Bv1.1%5DREQ-022-文档库/README.md#api-搜索与引用)。

[REQ-001 索引与结构化数据](REQ-001-SEO交付方案.md) · [REQ-011 内容与事实核对](REQ-011-GEO交付方案.md) · [REQ-021 联网问答复测](REQ-021-GEO技术方案.md)

## 实施前的本地基线

- 三章均返回 HTTP 200，初始 HTML 有正文、章节标题、互链和 canonical。搜索标题套用章名，描述复用目录短摘要。38 张不同配图有替代文本和图注，首章全景的四段说明只有首段进入初始正文。旧文件页和 13 个旧锚点已有兼容逻辑。
- [站点地图](../../../apps/website/public/sitemap.xml) 仅列 `/`、`/download`、`/editor`，缺 `/docs` 和三章。[帮助路由](../../../apps/website/app/docs/%5B...slug%5D/page.tsx) 尚未输出 JSON-LD 和 Open Graph。生产响应、素材授权范围、实际抓取、收录和引用均待核验。

## 文档概览与三章搜索文案

保留现有 H1 和目录短摘要。每页的 `meta description`、`og:description` 和 JSON-LD `description` 使用同一段文字。下表列出完整标题和描述，链接指向对应源文件。

| 页面与路径                                                                                         | 搜索标题                                                   | 搜索描述                                                                                                                                                          |
| -------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [文档库](../../../apps/website/lib/docs/seo.ts) `/docs`                                            | 文档库 \| 六线猫                                           | 六线猫官方文档提供在线吉他谱编辑器教程和 API 接入指南。学习制作六线谱（TAB）、添加和弦与歌词、试听和导出曲谱，或了解如何将编辑器嵌入自己的应用。                  |
| [初识六线猫](../../../apps/website/data/docs/help/getting-started.md) `/docs/help/getting-started` | 吉他六线谱入门：选中第一个音并试听｜六线猫使用手册         | 在六线猫在线吉他谱编辑器中打开《理想》，对照工作台全景认识工具栏和编辑面板。在六线谱（TAB）上找到第 2 弦第 3 品，选中第一个音并试听前奏。                         |
| [编辑器基础](../../../apps/website/data/docs/help/basics.md) `/docs/help/basics`                   | 六线谱读谱与编辑：保存原谱、导出图片和打印｜六线猫使用手册 | 用六线猫编辑吉他六线谱（TAB）、简谱、和弦与歌词，从指定小节开始试听。学习保存和导入 .lxm 原谱、导出 A4 PNG 图片。系统支持时，还可通过打印窗口另存为 PDF。         |
| [编辑技巧与设置](../../../apps/website/data/docs/help/practice.md) `/docs/help/practice`           | 吉他谱编辑练习：拆分节拍、复制小节与调速｜六线猫使用手册   | 在六线猫吉他谱编辑器中，用快捷键输入休止符，用「两个八分」节奏型拆拍后补音，练习复制和增删小节。了解如何临时放慢试听速度，或修改曲谱速度（BPM）并导出 .lxm 保存。 |

下列五问兼作复测题。将答案融入对应小节首段，保留原有步骤、配图与操作结果，删去重复句。无需另建问答页或复制一套 FAQ。

| 固定问法与落点                                                                   | 可直接落稿的答案                                                                                                                                                                 |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 六线猫示例谱的第一个音在哪里，怎么试听？ `/docs/help/getting-started#first-note` | 在六线猫示例谱《理想》第一行找到最左边的 G 和弦图，点下方从上数第二条弦线上的 3。右栏显示「第 2 弦 · 第 3 品」就选对了。点「试听 → 播放」，默认从曲首开始。                      |
| 六线猫怎么保存吉他谱，下次接着改？ `/docs/help/basics#save-score`                | 在六线猫在线编辑器选「导出 → 六线猫专用谱(.lxm)」，确认导出并保留下载的原谱。下次选「文件 → 导入曲谱」，选择这份 .lxm 文件，核对预览后点「打开曲谱」。                           |
| 六线猫怎么把多页吉他谱发给学生？能存成 PDF 吗？ `/docs/help/basics#export-pages` | 在六线猫选「导出 → 图片(.png)」，按 A4 谱页生成图片。多页下载为 ZIP，超过 100 页需逐页生成。要存 PDF，选「导出 → 打印 → 打开打印窗口」，在系统支持时选择另存为 PDF。             |
| 六线猫怎么把一拍拆成两个八分音符？ `/docs/help/practice#rhythm`                  | 在《理想》第一小节点第 2 弦第三拍的 0，打开「节奏型 → 普通节奏型」，在「拍内模板」选「两个八分」。确认范围为第三拍，点「应用节奏型」，再点后半拍的空格输入 3，两音合计仍是一拍。 |
| 六线猫怎么放慢试听又不改原谱速度？ `/docs/help/practice#speed`                   | 进入六线猫「试听」，在「临时调速」输入 70，按 70 BPM 练习。点「恢复」或退出试听即可回到原速。要保留新速度，在「歌曲 → 演奏设置」修改「曲谱速度」并应用，再导出 .lxm。            |

## 开发落点与取舍

1. **内容只维护一份。** 在[目录](../../../apps/website/lib/docs/catalog.ts)的帮助条目和[类型](../../../apps/website/components/docs/types.ts)中增加 `seoTitle`、`seoDescription`，供 `generateMetadata` 和 JSON-LD 共用。H1、目录和站内搜索沿用原字段。问答、步骤、锚点和图注只改上表三份 Markdown，由[同一解析器](../../../apps/website/lib/docs/markdown.ts)供正文、目录与搜索使用。保存段链接到 `/docs/help/basics#import-score`，单文件 10 MiB 上限仅在导入段维护。
2. **无脚本也能读全景。** [GuideMap](../../../apps/website/components/docs/guide-map.tsx) 用现有 `pins` 在初始 HTML 输出四段说明和指向第二章 `#files`、`#tools`、`#score`、`#panel` 的真实链接。脚本接管后再按选中项收起其余说明，保留四个 `pin-*` 定位和键盘操作。每个 ID 只出现一次，不把脚本中的序列化文本算作正文。[手册入口](../../../apps/website/components/docs/guide.tsx)继续随发布开关指向 `/editor` 或 `/download`。
3. **统一入口，保留书签。** [概览](../../../apps/website/app/docs/page.tsx)和三章以 `https://www.liuxianmao.com` 加各自路径自指，去掉参数和片段。站内链接直达新章或小节。`/docs/help/score-files` 保持 200 和第二章正文，canonical 指向 `/docs/help/basics`。片段不会随 HTTP 请求发送，沿用[旧锚点映射](../../../apps/website/lib/docs/guide.ts)和[浏览器定位](../../../apps/website/components/docs/guide-reader.tsx)，无片段转到第二章 `#files`，有片段如 `#import-score` 则定位原节。禁用脚本时仍能读第二章，跨章旧片段不保证自动跳转。
4. **站点地图与抓取。** 静态 XML 包括原有三页、概览、手册三章及 14 篇 API 文档，共 21 条。只列正式 200、允许索引的规范页，排除旧路径、片段、参数和 `/docs/search-index`。[robots.txt](../../../apps/website/public/robots.txt) 当前允许通用抓取并指向站点地图。复核 Googlebot、Baiduspider、OAI-SearchBot 对公开页与图片的访问，GPTBot 训练策略单独决策，本轮不改规则。
5. **结构化数据与分享。** 复用[站点常量](../../../apps/website/lib/site-seo.ts)和 [JsonLd](../../../apps/website/components/seo/json-ld.tsx)，初始 HTML 中概览用 `CollectionPage`，三章用 `WebPage`。`@id` 为 canonical 加 `#webpage`，`url` 用 canonical，`name` 取 H1，`description` 与页面描述一致，`inLanguage` 为 `zh-CN`，`isPartOf` 引用 `websiteRef`。不虚构面包屑、作者、日期、价格或评分，不加 FAQ、HowTo 标记。Open Graph 复用标题、描述和规范地址，类型 `website`，仅有分享授权且可匿名访问时给出绝对图址和图像说明，否则先用文字分享。
6. **公开前核权。** 对照[曲谱文件基线](../design-baseline/score-files.md)及目标版本实操，不承诺免费或多文件批量处理。逐项留存《理想》谱例、歌词、截图及分享再分发的授权依据。正文展示权不明时暂停相关素材发布，或换成自有谱并同步重做步骤、截图与问答，核对实际默认谱。未授权文件不得随静态目录发布。

## 验收与收尾

### 上线前

- 在[手册测试](../../../apps/website/tests/docs-guide.test.tsx)补测独立元信息、全景四段和地图与目录一致性，从仓库根目录运行 `pnpm exec vitest run apps/website/tests/docs-guide.test.tsx`。
- 本地网站启动后，执行 `node apps/website/tests/docs-seo.browser.cjs`。用 [SEO 回归](../../../apps/website/tests/docs-seo.browser.cjs)逐页核对初始 HTML 中的完整文案、三处描述、规范地址和结构化数据，并检查带参数的地址与旧文件页。
- 启动开放 Web 编辑器的本地站，在可加载 Playwright 和 Chrome 的环境执行 `node apps/website/tests/docs-guide.browser.cjs`。用[浏览器回归](../../../apps/website/tests/docs-guide.browser.cjs)核对 38 张图、13 个旧片段、翻章、搜索和两篇 API。
- 另以 1440 × 900 关闭脚本从 `/docs` 逐章走读，检查四段详解、五处答案和链接。开启脚本后按五问实操，核实文件、节拍和速度。完成授权核对及第一轮联网问答。

### 上线日 T

1. 从外网匿名 GET 四页、旧文件页、带参数页、`/docs/help/missing`、`/robots.txt` 和 `/sitemap.xml`。保存响应头和初始 HTML，核对正式页 200、错误页 404、无意外 `noindex` 或 `X-Robots-Tag` 限制。
2. 逐页查唯一标题、描述、canonical、OG 和可见正文，解析 JSON-LD 并用 Schema Markup Validator 检查。核对 XML 每个地址和公开图片，复跑新旧深链与双入口。全部符合才记「技术上线通过」。在 [Search Console](https://search.google.com/search-console?resource_id=sc-domain%3Aliuxianmao.com) 等可用平台提交地图并留回执。

### 效果复盘

- **T+7** 复测五问，用平台网址检查与可用日志逐页记录提交、抓取、收录及所选 canonical。缺抓取先查地图、入口和访问限制。选错规范页查旧链与 canonical。答错先打开引文对照实际版本。
- **T+30** 再测五问，按章比较可得的展现、点击、索引变化和两轮复测相对基线的答案准确性、引用情况。记录待修项、负责人和复查日，完成复盘后收尾。收录速度、排名和引用次数不作为技术上线门槛。

**记录口径。** 在 REQ-022 验收记录按轮保存日期、版本、环境、URL、预期、实测、证据和结论。三轮固定用 ChatGPT 搜索和豆包联网，每题每平台各两次新会话，保留地区、联网状态、原答、完整引文 URL 和事实对错。按平台统计「引用对应手册章且原文支持答案的回答数 / 有效回答数」，官网其他页另记。无引用的有效回答计入分母。平台不可用、联网无法确认或缺日志写「未验证」及原因，不填零。模拟爬虫返回 200 只证明可访问。

**回退。** 出现错链、正文缺失、错误规范地址或授权问题时，撤回受影响的内容、资源和地图条目，恢复上一个可用且已获授权的版本，保留旧链兼容。清理相关缓存并复验四页、旧书签和 XML，记录恢复版本与结果；地图已提交则同步更新。
