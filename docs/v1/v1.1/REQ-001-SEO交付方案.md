# REQ-001 六线猫 v1.1 SEO 交付方案

方案待评审。以 v1.0 的官网正文和公开证据为基础，明确每个页面的搜索用途和索引策略，补齐搜索与分享元信息、JSON-LD、抓取入口及站长平台验收。 [首发排期](../首发筹备/README.md) · [REQ-011 GEO 方案与核查基线](REQ-011-GEO交付方案.md)

## 页面、元信息与索引

| 页面 | 搜索与分享改造 | 索引安排 |
| --- | --- | --- |
| 首页 `/` | 建议搜索标题「六线猫｜在线吉他六线谱编辑器」，描述覆盖实际能力。补 canonical、Open Graph 和分享图。分享图使用已获授权的真实成品。 | 作为主搜索落地页，纳入站点地图。 |
| 下载页 `/download` | 按发布状态调整搜索标题和描述。正式制品可用后同步平台、架构、版本及下载链接。 | 首批纳入站点地图，作为品牌下载词落地页。 |
| 编辑器 `/editor` | 给工作台独立标题和描述，示例标题为「吉他谱编辑工作台 · 六线猫」。工具栏和谱面继续承担交互。 | 首批纳入站点地图，承接在线试用。 |
| 原创教程与进阶课程 | 有足够独立正文时，评估拆出一个稳定的原创教程 URL，再通过首页、教程和工作台彼此链接。 | 原创教程具备独立正文后再评估收录。吉他进阶留待入口开放后单独评估。 |
| 个人进度、答题会话和结果页 | 保持正常的产品访问路径。 | 使用可被爬虫读取的 `noindex`，排除出站点地图。 |

带渠道参数的同一页面归到正式无参数 URL。域名根目录的 `robots.txt` 返回 200 并指向 `sitemap.xml`。站点地图只列正式域名下返回 200、允许索引的规范 URL。 [SEO 筹备清单](../首发筹备/01-搜索与内容发现.md#上线前先确认爬虫能读到什么)

## JSON-LD 结构化数据

`application/ld+json` 随页面初始 HTML 输出，同步引用正式 canonical 和页面可见事实。结构化数据用于描述页面和产品实体。GEO 的验收依据见 REQ-011。 [GEO 内容方案](REQ-011-GEO交付方案.md#geo-内容方案)

| 页面 | 建议标记 | 字段和上线条件 |
| --- | --- | --- |
| 首页 | `WebSite`、`WebApplication` | `WebSite` 写 `name`、`url`、`inLanguage`。Web 编辑器公开可用时，`WebApplication` 写 `name`、`url`、`description`、`inLanguage`。两者在同一份 `@graph` 使用稳定 `@id`，Web 应用通过 `isPartOf` 关联官网。公开主体信息核对后再考虑 `Organization`。 |
| 下载页 | `WebPage`，用 `about` 引用已有的产品实体 | 平台、版本、下载 URL 等以实际制品为依据。桌面版独立实体等对应正式发布页积累足够信息后再评估。 |
| 独立原创教程 | `Article`，有真实面包屑时加 `BreadcrumbList` | 可见标题、摘要、授权图片、真实作者与日期对应页面。面包屑与页面导航一致。步骤和问答以 HTML 正文呈现。 |

首页示例，供评审核对实体与 URL。上线值与最终页面正文对应。

```json
{
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": "https://www.liuxianmao.com/#website",
      "url": "https://www.liuxianmao.com/",
      "name": "六线猫",
      "inLanguage": "zh-CN"
    },
    {
      "@type": "WebApplication",
      "@id": "https://www.liuxianmao.com/#web-editor",
      "url": "https://www.liuxianmao.com/editor",
      "name": "六线猫吉他谱编辑器",
      "description": "在线编辑吉他六线谱、简谱、歌词和和弦指法。",
      "inLanguage": "zh-CN",
      "isPartOf": { "@id": "https://www.liuxianmao.com/#website" }
    }
  ]
}
```

逐页检查初始 HTML、JSON 解析、Schema Markup Validator、域名和实体引用，并对 Google 支持的类型用 Rich Results Test 检查资格。价格、评价和评分仅在真实、可佐证且页面可见时填写。Google 软件应用富结果的必填项缺失时，记录为仅通过 Schema 语义校验。富结果展示和 AI 引用作为上线后的观察结果。 [Schema.org WebApplication](https://schema.org/WebApplication) · [Google 结构化数据指南](https://developers.google.com/search/docs/appearance/structured-data/sd-policies) · [Google 软件应用标记](https://developers.google.com/search/docs/appearance/structured-data/software-app)

## 生产验收与站长平台

1. 从国内和海外网络检查重定向、canonical、`noindex`、404 和公开资源的可访问性，记录各页面的最终 URL、响应状态及索引配置。
2. 进入六线猫的 Search Console 域名资源，并核对百度搜索资源平台站点状态。按平台支持的方式提交核心页面及站点地图，分别记录已提交、已抓取、已索引。 [六线猫 Search Console](https://search.google.com/search-console?resource_id=sc-domain%3Aliuxianmao.com) · [百度搜索资源平台](https://ziyuan.baidu.com/)
3. 用网址检查工具核对移动爬虫能读取营销页正文和链接。记录首页、下载页的 Core Web Vitals 基线，优先排查首屏大图加载和轮播切换引起的布局偏移。以已验证的核心页面和可重复的诊断记录作为工程交付证据。
