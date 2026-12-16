/** 左轨、面板与主操作使用同一枚星标。名称由外层按钮或标题提供。 */
export function RecognitionIcon({ size = 17 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox='0 0 24 24' aria-hidden='true'>
      <path
        fill='currentColor'
        d='M10 2Q11.5 11 20 12.5Q11.5 14 10 23Q8.5 14 0 12.5Q8.5 11 10 2M19 0Q19.5 4 24 5Q19.5 5.5 19 10Q18.5 5.5 14 5Q18.5 4 19 0'
      />
    </svg>
  )
}
