/** 搜索引擎始终引用官网主域，开发服务器和预览地址不能成为索引来源。 */
const siteOrigin = 'https://www.liuxianmao.com'

// 规范地址与 public/sitemap.xml 一致，固定使用正式域名和公开路径，避免查询参数改变索引地址。
export const siteUrls = {
  home: `${siteOrigin}/`,
  download: `${siteOrigin}/download`,
  editor: `${siteOrigin}/editor`,
  docs: `${siteOrigin}/docs`
}

export const schemaContext = 'https://schema.org'
export const siteLanguage = 'zh-CN'

// 首页定义站点实体，其他页面通过同一个绝对标识引用它。片段用于标识实体，页面 canonical 仍使用规范地址。
export const websiteRef = { '@id': `${siteUrls.home}#website` }
