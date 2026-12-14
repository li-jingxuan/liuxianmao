import { useEffect, useId, useRef, useState } from 'react'
import type { RecognitionAccessState } from '../../score-recognition'
import styles from './recognition.module.scss'

/** 沿用交互稿中的六线谱和扫描标记，登录前无需请求图片资源或接触用户文件。 */
function TabArt() {
  return (
    <svg className={styles.tabArt} viewBox='0 0 212 120' aria-hidden='true'>
      <rect
        x='32'
        y='16'
        width='148'
        height='88'
        rx='7'
        fill='#eaf1fc'
        transform='rotate(-7 106 60)'
      />
      <rect
        x='27'
        y='17'
        width='158'
        height='86'
        rx='6'
        fill='white'
        stroke='#c4d6ee'
      />
      <path
        stroke='#7995b8'
        strokeWidth='.95'
        d='M41 36h130M41 44h130M41 52h130M41 60h130M41 68h130M41 76h130M41 36v40M171 36v40'
      />
      <path
        stroke='#415e85'
        fill='none'
        strokeWidth='1.5'
        d='M54 79v10h46V79m-23 0v10m46-10v10h35V79'
      />
      <g
        fill='#26486f'
        fontSize='13'
        stroke='white'
        strokeWidth='4'
        paintOrder='stroke'
        fontFamily='monospace'
        fontWeight='bold'
        textAnchor='middle'
      >
        <text x='54' y='72'>
          3
        </text>
        <text x='77' y='56'>
          0
        </text>
        <text x='100' y='48'>
          1
        </text>
        <text x='123' y='40'>
          0
        </text>
        <text x='158' y='48'>
          1
        </text>
      </g>
      <rect
        x='91'
        y='26'
        width='18'
        height='66'
        rx='3'
        fill='#2766d1'
        opacity='.12'
      />
      <path
        d='M109 23v72M34 17h-7v8m0 70v8h7m144 0h7v-8'
        fill='none'
        stroke='#2966c7'
        strokeLinecap='round'
        strokeWidth='2'
      />
      <path
        fill='#2966c7'
        d='M182 5q1 15 15 16-14 2-15 16-2-14-16-16 14-1 16-16Z'
      />
      <path fill='#89ade8' d='M198 29q1 7 8 8-7 1-8 8-1-7-8-8 7-1 8-8Z' />
    </svg>
  )
}

type GatePhase = Exclude<RecognitionAccessState['phase'], 'ready'>
const intro = {
  title: '把六线谱图片变成可编辑的曲谱',
  copy: '一次可上传 1–5 张连续谱页，合成一份 .lxm 曲谱，下载或直接打开编辑。',
  hint: '每天可成功转换 30 张，失败不扣额度'
}

// 登录弹窗和指纹初始化均交由宿主处理。会话失效时仍持有本批，换号清理由宿主替换批次触发。
const entries = {
  guest: { ...intro, action: '登录后体验' },
  first: { ...intro, action: '开始 AI 识谱' },
  expired: {
    title: '登录已失效',
    copy: '已保留本批图片和顺序。请使用原账号重新登录后继续。',
    hint: '切换账号将清空本批图片',
    action: '重新登录'
  },
  blocked: {
    title: '暂时无法确认可用次数',
    copy: '未能验证当前浏览器环境。请重试，或换用支持的浏览器。',
    hint: '未提交图片，未扣额度',
    action: '重新检查'
  },
  error: {
    title: '暂时无法获取额度',
    copy: '请检查网络连接后重试。',
    hint: '',
    action: '重试'
  },
  loading: { title: '正在确认登录状态…', copy: '', hint: '', action: '' },
  checking: { title: '正在查询额度…', copy: '', hint: '', action: '' }
}

/** 成品仍可取件时只在操作区提供恢复入口，不能用登录页覆盖成品。 */
export function AccessAction({
  phase,
  start
}: {
  phase: GatePhase
  start: () => void
}) {
  const { action } = entries[phase]
  if (!action) return null
  return (
    <button
      type='button'
      className={styles.primary}
      aria-haspopup={
        phase === 'guest' || phase === 'expired' ? 'dialog' : undefined
      }
      onClick={() => start()}
    >
      {action}
    </button>
  )
}

export function AccessGate({
  phase,
  start,
  notice
}: {
  phase: GatePhase
  start: () => void
  notice: string
}) {
  const { title, copy, hint } = entries[phase]
  return (
    <div className={styles.scroll}>
      <section className={styles.gate}>
        <TabArt />
        <div role='status'>
          <h3>{title}</h3>
          {copy && <p>{copy}</p>}
          {notice && <p>{notice}</p>}
        </div>
        <AccessAction phase={phase} start={start} />
        {hint && !(phase === 'blocked' && notice) && <small>{hint}</small>}
        {(phase === 'guest' || phase === 'first') && (
          <small>
            {phase === 'guest' ? '登录' : '开始'}后使用浏览器环境指纹核算额度
            <br />
            共用浏览器可能共享额度
          </small>
        )}
      </section>
    </div>
  )
}

/** 余额一律来自宿主，上传和查额期间不显示旧余额。刷新只查额度，不能恢复未知结果。 */
export function QuotaMeter({
  quota,
  refresh
}: {
  quota?: RecognitionAccessState['quota']
  refresh?: () => void
}) {
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const [expanded, setExpanded] = useState(false)
  // 鼠标悬停时焦点可能在面板外，先关闭说明，避免同一个 Esc 把面板也收起。
  useEffect(() => {
    if (!expanded) return
    function dismiss(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.isComposing) return
      event.stopPropagation()
      setExpanded(false)
    }
    // 键盘焦点已转到其他控件时，不能继续拦截那个控件的 Esc。
    function focusChanged(event: FocusEvent) {
      if (event.target !== trigger.current) setExpanded(false)
    }
    document.addEventListener('focusin', focusChanged, true)
    document.addEventListener('keydown', dismiss, true)
    return () => {
      document.removeEventListener('focusin', focusChanged, true)
      document.removeEventListener('keydown', dismiss, true)
    }
  }, [expanded])
  return (
    <div className={styles.meter}>
      <span aria-live='polite'>
        {quota ? (
          <>
            今日剩余 <strong>{quota.remaining}</strong> / {quota.limit} 张
          </>
        ) : (
          '可用张数待更新'
        )}
      </span>
      {refresh && (
        <button type='button' className={styles.link} onClick={() => refresh()}>
          刷新额度
        </button>
      )}
      <div className={styles.help} onMouseLeave={() => setExpanded(false)}>
        <button
          type='button'
          ref={trigger}
          aria-label='额度说明'
          aria-describedby={id}
          onFocus={() => setExpanded(true)}
          onMouseEnter={() => setExpanded(true)}
          onClick={() => setExpanded(true)}
          onBlur={() => setExpanded(false)}
        >
          <svg
            width='17'
            height='17'
            viewBox='0 0 24 24'
            fill='none'
            stroke='currentColor'
            strokeWidth='2'
            strokeLinecap='round'
            aria-hidden='true'
          >
            <circle cx='12' cy='12' r='9.5' />
            <path d='M9 9a3 3 0 1 1 4.5 2.6Q12 12.4 12 14m0 3h.01' />
          </svg>
        </button>
        <div id={id} role='tooltip' hidden={!expanded}>
          账号和浏览器每天各限 {quota?.limit ?? 30}{' '}
          张，显示两者中较小的可用张数。转换中暂占额度，整谱成功后按张扣减，失败不扣。北京时间次日
          0 点刷新。
        </div>
      </div>
    </div>
  )
}
