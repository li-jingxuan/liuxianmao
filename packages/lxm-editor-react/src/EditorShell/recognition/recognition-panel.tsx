'use client'

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore
} from 'react'
import { useStore } from 'zustand'
import { Button } from 'antd'
import { ChevronLeft, GripVertical, ImagePlus, Plus } from 'lucide-react'
import { useEditorSessionStore } from '../../stores/editor-store'
import { ScoreFileDialog } from '../output/ScoreFileDialog'
import type { useScoreFileFlow } from '../output/use-score-file-flow'
import { captureEditorVersion } from '../session/editor-session-version'
import { AccessAction, AccessGate, QuotaMeter, TabArt } from './access'
import { RecognitionIcon } from './RecognitionIcon'
import { RecognitionOutcome } from './RecognitionOutcome'
import {
  maxPages,
  readyQuota,
  type RecognitionBatch,
  type RecognitionPage
} from './batch'
import styles from './recognition.module.scss'

const imageTypes = 'image/png,image/jpeg,image/webp'
const noAccess = () => undefined
const noSubscription = () => noAccess

/** 缩略图跟随文件。换图、移除或重建编辑区时释放旧 URL，原文件仍由批次持有。 */
function Thumbnail({ file }: { file: File }) {
  const image = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const url = URL.createObjectURL(file)
    image.current!.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])
  return <img ref={image} draggable={false} alt='' />
}

/** 展开后不能在失焦时收起，否则鼠标按下到松开之间，下一页的换图按钮会移位。 */
function Reason({ number, text }: { number: number; text: string }) {
  const id = useId()
  const [expanded, setExpanded] = useState(false)
  const pinned = useRef(false)
  return (
    <>
      <button
        type='button'
        aria-label={`查看第 ${number} 页失败原因`}
        className={styles.issue}
        aria-controls={id}
        aria-expanded={expanded}
        onMouseEnter={() => setExpanded(true)}
        onFocus={() => setExpanded(true)}
        onClick={() => {
          pinned.current = !pinned.current
          setExpanded(pinned.current)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && expanded) {
            event.stopPropagation()
            pinned.current = false
            setExpanded(false)
          }
        }}
      >
        !
      </button>
      <p className={styles.reason} id={id} hidden={!expanded}>
        {text}
      </p>
    </>
  )
}

/** 后页可能先完成，进度只统计已识别的页数，失败页和重复的合谱事件都不能推进进度。 */
function Progress({ pages }: { pages: RecognitionPage[] }) {
  const done = pages.filter((page) => page.status === '已识别，待合谱').length
  return (
    <section className={styles.band} role='status'>
      <h2>
        <RecognitionIcon />
        {done === pages.length ? '正在合成整谱' : 'AI 正在识谱'}
      </h2>
      <p>
        已识别 {done} / {pages.length} 页
      </p>
      <div aria-hidden='true'>
        {pages.map((page, index) => (
          <i key={page.id} data-done={index < done} />
        ))}
      </div>
    </section>
  )
}

function SortHandle({
  number,
  count,
  move
}: {
  number: number
  count: number
  move: (step: number) => void
}) {
  const [expanded, setExpanded] = useState(false)
  const shift = (step: number) => {
    setExpanded(false)
    move(step)
  }
  return (
    <>
      <button
        type='button'
        data-sort
        className={styles.grip}
        aria-label={`调整第 ${number} 页顺序`}
        aria-expanded={expanded}
        title='拖动谱页或按 ↑ ↓ 排序'
        onClick={() => setExpanded(!expanded)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
            event.preventDefault()
            shift(event.key === 'ArrowUp' ? -1 : 1)
          } else if (event.key === 'Escape' && expanded) {
            event.stopPropagation()
            setExpanded(false)
          }
        }}
      >
        <GripVertical size={15} />
      </button>
      {expanded && (
        <div className={styles.moves}>
          <button
            type='button'
            disabled={number === 1}
            onClick={() => shift(-1)}
          >
            上移
          </button>
          <button
            type='button'
            disabled={number === count}
            onClick={() => shift(1)}
          >
            下移
          </button>
        </div>
      )}
    </>
  )
}

/** 确认状态只属于本次在途转换。等确认时若先收到终态，按钮与对话框一同卸载，
 * 避免下一批继承旧确认。按 Escape 或选择继续时只关闭弹窗，不触碰原请求。 */
function CancelConversion({ batch }: { batch: RecognitionBatch }) {
  const trigger = useRef<HTMLButtonElement>(null)
  const [confirming, setConfirming] = useState(false)
  const stay = () => {
    setConfirming(false)
    requestAnimationFrame(() =>
      requestAnimationFrame(() => trigger.current?.focus())
    )
  }
  return (
    <>
      <button
        type='button'
        ref={trigger}
        aria-haspopup='dialog'
        className={styles.secondary}
        onClick={() => setConfirming(true)}
      >
        取消转换
      </button>
      {confirming && (
        <ScoreFileDialog title='取消本次转换？' onClose={stay}>
          <p>
            取消将中断本次转换，当前页面会保留原图和顺序。若曲谱已生成，重新转换成功会再次扣减额度。
          </p>
          <div className={styles.dialogActions}>
            <Button data-initial-focus onClick={stay}>
              继续转换
            </Button>
            <Button danger onClick={batch.cancelConversion}>
              确认取消
            </Button>
          </div>
        </ScoreFileDialog>
      )}
    </>
  )
}

interface PanelProps {
  modes?: React.ReactNode
  id: string
  open: boolean
  batch: RecognitionBatch
  onClose: () => void
  onPreview: ReturnType<typeof useScoreFileFlow>['openRecognizedScore']
}

export function RecognitionPanel({
  modes,
  id,
  open,
  batch,
  onClose,
  onPreview
}: PanelProps) {
  const session = useEditorSessionStore()
  const { pages, phase, skipped, notice, fetching, result } = useStore(
    batch.store
  )
  // 登录、查额由宿主独立推送，不重建当前批次。未接入的宿主没有订阅和额度限制。
  const { access } = batch
  const state = useSyncExternalStore(
    access?.subscribe ?? noSubscription,
    access?.getState ?? noAccess,
    access?.getState ?? noAccess
  )
  const quota = state && readyQuota(state)
  const canSelect = !access || !!quota
  const editing = phase === 'draft' || phase === 'adjust'
  const running = phase === 'running'
  // 在途批次仍可取消，已发布整谱始终可取件。刷新时留在原列表，移除文件控件并暂停提交。
  const gate =
    state && !quota
      ? state.phase === 'ready'
        ? 'error'
        : state.phase
      : undefined
  const showGate = !running && !result && !(gate === 'checking' && pages.length)
  const recoverAccess =
    result && gate && gate !== 'checking' && gate !== 'loading'
  const exhausted = quota?.remaining === 0
  const insufficient =
    !!quota && pages.length > quota.remaining && !result && !running
  const failed = phase === 'repair' || phase === 'failed'
  const canRefresh =
    !running && quota && (exhausted || insufficient || phase === 'unknown')
  const issues = pages.flatMap((page, i) =>
    page.reason ? [`第 ${i + 1} 页`] : []
  )
  const selectable = useRef<HTMLInputElement>(null)
  const replacement = useRef<HTMLInputElement>(null)
  const target = useRef<number | undefined>(undefined)
  const drag = useRef<number | undefined>(undefined)
  const [over, setOver] = useState<number>()
  const [discard, setDiscard] = useState(false)
  const list = useRef<HTMLOListElement>(null)
  const pick = useRef<HTMLButtonElement>(null)
  const send = useRef<HTMLButtonElement>(null)
  const discardButton = useRef<HTMLButtonElement>(null)
  const reply = useRef<HTMLDivElement>(null)
  const preview = useRef(onPreview)
  useLayoutEffect(() => {
    preview.current = onPreview
  }, [onPreview])
  // 取件期间可能切换历史、开始试听或换谱。只在原面板仍可用时打开预览，再由文件流程核对版本。
  function openScore(trigger: HTMLButtonElement) {
    const version = captureEditorVersion(session.getState())
    void batch.retrieve('open', (name, bytes) => {
      if (trigger.isConnected && !trigger.closest('[hidden],[inert]'))
        preview.current(name, bytes, version, trigger)
    })
  }

  useEffect(() => {
    if (!open || editing || running) return
    reply.current?.scrollIntoView({ block: 'nearest' })
    if (
      document.activeElement === send.current ||
      (document.activeElement === document.body && phase === 'repair')
    ) {
      const next =
        phase === 'repair'
          ? list.current?.querySelector('button')
          : reply.current?.querySelector('button')
      next?.focus()
    }
  }, [phase, open, editing, running, canSelect])

  // 模态消失后浮层协调器需要一帧解除 inert，再把焦点还给面板内的按钮。
  function closeDiscard(clear: boolean) {
    setDiscard(false)
    if (clear) batch.reset()
    requestAnimationFrame(() =>
      requestAnimationFrame(() =>
        (clear ? pick : discardButton).current?.focus()
      )
    )
  }
  function adjust() {
    batch.adjust()
    requestAnimationFrame(() => list.current?.querySelector('button')?.focus())
  }
  function move(from: number, to: number) {
    if (!pages[to]) return
    batch.edit(from, to)
    requestAnimationFrame(() =>
      list.current?.children[to]
        ?.querySelector<HTMLElement>('[data-sort]')
        ?.focus()
    )
  }
  function row(page: RecognitionPage, index: number) {
    const number = index + 1
    const sortable = editing && pages.length > 1
    const repair = !!page.reason && !running && canSelect
    const remove = editing && (
      <button
        type='button'
        aria-label={`移除，第 ${number} 页`}
        onClick={() => {
          batch.edit(index)
          requestAnimationFrame(() =>
            (list.current?.querySelector('button') ?? pick.current)?.focus()
          )
        }}
      >
        移除
      </button>
    )
    return (
      <li
        key={page.id}
        draggable={sortable}
        data-over={over === index || undefined}
        data-state={page.status}
        onDragStart={(event) => {
          drag.current = index
          event.dataTransfer.setData('text/plain', String(number))
          event.dataTransfer.effectAllowed = 'move'
        }}
        onDragOver={(event) => {
          if (drag.current !== undefined) {
            event.preventDefault()
            setOver(index)
          }
        }}
        onDragEnd={() => {
          drag.current = undefined
          setOver(undefined)
        }}
        onDrop={(event) => {
          event.preventDefault()
          if (drag.current !== undefined) move(drag.current, index)
          drag.current = undefined
          setOver(undefined)
        }}
      >
        {sortable && (
          <SortHandle
            number={number}
            count={pages.length}
            move={(step) => move(index, index + step)}
          />
        )}
        <Thumbnail file={page.file} />
        <div className={access ? styles.pageInfo : undefined}>
          <div className={styles.meta}>
            <b>第 {number} 页</b>
            {!result && page.status && <small>{page.status}</small>}
          </div>
          <span className={styles.filename} title={page.file.name}>
            {page.file.name}
          </span>
        </div>
        {repair ? (
          <>
            <Reason number={number} text={page.reason!} />
            <div className={styles.repair}>
              {remove}
              <button
                type='button'
                data-replace
                aria-label={`替换图片，第 ${number} 页`}
                onClick={() => {
                  target.current = page.id
                  replacement.current?.click()
                }}
              >
                替换图片
              </button>
            </div>
          </>
        ) : (
          remove
        )}
        {result && (
          <button
            type='button'
            className={styles.link}
            aria-label={`下载整谱，第 ${number} 页入口`}
            disabled={!!fetching}
            onClick={() => void batch.retrieve('file')}
          >
            下载整谱
          </button>
        )}
      </li>
    )
  }
  function actionLabel() {
    if (result) return '新转换任务'
    if (exhausted) return '今日次数已用完'
    if (phase === 'repair') return `重新提交完整 ${pages.length} 页`
    if (phase === 'expired') return '重新提交图片'
    if (phase === 'failed') return '重试转换'
    if (phase === 'unknown') return '重新转换'
    return pages.length ? `提交 ${pages.length} 页识谱` : '提交识谱'
  }

  function usage() {
    if (running) return `转换成功后扣 ${pages.length} 张`
    if (result)
      return exhausted
        ? '今日可用次数已用完，次日 0 点刷新。仍可下载或打开本次结果。'
        : undefined
    if (exhausted) return '今日可用次数已用完，次日 0 点刷新'
    if (insufficient && quota)
      return `本批需要 ${pages.length} 张，当前还可转换 ${quota.remaining} 张。`
    if (pages.length && editing)
      return `本批 ${pages.length} 张，成功后扣 ${pages.length} 张`
    if (!pages.length) return '整谱转换成功后按张扣减'
  }

  const hint = access && usage()
  const pageList = (
    <ol ref={list} aria-label='按提交顺序排列的谱页'>
      {pages.map(row)}
    </ol>
  )

  return (
    <aside
      data-recognition-panel
      data-intro={showGate && (gate === 'guest' || gate === 'first')}
      data-dual={!!modes}
      id={id}
      className={styles.panel}
      hidden={!open}
      aria-labelledby={`${id}-title`}
      onKeyDown={(event) => {
        if (
          event.key === 'Escape' &&
          !event.nativeEvent.isComposing &&
          !discard
        ) {
          event.stopPropagation()
          onClose()
        }
      }}
    >
      <header>
        <h2 id={`${id}-title`} tabIndex={-1}>
          <RecognitionIcon size={21} />
          {modes ? 'AI 识谱' : 'AI 图片识谱'}
        </h2>
        <button type='button' aria-label='收起图片识谱' onClick={onClose}>
          <ChevronLeft size={18} />
        </button>
      </header>
      {modes}
      {showGate && gate && access ? (
        <AccessGate
          phase={gate}
          start={access.start}
          notice={phase === 'unknown' ? notice : failed ? '本批未扣额度。' : ''}
        />
      ) : (
        <>
          {/* 切换阶段时从顶部呈现进度或成品，切换历史时保留当前滚动和折叠状态。 */}
          <div className={styles.scroll} key={phase}>
            {result ? (
              <div ref={reply}>
                <RecognitionOutcome
                  result={result}
                  fetching={!!fetching}
                  openScore={openScore}
                  retrieve={batch.retrieve}
                >
                  {pageList}
                </RecognitionOutcome>
              </div>
            ) : (
              <>
                {running ? (
                  <Progress pages={pages} />
                ) : pages.length ? (
                  <div className={styles.listHead}>
                    <strong>谱页顺序</strong>
                    <span>
                      {pages.length} / {maxPages}
                    </span>
                  </div>
                ) : (
                  <div className={styles.upload}>
                    <h2>上传六线谱</h2>
                    <p>
                      选择同一首歌的 1–5 张连续谱页，AI
                      会按你排好的顺序合成一份曲谱。
                    </p>
                  </div>
                )}
                {editing && pages.length > 1 && (
                  <p className={styles.hint}>
                    拖动谱页排序，或在排序柄上按 ↑ ↓。
                  </p>
                )}
                {pageList}
                {editing && canSelect && (
                  <>
                    <button
                      type='button'
                      ref={pick}
                      className={pages.length ? styles.pick : styles.empty}
                      disabled={pages.length >= maxPages}
                      onClick={() => selectable.current?.click()}
                    >
                      {pages.length ? (
                        <>
                          <Plus size={14} aria-hidden />
                          添加图片
                        </>
                      ) : (
                        <>
                          <TabArt className={styles.thumb} />
                          <span>
                            <ImagePlus size={17} aria-hidden />
                            选择图片
                          </span>
                        </>
                      )}
                    </button>
                    <small>静态 PNG、JPEG、WebP · 每张 ≤ 10 MiB</small>
                  </>
                )}
                {canSelect && (editing || phase === 'repair') && (
                  <>
                    <input
                      type='file'
                      hidden
                      multiple
                      ref={selectable}
                      accept={imageTypes}
                      aria-label='选择谱页图片'
                      onChange={(event) => {
                        batch.select(Array.from(event.target.files ?? []))
                        event.target.value = ''
                      }}
                    />
                    <input
                      type='file'
                      hidden
                      ref={replacement}
                      accept={imageTypes}
                      aria-label='选择替换图片'
                      onChange={(event) => {
                        batch.select(
                          Array.from(event.target.files ?? []),
                          target.current
                        )
                        event.target.value = ''
                        requestAnimationFrame(() =>
                          (
                            list.current?.querySelector<HTMLButtonElement>(
                              '[data-replace]'
                            ) ?? send.current
                          )?.focus()
                        )
                      }}
                    />
                  </>
                )}
                <div ref={reply} aria-live='polite' role='log'>
                  {phase === 'repair' && (
                    <div className={styles.reply}>
                      <strong>
                        {issues.length
                          ? `${issues.join('、')}需要处理`
                          : '替换完成，等待重提'}
                      </strong>
                      <p>
                        {issues.length
                          ? '请替换异常页，或返回调整谱页。'
                          : '请按当前顺序重新提交全部图片，核对新图并合成整谱。'}
                      </p>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
          <div className={styles.compose}>
            <div role='status' className={styles.notice}>
              {fetching ? '正在获取整谱…' : !running && notice}
              {access && failed && (
                <p>
                  本批未扣额度。
                  {phase === 'repair'
                    ? '替换后请重新提交整批。'
                    : '可用原图重试。'}
                </p>
              )}
              {hint && (
                <p
                  className={
                    result
                      ? styles.good
                      : exhausted || insufficient
                        ? styles.problem
                        : styles.neutral
                  }
                >
                  {hint}
                </p>
              )}
            </div>
            {!!skipped.length && (
              <details>
                <summary>有 {skipped.length} 张未加入，查看原因</summary>
                <ul>
                  {skipped.map((text, index) => (
                    <li key={index}>{text}</li>
                  ))}
                </ul>
              </details>
            )}
            {!running && !result && phase !== 'draft' && (
              <div className={styles.recovery}>
                {!editing && (
                  <button
                    type='button'
                    className={styles.link}
                    onClick={adjust}
                  >
                    返回调整谱页
                  </button>
                )}
                <button
                  type='button'
                  ref={discardButton}
                  className={styles.link}
                  aria-haspopup='dialog'
                  onClick={() => setDiscard(true)}
                >
                  放弃本批
                </button>
              </div>
            )}
            {access && (
              <QuotaMeter
                quota={running ? undefined : quota}
                used={result?.pageCount}
                refresh={canRefresh ? access.refresh : undefined}
              />
            )}
            {running ? (
              <CancelConversion batch={batch} />
            ) : recoverAccess && access ? (
              <AccessAction phase={gate} start={access.start} />
            ) : (
              <button
                type='button'
                ref={send}
                className={result ? styles.secondary : styles.primary}
                disabled={
                  !pages.length ||
                  !!issues.length ||
                  !canSelect ||
                  exhausted ||
                  insufficient
                }
                onClick={() => {
                  if (result) {
                    batch.reset()
                    requestAnimationFrame(() => pick.current?.focus())
                  } else void batch.submit()
                }}
              >
                {result ? (
                  <Plus size={16} aria-hidden />
                ) : (
                  editing && !exhausted && <RecognitionIcon />
                )}
                {actionLabel()}
              </button>
            )}
          </div>
        </>
      )}
      {discard && (
        <ScoreFileDialog
          title='放弃本批识谱？'
          onClose={() => closeDiscard(false)}
        >
          <p>将清空本批 {pages.length} 张图片。编辑器中的曲谱会保留。</p>
          <div className={styles.dialogActions}>
            <Button data-initial-focus onClick={() => closeDiscard(false)}>
              取消
            </Button>
            <Button danger onClick={() => closeDiscard(true)}>
              确认放弃
            </Button>
          </div>
        </ScoreFileDialog>
      )}
    </aside>
  )
}
