import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { ChevronRight, ExternalLink } from "lucide-react";
import { HeroPreview } from "../components/marketing/hero-preview";
import { NewScoreEntry } from "../components/marketing/new-score-entry";
import { ReleaseEntry } from "../components/marketing/release-entry";
import {
  MarketingIcon,
  SiteFooter,
  SiteNav,
} from "../components/marketing/site-chrome";
import { scoreMedia } from "../components/marketing/marketing-assets";
import styles from "../components/marketing/home.module.scss";
import site from "../components/marketing/site.module.scss";
import { JsonLd } from "../components/seo/json-ld";
import {
  schemaContext,
  siteLanguage,
  siteUrls,
  websiteRef,
} from "../lib/site-seo";
import { readWebsiteRelease, webReleaseNotice } from "../lib/website-release";

function homeDescription(webEditorOpen: boolean) {
  // 搜索摘要和结构化数据共用文案，桌面版单独发布时不承诺可在浏览器写谱。
  return `六线猫是一款免费开源的吉他曲谱编辑器。你可以${webEditorOpen ? "在线" : ""}制作六线谱（TAB），添加简谱、歌词与和弦指法，随时试听并导出 A4 谱页。提供 Windows 和 macOS 桌面版下载。`;
}

export function generateMetadata(): Metadata {
  const { webEditor } = readWebsiteRelease();
  return {
    title: `六线猫｜免费开源的吉他曲谱编辑器${webEditor ? "，在线制作吉他谱" : ""}`,
    description: homeDescription(webEditor),
    alternates: { canonical: siteUrls.home },
  };
}

// 首页和下载页从运行环境读取同一份发布配置，standalone 镜像无需重建即可接入确认的资源。
export const dynamic = "force-dynamic";

// 首屏与流程末尾共用两个主入口。在线体验关闭时两处都沿用发布提示，
// 由 ReleaseEntry 分别生成弹窗 ID，确保键盘关闭后焦点回到对应按钮。
function StartActions({ webEditor }: { webEditor: boolean }) {
  return (
    <>
      <Link className={`${site.cta} ${styles.downloadEntry}`} href="/download">
        <MarketingIcon name="download" />
        下载桌面版
      </Link>
      <ReleaseEntry
        className={`${site.cta} ${styles.webEntry}`}
        href={webEditor ? "/editor" : undefined}
        title="在线体验"
        notice={webReleaseNotice}
        closeLabel="返回首页"
      >
        在线体验
      </ReleaseEntry>
    </>
  );
}

export default function HomePage() {
  const release = readWebsiteRelease();
  const media = scoreMedia(release.idealPreview);
  const details = [
    {
      ...media.tablature,
      title: "六线谱",
      alt: "六根弦上的品位数字和节奏符号",
      description: "点选弦线，输入品位，写下指尖的旋律与节奏。",
    },
    {
      ...media.chords,
      title: "和弦指法",
      alt: "吉他和弦指法图",
      description: "从和弦库中选择指法，也可以绘制自己的和弦图。",
    },
    {
      ...media.lyrics,
      title: "简谱与歌词",
      alt: "逐拍对齐的简谱与歌词",
      description: "为旋律配上歌词，按拍对齐，方便跟唱。",
    },
  ];
  // 接入指南交由站内文档库维护。Skill 安装说明仍对应 GitHub 上已公开的候选版快照。
  const guideRoot = `${release.github}/blob/e047593f4e0821b2de6b150880911d864d13d38b`;
  const integrationPackages = [
    {
      technology: "React Components",
      title: "嵌入曲谱编辑器",
      name: "@liuxianmao/lxm-editor-react",
      description: (
        <>
          在 React 19 应用中集成六线猫编辑器。
          <br />
          内置工具栏和属性面板，支持试听与曲谱文件导入导出。
        </>
      ),
      guide: "React 接入指南",
      href: "/docs/api/react",
    },
    {
      technology: "JavaScript Core",
      title: "构建自己的曲谱应用",
      name: "@liuxianmao/lxm-editor",
      description: (
        <>
          在 Node.js 中读写和校验 <code>.lxm</code> 曲谱。
          <br />
          提供曲谱编辑、谱面布局和播放计划等核心能力。
        </>
      ),
      guide: "Core 使用指南",
      href: "/docs/api/core",
    },
  ];

  return (
    <div className={site.site}>
      <JsonLd
        data={{
          "@context": schemaContext,
          "@type": "WebSite",
          ...websiteRef,
          name: "六线猫",
          url: siteUrls.home,
          inLanguage: siteLanguage,
          description: homeDescription(release.webEditor),
        }}
      />
      <SiteNav active="home" guitarAdvancedOpen={release.guitarAdvanced} />
      <main className={`${site.wrap} ${styles.home}`}>
        <HeroPreview
          workbench={media.workbench}
          workbenchSrcSet={media.workbenchSrcSet}
          title={media.title}
          ideal={release.idealPreview}
        >
          <div className={styles.heroCopy}>
            <p className={styles.productName}>免费开源的吉他曲谱编辑器</p>
            <h1 style={{ fontSize: "55px" }} id="hero-title">
              六线猫
              <br />
              给灵感上弦
            </h1>
            <p className={styles.intro}>
              专注于吉他曲谱创作，简洁直观，快速上手。
              <br />
              在同一份谱里编写六线谱（TAB）和简谱，
              <br />
              填上歌词，标注和弦指法，边写边听。
            </p>
            <div className={styles.heroActions}>
              <StartActions webEditor={release.webEditor} />
              {/* 新建曲谱只在首屏提供，保留唯一的表单和编辑会话入口。 */}
              <NewScoreEntry
                className={`${site.cta} ${styles.newEntry}`}
                open={release.webEditor}
              />
            </div>
          </div>
        </HeroPreview>

        <section className={styles.scoreSection} aria-labelledby="score-title">
          <h2 className={styles.sectionHeading} id="score-title">
            一张谱，写下完整的编配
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

        <section className={styles.workflow} aria-labelledby="workflow">
          <div className={styles.workflowCopy}>
            <h2 id="workflow">三步，写出你的第一份吉他谱</h2>
            <ol className={styles.steps} role="list">
              <li>
                <h3>新建曲谱</h3>
                <p>
                  填写曲名，设置调号与拍号，就可以开始写谱。
                  <br />
                  也可以打开已有的曲谱继续创作。
                </p>
              </li>
              <li>
                <h3>边写边听</h3>
                <p>
                  点选弦线输入品位，再调整音符时值。
                  <br />
                  从选中的小节开始试听，听听刚写下的旋律。
                </p>
              </li>
              {/* 可编辑原谱与成品用途不同。PDF 由浏览器打印窗口生成，与编辑器的 PNG 导出是两个入口。 */}
              <li>
                <h3>保存与分享</h3>
                <p>
                  保存为 <code>.lxm</code> 曲谱文件，方便下次编辑。
                  <br />
                  导出 PNG 图片，或通过打印另存为 PDF，分享给琴友。
                </p>
              </li>
            </ol>
          </div>
          <figure className={styles.printProof}>
            <div className={styles.printDesk}>
              <div className={styles.pageMat}>
                {/* A4 预览位于首屏下方，保留懒加载并按预览区域的最大宽度选择图片。 */}
                <picture className="block">
                  {media.printSrcSet && (
                    <source srcSet={media.printSrcSet} sizes="540px" />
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
              <strong>{media.title}吉他谱</strong>
              <span>A4 导出效果</span>
            </figcaption>
          </figure>
        </section>

        <section className={styles.start} aria-labelledby="start-title">
          <div>
            <h2 id="start-title">把想弹的，写成谱。</h2>
            <p>从一段旋律开始，写下属于你的吉他谱。</p>
          </div>
          <div className={styles.startActions}>
            <StartActions webEditor={release.webEditor} />
          </div>
        </section>

        <section className={styles.openSource} aria-labelledby="source-heading">
          <MarketingIcon name="github" size={20} />
          <h2 id="source-heading">免费使用，开放源码</h2>
          <p>
            编辑器内核与 React 组件采用 MIT
            许可开源。欢迎反馈问题、提出建议或参与开发。
          </p>
          <a href={release.github} target="_blank" rel="noopener noreferrer">
            在 GitHub 上查看
          </a>
        </section>

        {/* 保留 #developers 深链接。两栏按应用需要选择包，下方 Skill 为两种接入提供 API 参考和示例。 */}
        <section
          className={styles.developerDetails}
          id="developers"
          aria-labelledby="developers-title"
        >
          <h2 id="developers-title">将六线猫集成到你的应用中</h2>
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
                    <Link className={styles.integrationGuide} href={href}>
                      {guide}
                      <ChevronRight
                        size={14}
                        strokeWidth={1.7}
                        aria-hidden="true"
                      />
                    </Link>
                  </article>
                ),
              )}
            </div>
            {/* 公共 npm 正式发布后同步更新状态说明与指南链接，避免将候选包步骤当作公开安装命令。 */}
            <p className={styles.integrationReleaseNote}>
              两个包的 1.0 正式版尚未发布至
              npm，候选版本的安装方式请参阅对应指南。
            </p>
          </div>

          <article className={styles.integrationSkill}>
            <div>
              <p className={styles.integrationTechnology}>Agent Skill</p>
              <h3>使用 AI 编码助手接入</h3>
              <p className={styles.integrationSkillDescription}>
                安装六线猫 Skill，让编码助手参考 API 文档与示例完成集成。
              </p>
            </div>
            <div className={styles.integrationSkillExample}>
              <p className={styles.integrationExampleLabel}>调用示例</p>
              <p className={styles.integrationExamplePrompt}>
                <code>
                  <strong>$lxm-editor</strong>
                </code>{" "}
                在这个页面里嵌入曲谱编辑器
              </p>
              <a
                className={styles.integrationGuide}
                href={`${guideRoot}/skills/README.md`}
                target="_blank"
                rel="noopener noreferrer"
              >
                Skill 使用指南
                <ExternalLink size={14} strokeWidth={1.6} aria-hidden="true" />
                <span className="sr-only">（在新标签页打开）</span>
              </a>
            </div>
          </article>
        </section>
      </main>
      <SiteFooter icpNumber={release.icpNumber} />
    </div>
  );
}
