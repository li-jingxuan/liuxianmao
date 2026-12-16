import type { ReactNode } from 'react'
import {
  Check,
  ChevronDown,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Music,
  SearchCheck
} from 'lucide-react'
import type {
  RecognitionResult,
  RecognitionReview
} from '../../score-recognition'
import type { RecognitionBatch } from './batch'
import styles from './recognition.module.scss'

// 只压缩相邻且同因的连续拍位。保留服务端顺序、原文和原始计数，小节级提示不猜测拍位。
function groupReviews(reviews: readonly RecognitionReview[]) {
  const groups: (RecognitionReview & { end?: number })[] = []
  for (const review of reviews) {
    const last = groups.at(-1)
    if (
      last &&
      last.end !== undefined &&
      review.beatNumber === last.end + 1 &&
      review.pageNumber === last.pageNumber &&
      review.measureNumber === last.measureNumber &&
      review.message === last.message
    ) {
      last.end = review.beatNumber
    } else groups.push({ ...review, end: review.beatNumber })
  }
  return groups
}

function ReviewList({ reviews }: { reviews: readonly RecognitionReview[] }) {
  return (
    <details className={styles.reviews} open={reviews.length <= 2}>
      <summary>
        <SearchCheck size={17} aria-hidden />
        建议复核 <span>{reviews.length} 项</span>
        <ChevronDown size={16} aria-hidden />
      </summary>
      {/* 清单同时包含已补全和仍待判断的内容，不把未解决的漏音误报为已修复。 */}
      <small>请对照原图检查以下位置。</small>
      <ul>
        {groupReviews(reviews).map(
          ({ pageNumber, measureNumber, beatNumber, end, message }, i) => (
            <li key={i}>
              <b>
                第 {pageNumber} 页 · 整谱第 {measureNumber} 小节
                {beatNumber !== undefined &&
                  ` · 第 ${beatNumber === end ? beatNumber : `${beatNumber}–${end}`} 拍`}
              </b>
              {message}
            </li>
          )
        )}
      </ul>
    </details>
  )
}

/** 整批只交付一份曲谱。界面省略扩展名，预览、原图行下载和打包均保留原文件名与字节。 */
export function RecognitionOutcome({
  result,
  fetching,
  openScore,
  retrieve,
  children
}: {
  result: RecognitionResult
  fetching: boolean
  openScore: (trigger: HTMLButtonElement) => void
  retrieve: RecognitionBatch['retrieve']
  children: ReactNode
}) {
  const { fileName, pageCount, reviews } = result
  return (
    <>
      <section className={styles.result}>
        <div className={styles.file} role='status'>
          <span aria-hidden='true'>
            <Music size={24} />
          </span>
          <div>
            <h2>{fileName.replace(/\.lxm$/i, '') || '我的曲谱'}</h2>
            <p>
              <Check size={14} aria-hidden />
              {pageCount === 1 ? '识谱完成' : `${pageCount} 页已合成整谱`}
            </p>
          </div>
        </div>
        <button
          type='button'
          className={styles.primary}
          aria-haspopup='dialog'
          aria-disabled={fetching}
          onClick={(event) => openScore(event.currentTarget)}
        >
          <ExternalLink size={16} aria-hidden />
          添加到编辑器
        </button>
        <div className={styles.downloads}>
          <button
            type='button'
            disabled={fetching}
            onClick={() => void retrieve('file')}
          >
            <Download size={16} aria-hidden />
            下载整谱
          </button>
          <button
            type='button'
            disabled={fetching}
            title='压缩包里包含一份完整曲谱'
            onClick={() => void retrieve('zip')}
          >
            下载压缩包
          </button>
        </div>
        <small>下载链接有效期 30 分钟</small>
      </section>
      {!!reviews?.length && <ReviewList reviews={reviews} />}
      <details className={styles.originals}>
        <summary>
          <ImageIcon size={17} aria-hidden />
          原图（{pageCount} 张）
          <ChevronDown size={16} aria-hidden />
        </summary>
        {children}
      </details>
    </>
  )
}
