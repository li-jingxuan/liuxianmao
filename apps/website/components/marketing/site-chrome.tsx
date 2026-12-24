import Image from 'next/image'
import Link from 'next/link'
import { BrandIcon } from '../brand-icon'
import { AccountEntry } from './account/account-entry'
import { marketingAsset } from './marketing-assets'
import styles from './site.module.scss'

// 临时隐藏首页的吉他进阶入口，仅影响主导航渲染，直接访问和其他页面入口仍遵循原有发布配置。
// 恢复展示时改为 true，首页仍只会在进阶页面已开放时显示入口。
const showHomeGuitarAdvancedLink = false

export function SiteNav({
  active,
  guitarAdvancedOpen = false
}: {
  active: 'home' | 'download' | 'docs'
  guitarAdvancedOpen?: boolean
}) {
  return (
    <>
      {/* 文档页的三种内容视图统一提供可聚焦的正文锚点，键盘用户无需逐项经过主导航。 */}
      {active === 'docs' && (
        <a className={styles.skip} href='#content'>
          跳到正文
        </a>
      )}
      <header className={styles.mast}>
        <div className={`${styles.wrap} ${styles.mastInner}`}>
          <Link className={styles.brand} href='/' aria-label='六线猫首页'>
            <BrandIcon size={42} />
            六线猫
          </Link>
          <nav aria-label='主导航'>
            <Link
              href='/'
              aria-current={active === 'home' ? 'page' : undefined}
            >
              首页
            </Link>
            <Link
              href='/download'
              aria-current={active === 'download' ? 'page' : undefined}
            >
              下载桌面版
            </Link>
            <Link
              href='/docs'
              aria-current={active === 'docs' ? 'location' : undefined}
            >
              使用文档
            </Link>
            {showHomeGuitarAdvancedLink &&
              active === 'home' &&
              guitarAdvancedOpen && (
                <Link href='/guitar-advanced'>吉他进阶</Link>
              )}
            {/* 首页、下载页和文档页共用账号入口；访客可直接浏览文档和下载桌面版。 */}
            <AccountEntry />
          </nav>
        </div>
      </header>
    </>
  )
}

export function SiteFooter({ icpNumber }: { icpNumber?: string }) {
  return (
    <footer className={styles.footer}>
      <div className={`${styles.wrap} ${styles.footerInner}`}>
        <span>六线猫 · 吉他曲谱编辑器</span>
        {/* 备案号为空时仅显示品牌文字。中点用于视觉分隔，读屏仍可直接读取备案链接。 */}
        {icpNumber && (
          <>
            <span aria-hidden='true'>·</span>
            <a
              href='https://beian.miit.gov.cn/'
              rel='noopener noreferrer'
              target='_blank'
            >
              {icpNumber}
            </a>
          </>
        )}
      </div>
    </footer>
  )
}

export function MarketingIcon({
  name,
  size = 18,
  className
}: {
  name: string
  size?: number
  className?: string
}) {
  return (
    <Image
      className={className}
      src={marketingAsset(`${name}.svg`)}
      alt=''
      width={size}
      height={size}
      unoptimized
    />
  )
}
