import { useEditorResources } from './editor-resources'

/** 宿主可提供自己的标志，缺省时使用随顶栏渲染的中性乐谱图形。 */
export function BrandIcon({ size }: { size: number }) {
  const { paths } = useEditorResources()
  if (paths?.brandIconUrl != null) {
    return <img src={paths.brandIconUrl} alt='' width={size} height={size} />
  }

  // 直接渲染 SVG，离线环境无需请求额外资源。图形仅作装饰，顶栏文字或链接已提供名称。
  return (
    <svg
      viewBox='0 0 32 32'
      width={size}
      height={size}
      aria-hidden='true'
      focusable='false'
    >
      <rect
        x='2.5'
        y='2.5'
        width='27'
        height='27'
        rx='7'
        fill='none'
        stroke='currentColor'
        strokeWidth='1.8'
      />
      <path
        d='M8 13h16M8 17h16M8 21h16'
        fill='none'
        stroke='currentColor'
        strokeOpacity='0.35'
        strokeLinecap='round'
      />
      <ellipse
        cx='14'
        cy='21'
        rx='3.5'
        ry='2.4'
        transform='rotate(-18 14 21)'
        fill='currentColor'
      />
      <path
        d='M17 20V9c1 2 3.5 2 4.5 4'
        fill='none'
        stroke='currentColor'
        strokeWidth='1.8'
        strokeLinecap='round'
        strokeLinejoin='round'
      />
    </svg>
  )
}
