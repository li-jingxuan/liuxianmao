import Image from 'next/image'
import { sitePath } from '../lib/site-path'

export const BrandIcon = ({ size }: { size: number }) => (
  // 导航中的标志约 42px。普通屏使用已有的 48px 资源，高像素密度屏保留清晰度。
  <picture>
    <source
      srcSet={`${sitePath('/assets/brand/liuxianmao-48.png')} 1x, ${sitePath('/assets/brand/liuxianmao-128.png')} 2x`}
    />
    <Image
      src={sitePath('/assets/brand/liuxianmao-48.png')}
      alt=''
      width={size}
      height={size}
      unoptimized
    />
  </picture>
)
