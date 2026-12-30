import { useState, useRef, useEffect, type ReactNode } from 'react'
import type { AudioJob } from '@liuxianmao/lxm-editor'
import type { useAudioSession } from './use-audio-session'
import { Icon, WelcomeArt, RecognitionArt, UploadArt } from './art'
import {
  Confirm,
  Dialog,
  Settings,
  Preferences,
  type Question,
  type Ask
} from './controls'
import {
  estimate,
  interval,
  pendingIssues,
  resultWarnings,
  issueBar,
  time,
  titleOf,
  measureAt
} from './view'
import { Preview } from './Preview'
import styles from './audio.module.scss'

export type AudioHost = ReturnType<typeof useAudioSession> & {
  userId?: string
  login: () => void
}
type FileResult = NonNullable<ReturnType<AudioHost['session']['getFile']>>
type Props = {
  host: AudioHost
  id?: string
  visible: boolean
  change: (audio: boolean) => void
  close: () => void
  preview: boolean
  setPreview: (open: boolean) => void
  add: (file: FileResult, trigger: HTMLElement) => void
}

export function Modes({
  audio,
  change
}: {
  audio: boolean
  change: Props['change']
}) {
  const switcher = (
    <div className='switcher' role='group' aria-label='识谱方式'>
      <button aria-pressed={!audio} onClick={() => change(false)}>
        图片识谱
      </button>
      <button aria-pressed={audio} onClick={() => change(true)}>
        听歌扒谱
      </button>
    </div>
  )
  return audio ? switcher : <div className={styles.audio}>{switcher}</div>
}
function recordStatus(job: AudioJob) {
  if (job.expired) return '已过期'
  if (job.status === 'succeeded') return `已出谱 · ${interval(job.range)}`
  if (job.status === 'failed' || job.status === 'timed_out')
    return `${job.status === 'failed' ? '识别失败' : '已超时'} · 未扣额`
  return (
    job.stages?.find((s) => s.id === (job.stage ?? 'queued'))?.label ??
    '正在扒谱'
  )
}
const dateLabel = (stamp: string) =>
  new Date(stamp).toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit'
  })
function Jobs({
  host: { state: s, session },
  ask,
  close,
  leave
}: {
  host: AudioHost
  ask: Ask
  close: () => void
  leave: (run: () => void) => void
}) {
  const working = s.status === 'busy' || s.status === 'offline'
  const jobs = s.jobs.filter((job) => job.jobId !== s.job?.jobId)
  return (
    <Dialog title='任务记录' kind='jobs' close={close}>
      <small>本账号最近 7 天的扒谱任务</small>
      <section className='records'>
        {s.job && (
          <div className='record current'>
            <b>{dateLabel(s.job.createdAt)} · 本页</b>
            <span aria-live='polite'>
              {s.status === 'offline' ? '暂时查不到进度' : recordStatus(s.job)}
            </span>
            <button className='link' onClick={close}>
              返回当前任务
            </button>
          </div>
        )}
        {jobs.map((job) => (
          <div className='record' key={job.jobId}>
            <button
              disabled={working}
              onClick={() =>
                leave(() => {
                  close()
                  void session.open(job.jobId)
                })
              }
            >
              <b>{dateLabel(job.createdAt)}</b>
              <span>{recordStatus(job)}</span>
              <span>
                {job.status === 'succeeded' && !job.expired
                  ? '取回曲谱'
                  : '查看详情'}
              </span>
            </button>
            {job.billing !== 'reserved' && (
              <button
                className='link'
                aria-label={`删除 ${dateLabel(job.createdAt)} 的记录`}
                onClick={() =>
                  ask({
                    title: '删除任务记录？',
                    body: (
                      <p>
                        删除后无法再取回结果，不退还已用额度。下载到本机的文件不受影响。
                      </p>
                    ),
                    ok: '删除',
                    danger: true,
                    run: () => void session.remove(job.jobId, 'finished')
                  })
                }
              >
                删除
              </button>
            )}
          </div>
        ))}
        {!s.job && !jobs.length && <p>最近 7 天没有任务记录。</p>}
        {s.nextCursor && (
          <button
            className='link'
            onClick={() => void session.refresh(s.nextCursor!)}
          >
            查看更多
          </button>
        )}
      </section>
      <small>任务结束后会清理原音。取回曲谱后，可重新选择原文件对听。</small>
      {working && <p className='amber'>当前任务结束后，可查看其他任务。</p>}
      {s.error && <p role='alert'>{s.error}</p>}
    </Dialog>
  )
}

const messages = {
  expired: [
    '已过期',
    '曲谱生成后 24 小时内可下载。已下载到本机的曲谱仍可打开。',
    'M0-9V0L7 4'
  ],
  failed: [
    '识别失败',
    '本次未扣额。换一段旋律更清晰的音频，再试一次吧。',
    'M0-8V2M0 8v.2'
  ],
  cancelled: [
    '已取消扒谱',
    '请以任务记录和最新额度为准。',
    'M-6-6 6 6M6-6-6 6'
  ],
  offline: [
    '暂时查不到进度',
    '断网不会取消已受理的任务。联网后可重新查询，无需再次上传。',
    'M-10-3Q0-12 10-3M-6 2Q0-3 6 2M0 7v.2'
  ]
}
function Notice({
  status,
  job
}: {
  status: keyof typeof messages
  job?: AudioJob
}) {
  const [title, description, path] = messages[status]
  return (
    <div className='welcome notice'>
      <svg viewBox='0 0 200 124' aria-hidden='true'>
        <ellipse
          cx='100'
          cy='65'
          rx='88'
          ry='48'
          fill='#f2f6ff'
          stroke='none'
        />
        <g stroke='#a9c2fa'>
          {Array.from({ length: 25 }, (_, i) => {
            const h = [8, 18, 32, 52, 27, 16][i % 6]!
            return <path key={i} d={`M${16 + i * 7} ${64 - h / 2}v${h}`} />
          })}
        </g>
        <g transform='rotate(-9 98 64)'>
          <rect
            x='63'
            y='18'
            width='68'
            height='84'
            rx='8'
            fill='#d8e5ff'
            stroke='none'
          />
          <rect
            x='69'
            y='13'
            width='68'
            height='84'
            rx='8'
            fill='white'
            stroke='#7398ed'
          />
          {Array.from({ length: 6 }, (_, i) => (
            <path
              key={i}
              stroke='#bacff9'
              strokeWidth='1.3'
              d={`M80 ${34 + 9 * i}h46`}
            />
          ))}
          <path d='M92 62V40l23-5v22M92 46l23-5' strokeWidth='3' />
          <g fill='currentColor'>
            <ellipse cx='88' cy='63' rx='5' ry='3.5' />
            <ellipse cx='111' cy='58' rx='5' ry='3.5' />
          </g>
        </g>
        <g transform='translate(133 86)' stroke='white' strokeWidth='3'>
          <circle
            r='19'
            fill={status === 'failed' ? '#b86213' : 'currentColor'}
          />
          <path d={path} />
        </g>
      </svg>
      <h2>
        {job?.status === 'timed_out'
          ? '扒谱超时'
          : job?.errorCode === 'AUDIO_INCOMPLETE'
            ? '没听清主旋律'
            : title}
      </h2>
      <p>{description}</p>
    </div>
  )
}

function Segments({
  host: { state: s },
  preview,
  jump
}: {
  host: AudioHost
  preview: boolean
  jump: (measure: number, id?: string) => void
}) {
  const pending = pendingIssues(s)
  const active = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    active.current?.scrollIntoView({ block: 'nearest' })
  }, [s.measure, preview])
  const analysis = s.result!.analysis
  const ms = (frame: number) =>
    Math.round((frame * 1000) / analysis.source.sampleRate)
  const bar = s.bars[s.measure - 1]
  return (
    <section className='segments'>
      <div className='row'>
        <h3>歌曲段落</h3>
        {pending.length ? (
          <button
            className='link'
            onClick={() => jump(issueBar(s, pending[0]!), pending[0]!.id)}
          >
            待校 {pending.length} 处
          </button>
        ) : (
          <small className='success'>已校对</small>
        )}
      </div>
      <div className='playlist'>
        {analysis.sections.map((section, i) => {
          const range = {
            startMs: ms(section.startFrame),
            endMs: ms(section.endFrame)
          }
          const selected = !!(
            preview &&
            bar &&
            bar.startMs >= range.startMs &&
            bar.startMs < range.endMs
          )
          return (
            <button
              ref={selected ? active : undefined}
              key={section.id}
              aria-pressed={selected}
              onClick={() => jump(measureAt(s.bars, range.startMs))}
            >
              {selected ? (
                <Icon name='wave' />
              ) : (
                <i>{String(i + 1).padStart(2, '0')}</i>
              )}
              <span>
                {section.label}
                {pending.some(
                  (q) =>
                    q.startFrame >= section.startFrame &&
                    q.startFrame < section.endFrame
                ) && <em title='有待校音符' />}
              </span>
              <small>{interval(range)}</small>
            </button>
          )
        })}
      </div>
    </section>
  )
}

export function AudioWorkspace({
  host,
  id,
  visible,
  change,
  close,
  preview,
  setPreview,
  add
}: Props) {
  const { state: s, session } = host
  const { file, job, status, quota, policy, settings, result } = s
  const [tools, setTools] = useState<'settings' | 'jobs'>()
  const [question, setQuestion] = useState<Question>()
  const [selected, setSelected] = useState<string>()
  const input = useRef<HTMLInputElement>(null)
  const jobsRef = useRef<HTMLButtonElement>(null)
  const ask: Ask = (q) => {
    session.stop()
    setQuestion(q)
  }
  const guest = status === 'guest'
  const cost = estimate(s.range, s.durationMs)
  const remaining = quota?.remainingSeconds ?? 0
  const setup = status === 'pick' && !!file
  const blocked =
    !cost ||
    !policy?.canSubmit ||
    cost > remaining ||
    s.jobs.some((item) => item.billing === 'reserved')
  const title = titleOf(s)
  const fragment = s.range.startMs !== 0 || s.range.endMs !== s.durationMs
  const jump = (measure: number, issue?: string) => {
    // 切节不能把上一个疑点的试听带到另一节，也不能连带丢弃编配草稿。
    if (s.candidate) session.discard()
    setSelected(issue)
    setPreview(true)
    session.seek(measure)
  }
  const leave = (run: () => void) => {
    if (status === 'ready' || setup)
      ask({
        title: '离开当前任务？',
        body: (
          <p>
            本页的设置和手改将丢失。请先下载需要保留的曲谱。已生成的基础谱在有效期内仍可取回。
          </p>
        ),
        ok: '继续',
        run: () => {
          setPreview(false)
          run()
        }
      })
    else run()
  }
  const reset = () => leave(() => session.reset())
  // 订阅可能在弹窗内结束，旧记录按钮已经卸载时把焦点归还给新位置的同一入口。
  const closeTools = () => {
    if (tools === 'jobs')
      requestAnimationFrame(() =>
        jobsRef.current?.focus({ preventScroll: true })
      )
    setTools(undefined)
  }
  const jobs = (
    <button
      ref={jobsRef}
      className='link'
      aria-haspopup='dialog'
      onClick={() => {
        session.stop()
        setTools('jobs')
        void session.refresh()
      }}
    >
      <Icon name='clock' />
      任务记录
    </button>
  )
  const track = (
    <div className='cluster track'>
      <div className='cover'>
        <Icon name='wave' />
      </div>
      <div>
        <h2 title={title}>{title}</h2>
        <small>
          MP3 ·{' '}
          {file
            ? `${time(s.durationMs)} · ${Number((file.size / 1048576).toFixed(2))} MiB`
            : job && interval(job.range)}
        </small>
      </div>
      {setup && (
        <button className='link' onClick={reset}>
          换一首
        </button>
      )}
    </div>
  )
  let body: ReactNode, actions: ReactNode
  if (guest || (status === 'pick' && !file)) {
    body = (
      <>
        <div className='welcome'>
          <WelcomeArt />
          <h2>把旋律变成吉他谱</h2>
          <p>选一首歌或一段旋律，生成能试听、能修改的六线谱。</p>
          {guest ? (
            <button className='primary' onClick={host.login}>
              登录后体验
            </button>
          ) : (
            <button
              className='primary'
              disabled={!policy}
              onClick={() => input.current?.click()}
            >
              选择 MP3
            </button>
          )}
          <small>
            每次 1 首，最长 {policy ? policy.maxDurationSeconds / 60 : 10}{' '}
            分钟、最大 {policy ? policy.maxAudioBytes / 1048576 : 30}{' '}
            MiB。选片段也检查整个文件。
          </small>
        </div>
        {quota && (
          <section className='stack'>
            <b>今日可用 {remaining} 秒</b>
            <small>
              每账号每天 {quota.limitSeconds} 秒，北京时间零点重置。
            </small>
          </section>
        )}
      </>
    )
    if (!guest && !policy && s.error)
      actions = (
        <button className='secondary' onClick={() => void session.refresh()}>
          重新查询
        </button>
      )
  } else if (setup) {
    body = (
      <div className='setup'>
        {track}
        <Preferences
          settings={settings}
          change={(next) => session.setSettings(next)}
          ask={ask}
        />
        <div className='row'>
          <small>
            {fragment ? interval(s.range, true) : '整首'} ·{' '}
            {settings.capo === '自动'
              ? '自动夹位'
              : settings.capo === 0
                ? '不夹'
                : `夹 ${settings.capo} 品`}
          </small>
          <button
            className='link'
            aria-haspopup='dialog'
            onClick={() => setTools('settings')}
          >
            <Icon name='sliders' />
            设置
          </button>
        </div>
      </div>
    )
    actions = (
      <>
        <div className='quota' aria-live='polite'>
          <div className='row'>
            <b>预计预占 {cost} 秒</b>
            <small>今日可用 {remaining} 秒</small>
          </div>
          {cost > remaining && (
            <div className='row'>
              <b className='amber'>还差 {cost - remaining} 秒</b>
              {remaining ? (
                <button
                  className='link'
                  onClick={() =>
                    session.setRange({ startMs: 0, endMs: remaining * 1000 })
                  }
                >
                  选取前 {remaining} 秒
                </button>
              ) : (
                <small>北京时间零点重置</small>
              )}
            </div>
          )}
        </div>
        <button
          className='primary'
          disabled={blocked}
          onClick={async () => {
            // 先刷新说明与余额，失败时绝不使用之前的同意；显示时从当前快照重读，授权不跨弹窗保存。
            if (await session.refresh())
              setQuestion({
                title: '确认上传并扒谱',
                body: null,
                authorize: true,
                ok: '',
                run: () => void session.submit(true)
              })
          }}
        >
          开始扒谱
        </button>
      </>
    )
  } else if (status === 'uploading' || status === 'busy') {
    const uploading = status === 'uploading'
    const step =
      job?.stages?.findIndex((item) => item.id === (job.stage ?? 'queued')) ??
      -1
    const cancel = (
      <button
        className='secondary'
        onClick={() =>
          ask({
            title: uploading ? '取消上传？' : '取消扒谱？',
            body: (
              <p>
                {uploading
                  ? '未受理不占额度。若已受理，以服务器返回的取消结果为准。'
                  : '成功取消后释放预占。如果已经出谱，将保留结果并正常扣额。'}
              </p>
            ),
            ok: '确认取消',
            cancel: '继续扒谱',
            danger: true,
            run: () => {
              if (uploading) session.cancelUpload()
              else if (job) void session.remove(job.jobId, 'active')
            }
          })
        }
      >
        {uploading ? '取消上传' : '取消扒谱'}
      </button>
    )
    body = (
      <>
        {track}
        {uploading ? (
          <section className='sending'>
            <UploadArt />
            <h2>正在上传音频</h2>
            <p>上传完成前，请勿离开页面。</p>
          </section>
        ) : (
          <section className='recognition stack'>
            <h2>正在扒谱</h2>
            <p>
              已预占 {job?.seconds} 秒，今日可用 {remaining} 秒。受理后最多 60
              分钟，可离开页面，稍后在任务记录查看。
            </p>
            {visible && <RecognitionArt />}
            <ol className='steps' aria-live='polite'>
              {job?.stages?.map((item, i) => (
                <li
                  key={item.id}
                  aria-current={i === step ? 'step' : undefined}
                  className={
                    i === step
                      ? 'now'
                      : i < step
                        ? `finished ${i === step - 1 ? 'justDone' : ''}`
                        : ''
                  }
                >
                  <i>{i < step ? <Icon name='check' /> : i + 1}</i>
                  {item.label}
                </li>
              ))}
            </ol>
          </section>
        )}
      </>
    )
    actions = uploading ? (
      cancel
    ) : (
      <div className='progressActions'>
        {cancel}
        {jobs}
      </div>
    )
  } else if (status === 'ready' && job && result) {
    const pending = pendingIssues(s).length
    const locked = !!s.candidate || !!s.draft
    const source = s.bars.length ? result.analysis.source : undefined
    const warnings = resultWarnings(
      result.issues,
      source && settings.chords ? result.analysis.layers.chords : undefined
    )
    if (settings.lyrics) warnings.push('无歌词素材')
    if (settings.tech) warnings.push('无演奏技巧素材')
    body = (
      <>
        <section className='complete'>
          {track}
          <div className='row'>
            <b className='cluster success'>
              <Icon name='check' />
              已完成
            </b>
            <small>剩余 {remaining} 秒</small>
          </div>
          {source &&
            (source.startFrame > 0 || source.endFrame < source.validFrames) && (
              <small className='clipRange'>
                片段 {interval(job.range, true)}
              </small>
            )}
        </section>
        {!!s.bars.length && (
          <Segments host={host} preview={preview} jump={jump} />
        )}
        <section className='stack'>
          {warnings.length > 0 && (
            <small className='amber'>{[...new Set(warnings)].join('；')}</small>
          )}
          <small>
            {job.expiresAt
              ? `取谱截止 ${dateLabel(job.expiresAt)}`
              : '出谱后 24 小时内可取'}
            ，请及时下载。
          </small>
          <div className='row'>
            <button className='link' onClick={reset}>
              <Icon name='plus' />
              另选歌曲
            </button>
            <button
              className='link'
              onClick={() =>
                ask({
                  title: '删除扒谱结果？',
                  body: (
                    <p>
                      本页编配和服务器上的结果将一起删除，已扣额度不退还。已添加到编辑器的曲谱不受影响。
                    </p>
                  ),
                  ok: '确认删除',
                  danger: true,
                  run: () => void session.remove(job.jobId, 'finished')
                })
              }
            >
              删除结果
            </button>
          </div>
        </section>
      </>
    )
    actions = (
      <>
        {locked && (
          <small>
            {s.candidate
              ? '试听候选音中，确认后才会写入曲谱。'
              : '请先应用或放弃编配预览。'}
          </small>
        )}
        {!preview && (
          <button
            data-do='review'
            className='secondary'
            disabled={!s.bars.length}
            onClick={() => {
              const first = pendingIssues(s)[0]
              jump(first ? issueBar(s, first) : s.measure, first?.id)
            }}
          >
            预览与校对
          </button>
        )}
        <div className='delivery'>
          <button
            className='primary'
            disabled={locked}
            onClick={(e) => {
              const trigger = e.currentTarget
              ask({
                title: '添加到编辑器',
                body: (
                  <p>
                    将打开《{title}
                    》，替换当前曲谱并清空本次编辑历史。新谱仍需导出保存。
                    {pending ? `还有 ${pending} 处建议校对。` : ''}
                  </p>
                ),
                ok: '继续',
                cancel: '保留当前谱',
                run: () => {
                  const next = session.getFile()
                  if (next) add(next, trigger)
                }
              })
            }}
          >
            添加到编辑器
          </button>
          <button
            className='secondary'
            disabled={locked}
            onClick={() =>
              pending
                ? ask({
                    title: '下载当前曲谱？',
                    body: (
                      <p>
                        《{title}》仍有 {pending}{' '}
                        处待校音符。曲谱可继续在编辑器中修改。下载不会更换原谱或再次扣额。
                      </p>
                    ),
                    ok: '下载 .lxm',
                    cancel: '返回校对',
                    run: () => session.download()
                  })
                : session.download()
            }
          >
            <Icon name='download' />
            下载 .lxm
          </button>
        </div>
      </>
    )
  } else if (status === 'offline') {
    body = (
      <>
        {track}
        <Notice status='offline' />
      </>
    )
    actions = (
      <button className='primary' onClick={() => void session.retry()}>
        重新查询进度
      </button>
    )
  } else if (
    status === 'failed' ||
    status === 'expired' ||
    status === 'cancelled'
  ) {
    body = <Notice status={status} job={job} />
    actions = (
      <button className='primary' onClick={reset}>
        重新选歌
      </button>
    )
  }
  return (
    <div className={styles.audio} data-audio=''>
      <aside
        className='panel'
        data-audio-panel
        id={id}
        hidden={!visible}
        aria-label='AI 识谱'
        onKeyDown={(e) => {
          if (e.key === 'Escape' && s.playback.mode === 'idle') close()
        }}
      >
        <header>
          <h2 tabIndex={-1}>AI 识谱</h2>
          {!guest && status !== 'uploading' && status !== 'busy' && jobs}
        </header>
        <Modes audio change={change} />
        <div
          className={`content ${s.bars.length && (result?.analysis.sections.length ?? 0) > 4 ? 'longTrack' : ''}`}
          key={status}
        >
          {s.error && (
            <div role='alert' className='inset yellow'>
              {s.error}
            </div>
          )}
          {body}
          {status === 'pick' && policy && !policy.canSubmit && (
            <p className='amber'>听歌扒谱暂未开放，仍可从任务记录取谱。</p>
          )}
        </div>
        <footer className='actions'>{actions}</footer>
      </aside>
      <input
        type='file'
        accept='.mp3,audio/mpeg'
        hidden
        ref={input}
        onChange={(e) => {
          const selected = e.target.files?.[0]
          e.target.value = ''
          if (selected) void session.pick(selected)
        }}
      />
      {preview && s.document && result && (
        <Preview
          host={host}
          ask={ask}
          jump={jump}
          selected={selected}
          exit={() => setPreview(false)}
          relink={() => input.current?.click()}
        />
      )}
      {tools === 'jobs' && (
        <Jobs host={host} ask={ask} close={closeTools} leave={leave} />
      )}
      {tools === 'settings' && (
        <Settings
          state={s}
          close={closeTools}
          save={(range, capo) => {
            session.setRange(range)
            session.setSettings({ ...settings, capo })
            closeTools()
          }}
        />
      )}
      {question && !question.authorize && (
        <Confirm question={question} close={() => setQuestion(undefined)} />
      )}
      {question?.authorize && setup && !blocked && (
        <Confirm
          key={`${policy?.notice}:${file?.name}:${interval(s.range, true)}`}
          close={() => setQuestion(undefined)}
          question={{
            ...question,
            ok: `确认并预占 ${cost} 秒`,
            cancel: '返回修改',
            body: (
              <>
                <p>
                  《{title}》 {interval(s.range, true)}
                  <br />
                  预计预占 <b>{cost} 秒</b>，今日可用 {remaining} 秒。
                </p>
                <div className='inset'>{policy?.notice}</div>
                <p>生成内容仅为偏好，不会开启 AI 听写。</p>
                <p>
                  原调基础谱和分析同时可取时扣一次。指定指法无解或缺少可选内容也会扣额，可取基础谱、免费换指法。失败、超时或发布前成功取消会释放预占。
                </p>
              </>
            )
          }}
        />
      )}
    </div>
  )
}
