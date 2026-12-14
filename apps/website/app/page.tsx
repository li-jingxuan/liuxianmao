import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { ExternalLink } from 'lucide-react'
import { HeroPreview } from '../components/marketing/hero-preview'
import { NewScoreEntry } from '../components/marketing/new-score-entry'
import { ReleaseEntry } from '../components/marketing/release-entry'
import {
  MarketingIcon,
  SiteFooter,
  SiteNav
} from '../components/marketing/site-chrome'
import { scoreMedia } from '../components/marketing/marketing-assets'
import styles from '../components/marketing/home.module.scss'
import site from '../components/marketing/site.module.scss'
import { JsonLd } from '../components/seo/json-ld'
import {
  schemaContext,
  siteLanguage,
  siteUrls,
  websiteRef
} from '../lib/site/seo'
import { readWebsiteRelease, webReleaseNotice } from '../lib/site/release'

function homeDescription(webEditorOpen: boolean) {
  // 简介与首页入口使用同一发布开关。关闭期间只移除「在线」两字，元描述和结构化数据仍沿用同一份文案。
  return `六线猫是一款吉他谱制作软件，支持${
    webEditorOpen ? '在线编辑' : '编辑'
  }吉他六线谱（TAB），添加简谱、歌词与和弦指法。可以试听曲谱、保存 .lxm 原谱或导出 A4 谱页，也提供 Windows 和 macOS 桌面版下载。`
}

export function generateMetadata(): Metadata {
  return {
    title: '六线猫｜吉他六线谱编辑器',
    description: homeDescription(readWebsiteRelease().webEditor),
    alternates: { canonical: siteUrls.home }
  }
}

// 首页和下载页从运行环境读取同一份发布配置，standalone 镜像无需重建即可接入确认的资源。
export const dynamic = 'force-dynamic'

export default function HomePage() {
  const release = readWebsiteRelease()
  const media = scoreMedia(release.idealPreview)
  const details = [
    {
      ...media.tablature,
      title: '六线谱',
      alt: '六根弦上的品位数字和节奏符号',
      description: '在弦格上写下品位与节奏。'
    },
    {
      ...media.chords,
      title: '和弦指法',
      alt: '吉他和弦指法图',
      description: '把和弦图放在对应的拍点上。'
    },
    {
      ...media.lyrics,
      title: '简谱与歌词',
      alt: '逐拍对齐的简谱与歌词',
      description: '让旋律和唱词随拍点对齐。'
    }
  ]
  // 接入说明对应已公开的 1.0 候选包文档快照。发布包或兼容版本变化时，文案和文档提交号一起更新。
  const guideRoot = `${release.github}/blob/e047593f4e0821b2de6b150880911d864d13d38b`
  const integrationPackages = [
    {
      technology: 'React Components',
      title: '嵌入现成的编辑器',
      name: '@liuxianmao/lxm-editor-react',
      description: (
        <>
          在使用 React 19 和 React DOM 19 的应用中嵌入写谱工作区。
          <br />
          自带工具栏、属性侧栏、试听和 <code>.lxm</code> 导入导出。
        </>
      ),
      guide: '查看 React 接入指南',
      href: `${guideRoot}/packages/lxm-editor-react/README.md`
    },
    {
      technology: 'JavaScript Core',
      title: '处理曲谱或自建界面',
      name: '@liuxianmao/lxm-editor',
      description: (
        <>
          在 Node.js 中读写和校验 <code>.lxm</code> 曲谱。
          <br />
          也可用编辑命令、谱面布局和播放计划搭建自己的界面。
        </>
      ),
      guide: '查看 Core 使用指南',
      href: `${guideRoot}/packages/lxm-editor/README.md`
    }
  ]

  return (
    <div className={site.site}>
      <JsonLd
        data={{
          '@context': schemaContext,
          '@type': 'WebSite',
          ...websiteRef,
          name: '六线猫',
          url: siteUrls.home,
          inLanguage: siteLanguage,
          description: homeDescription(release.webEditor)
        }}
      />
      <SiteNav active='home' guitarAdvancedOpen={release.guitarAdvanced} />
      <main className={`${site.wrap} ${styles.home}`}>
        <HeroPreview
          workbench={media.workbench}
          workbenchSrcSet={media.workbenchSrcSet}
          title={media.title}
          ideal={release.idealPreview}
        >
          <div className={styles.heroCopy}>
            <p className={styles.productName}>六线猫吉他六线谱编辑器</p>
            <h1 style={{ fontSize: '55px' }} id='hero-title'>
              六线猫
              <br />
              给灵感上弦
            </h1>
            {/* 首屏正文和入口共用发布开关，Web 编辑器关闭时只描述桌面端可用能力。 */}
            <p className={styles.intro}>
              六线猫是一款{release.webEditor ? '可以在线使用的' : '桌面'}
              吉他曲谱编辑器，同一份曲谱可写六线谱（TAB）、简谱、歌词和和弦指法，还能试听。
            </p>
            <div className={styles.heroActions}>
              <Link className={`${site.cta} ${styles.light}`} href='/download'>
                <MarketingIcon name='download' />
                下载桌面编辑器
              </Link>
              <ReleaseEntry
                className={`${site.cta} ${styles.webEntry}`}
                href={release.webEditor ? '/editor' : undefined}
                title='查看在线示例'
                notice={webReleaseNotice}
                closeLabel='返回首页'
              >
                查看在线示例
              </ReleaseEntry>
              {/* 在线示例和新建曲谱共用 Web 编辑器发布开关。 */}
              <NewScoreEntry
                className={`${site.cta} ${styles.newEntry}`}
                open={release.webEditor}
              />
            </div>
          </div>
        </HeroPreview>

        <section className={styles.scoreSection} aria-labelledby='score-title'>
          <h2 className={styles.sectionHeading} id='score-title'>
            一张谱里的细节
          </h2>
          <div className={styles.details}>
            {details.map(({ src, width, height, alt, title, description }) => (
              <article key={title}>
                <div className={styles.excerpt}>
                  <Image
                    src={src}
                    width={width}
                    height={height}
                    alt={alt}
                    unoptimized
                  />
                </div>
                <h3>{title}</h3>
                <p>{description}</p>
              </article>
            ))}
          </div>
        </section>

        <section className={styles.workflow} aria-labelledby='workflow'>
          <div className={styles.workflowCopy}>
            <h2 id='workflow'>写谱、试听、导出</h2>
            <ol className={styles.steps} role='list'>
              <li>
                <h3>在电脑上起谱</h3>
                <p>
                  新建曲谱，填上曲名，选好调号与拍号。也可以打开已有的 .lxm
                  文件接着写。
                </p>
              </li>
              <li>
                <h3>写一段，听一遍</h3>
                <p>
                  点选弦格输入品位，再设定音符时值。从选中的小节试听，听一听节奏是否合意。
                </p>
              </li>
              {/* 可编辑原谱与成品用途不同。PDF 由浏览器打印窗口生成，与编辑器的 PNG 导出是两个入口。 */}
              <li>
                <h3>留下原谱，带走谱页</h3>
                <p>
                  导出 <code>.lxm</code> 保存可编辑原谱，通过「文件 →
                  导入曲谱」继续修改。分享时可把 A4 谱页导出为 PNG。需要 PDF
                  时，从「导出 → 打印」打开浏览器打印窗口并另存为 PDF。
                </p>
              </li>
            </ol>
          </div>
          <figure className={styles.printProof}>
            <div className={styles.printDesk}>
              <div className={styles.pageMat}>
                {/* A4 预览位于首屏下方，保留懒加载并按预览区域的最大宽度选择图片。 */}
                <picture className='block'>
                  {media.printSrcSet && (
                    <source srcSet={media.printSrcSet} sizes='540px' />
                  )}
                  <Image
                    src={media.print}
                    width={860}
                    height={1216}
                    alt={`${media.title}的 A4 成品第一页，和弦图、六线谱和歌词分行排版`}
                    unoptimized
                  />
                </picture>
              </div>
            </div>
            <figcaption>
              <strong>{media.title}</strong>
              <span>A4 导出实样 · 第 1 页</span>
            </figcaption>
          </figure>
        </section>

        <section className={styles.openSource} aria-labelledby='source-heading'>
          <MarketingIcon name='github' size={20} />
          <h2 id='source-heading'>开源六线谱编辑器</h2>
          <a href={release.github} target='_blank' rel='noopener noreferrer'>
            查看 GitHub 源码
          </a>
        </section>

        {/* 保留 #developers 深链接。两栏按应用需要选择包，下方 Skill 为两种接入提供 API 参考和示例。 */}
        <section
          className={styles.developerDetails}
          id='developers'
          aria-labelledby='developers-title'
        >
          <h2 id='developers-title'>在自己的应用里接入六线猫</h2>
          <div className={styles.integrationPackages}>
            <div className={styles.integrationPackageGrid}>
              {integrationPackages.map(
                ({ technology, title, name, description, guide, href }) => (
                  <article className={styles.integrationPackage} key={name}>
                    <p className={styles.integrationTechnology}>{technology}</p>
                    <h3>{title}</h3>
                    <code className={styles.integrationPackageName}>
                      {name}
                    </code>
                    <p className={styles.integrationDescription}>
                      {description}
                    </p>
                    <a
                      className={styles.integrationGuide}
                      href={href}
                      target='_blank'
                      rel='noopener noreferrer'
                    >
                      {guide}
                      <ExternalLink
                        size={14}
                        strokeWidth={1.6}
                        aria-hidden='true'
                      />
                      <span className='sr-only'>（在新标签页打开）</span>
                    </a>
                  </article>
                )
              )}
            </div>
            {/* 公共 npm 正式发布后同步更新状态说明与指南链接，避免将候选包步骤当作公开安装命令。 */}
            <p className={styles.integrationReleaseNote}>
              两个包的 1.0 正式版尚未发布到公共 npm
              注册表。候选包的安装方式见各包指南。
            </p>
          </div>

          <article className={styles.integrationSkill}>
            <div>
              <p className={styles.integrationTechnology}>Agent Skill</p>
              <h3>让编码助手协助接入</h3>
              <p className={styles.integrationSkillDescription}>
                将 <code>lxm-editor</code> 加入编码助手的 Skill 目录，让它参考
                Core 和 React 的 API 与示例，协助你接入。
              </p>
            </div>
            <div className={styles.integrationSkillExample}>
              <p className={styles.integrationExampleLabel}>调用示例</p>
              <p className={styles.integrationExamplePrompt}>
                <code>
                  <strong>$lxm-editor</strong>
                </code>{' '}
                在这个页面里嵌入曲谱编辑器
              </p>
              <a
                className={styles.integrationGuide}
                href={`${guideRoot}/skills/README.md`}
                target='_blank'
                rel='noopener noreferrer'
              >
                查看 Skill 安装与调用
                <ExternalLink size={14} strokeWidth={1.6} aria-hidden='true' />
                <span className='sr-only'>（在新标签页打开）</span>
              </a>
            </div>
          </article>
        </section>
      </main>
      <SiteFooter icpNumber={release.icpNumber} />
    </div>
  )
}
