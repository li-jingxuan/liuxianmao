import { useState, useEffect, useMemo, useRef } from 'react'
import {
  buildLayout,
  buildScoreScene,
  getMeasureContentBottom,
  translateChordBlock,
  translateNumbered,
  translateNumberedMark,
  type ILXMSystemLayout,
  audioNumberedToken
} from '@liuxianmao/lxm-editor'
import { SceneItems } from '../score/ScoreMusicLayer'
import { useMusicTextMetrics } from '../score/music-text-metrics'
import type { AudioHost } from './AudioWorkspace'
import { Preferences, type Ask } from './controls'
import { Icon } from './art'
import {
  time,
  titleOf,
  interval,
  issueBar,
  pendingIssues,
  groupStart
} from './view'

type Props = {
  host: AudioHost
  ask: Ask
  selected?: string
  jump: (bar: number, id?: string) => void
  exit: () => void
  relink: () => void
}

/** 仅给听歌预览生成绘图副本。保留正式排版的横向拍点、跨节连线和弦品坐标；
 * 按实际墨迹自下而上叠放 TAB、简谱、和弦图，避免八度点、减时线或转位图被遮挡。
 * 副本只供绘制与整节定位，编辑命中、试听和文件序列化始终使用原始数据。 */
function previewRow(row: ILXMSystemLayout) {
  const numbers = [
    ...row.measures.flatMap((m) => m.numberedNotation ?? []),
    ...(row.numberedMarks ?? [])
  ]
  if (!numbers.length) return row
  const tabTop = Math.min(
    ...row.measures.map((m) => m.strings[0]!.y1 - 10),
    ...row.techniques.map((t) => t.visualBounds.y)
  )
  const dy =
    tabTop - 4 - Math.max(...numbers.map((n) => n.bounds.y + n.bounds.height))
  const numberTop = Math.min(...numbers.map((n) => n.bounds.y)) + dy
  const chords = row.measures.flatMap((m) => m.chordSymbols ?? [])
  const chordDy = chords.length
    ? Math.min(
        0,
        numberTop -
          6 -
          Math.max(...chords.map((c) => c.bounds.y + c.bounds.height))
      )
    : 0
  const y = Math.min(numberTop, ...chords.map((c) => c.bounds.y + chordDy))
  const bottom = Math.max(
    ...row.measures.map(getMeasureContentBottom),
    ...row.techniques.map((t) => t.visualBounds.y + t.visualBounds.height),
    ...row.measures
      .flatMap((m) => m.lyrics ?? [])
      .map((l) => l.bounds.y + l.bounds.height)
  )
  return {
    ...row,
    visualBounds: { x: row.x, width: row.width, y, height: bottom - y + 4 },
    numberedMarks: row.numberedMarks?.map((mark) =>
      translateNumberedMark(mark, dy)
    ),
    measures: row.measures.map((m) => ({
      ...m,
      numberedNotation: m.numberedNotation?.map((n) =>
        translateNumbered(n, dy)
      ),
      chordSymbols: m.chordSymbols?.map((c) =>
        translateChordBlock(c, 0, chordDy)
      )
    }))
  }
}

function Paper({ host: { state: s }, jump }: Pick<Props, 'host' | 'jump'>) {
  const doc = s.document!
  const { metrics } = useMusicTextMetrics(doc, true)
  // 只用当前编配文档排版，绝不把校对暂存写入原谱 store；复用正式图元处理延音、弱起和复杂节奏。
  // 播放游标只移动透明命中框，切换小节不重建整谱 SVG。
  const { layout, scene } = useMemo(() => {
    const base = buildLayout(doc, {
      purpose: 'presentation',
      presentationMeasureLimit: 4,
      systemWidth: 640,
      x: 0,
      y: 0,
      density: 'compact',
      musicTextMetrics: metrics
    })
    const layout = { ...base, systems: base.systems.map(previewRow) }
    return { layout, scene: buildScoreScene(layout) }
  }, [doc, metrics])
  const active = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    active.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [layout, s.measure])
  const pending = pendingIssues(s)
  const flagged = new Set(pending.map((q) => issueBar(s, q)))
  const marked = new Set(
    pending.map((q) => s.bindings.find((b) => b.noteId === q.noteId)?.tabNoteId)
  )
  const score = doc.score
  const track = score.tracks[0]!
  const meter = track.measures[0]!.timeSignature
  const analysis = s.result!.analysis
  // 独立显示原型的曲名、谱头与段落时间；行内仍使用正式排版，以免跨节延音或复杂节奏被拆坏。
  const rows = useMemo(
    () =>
      layout.systems.map((row, index) => ({
        row,
        music: <SceneItems items={scene.systems[index]!.items} />
      })),
    [layout, scene]
  )
  return (
    <div className='paperView'>
      <article className='paper'>
        <h2>{titleOf(s)}</h2>
        <div className='row'>
          <b>
            1 = {score.keySignature} &emsp;{meter.numerator}/{meter.denominator}{' '}
            &emsp;♩ = {score.tempoBpm} &emsp;
            {track.capo ? `Capo ${track.capo}` : ''}
          </b>
          <span>编谱 &emsp;{score.arranger}</span>
        </div>
        {rows.map(({ row, music }) => {
          const first = row.measures[0]!.index
          const last = row.measures.at(-1)!.index
          const startMs = s.bars[first]?.startMs ?? 0
          const endMs = s.bars[last]?.endMs ?? startMs
          const names = analysis.sections.filter(
            (section) =>
              section.startFrame * 1000 < endMs * analysis.source.sampleRate &&
              section.endFrame * 1000 > startMs * analysis.source.sampleRate
          )
          const bounds = row.visualBounds ?? row
          const y = bounds.y - 16
          const height = bounds.height + 18
          return (
            <section key={row.index}>
              <div className='row'>
                <b>{names.map((section) => section.label).join(' / ')}</b>
                <small>{time(startMs)}</small>
              </div>
              <div className='staff'>
                <svg
                  aria-hidden='true'
                  viewBox={`0 ${y} ${layout.width} ${height}`}
                >
                  {music}
                  {row.measures.flatMap((m) =>
                    m.notes
                      .filter((note) => marked.has(note.id))
                      .map((note) => (
                        <rect
                          key={note.id}
                          x={note.x - 9}
                          y={note.y - 9}
                          width='18'
                          height='18'
                          rx='4'
                          fill='#ffaa0055'
                        />
                      ))
                  )}
                </svg>
                {row.measures.map((m) => {
                  const i = m.index
                  const bar = i + 1
                  return (
                    <button
                      key={m.id}
                      ref={bar === s.measure ? active : undefined}
                      aria-pressed={bar === s.measure}
                      aria-label={`第 ${bar} 小节，${time(s.bars[i]?.startMs ?? 0)}`}
                      onClick={() => jump(bar)}
                      style={{
                        left: `${(100 * m.x) / layout.width}%`,
                        top: 0,
                        width: `${(100 * m.width) / layout.width}%`,
                        height: '100%'
                      }}
                    >
                      <span
                        className={`barNum ${flagged.has(bar) ? 'mark' : ''}`}
                      >
                        {bar}
                        {flagged.has(bar) ? ' !' : ''}
                      </span>
                    </button>
                  )
                })}
              </div>
            </section>
          )
        })}
      </article>
    </div>
  )
}

function Player({
  host: { state: s, session },
  ask,
  jump,
  relink
}: Pick<Props, 'host' | 'ask' | 'jump' | 'relink'>) {
  const {
    bars,
    measure,
    playback: { mode, loop, paused, positionMs }
  } = s
  const total = bars.length,
    bar = bars[measure - 1]
  const start = groupStart(measure)
  const groupRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    groupRef.current?.scrollIntoView({ inline: 'nearest', block: 'nearest' })
  }, [start])
  if (!bar) return null
  const full = mode === 'full'
  const blocked = s.candidate ? '请先确认或撤回候选音' : s.arrangement?.conflict
  const linked = !!s.waveform.length
  return (
    <div className={`player ${full ? 'following' : ''}`}>
      <div className='timelineRow'>
        <div className='position'>
          <b>
            第 {measure} 小节 / 共 {total} 小节
          </b>
          <small>
            {full
              ? `${time(positionMs)} / ${time(bars.at(-1)!.endMs)}`
              : interval(bar)}
          </small>
        </div>
        <div
          className={`wave ${total > 10 ? 'detailed' : ''}`}
          role='group'
          aria-label='点击波形定位小节'
        >
          {bars.slice(start, start + 10).map((range, i) => {
            const n = start + i + 1
            const peaks = s.waveform[n - 1]
            // 记录没有可下载的原音；缺原文件只显示有编号的时间轴，绝不绘制示例波形。
            return (
              <button
                key={i}
                aria-pressed={n === measure}
                aria-label={`定位第 ${n} 小节，${time(range.startMs)}`}
                onClick={() => jump(n)}
              >
                {(total > 10 || !peaks) && <span>{n}</span>}
                {peaks && (
                  <svg
                    viewBox='0 0 48 50'
                    preserveAspectRatio='none'
                    aria-hidden='true'
                  >
                    {Array.from({ length: 13 }, (_, j) => {
                      const h =
                        46 *
                        Math.max(
                          ...peaks.slice(
                            Math.floor((j * peaks.length) / 13),
                            Math.floor(((j + 1) * peaks.length) / 13)
                          ),
                          0
                        )
                      return (
                        <path
                          key={j}
                          d={`M${2 + 3.6 * j} ${25 - h / 2}v${h}`}
                        />
                      )
                    })}
                  </svg>
                )}
                <progress
                  aria-hidden='true'
                  value={
                    n === measure ? Math.max(0, positionMs - range.startMs) : 0
                  }
                  max={range.endMs - range.startMs}
                />
              </button>
            )
          })}
        </div>
        <div className='cluster edges' role='group' aria-label='小节导航'>
          <button disabled={measure === 1} onClick={() => jump(1)}>
            首节
          </button>
          <button
            disabled={measure === 1}
            aria-label='上一小节'
            onClick={() => jump(measure - 1)}
          >
            <Icon name='back' />
          </button>
          <button
            disabled={measure === total}
            aria-label='下一小节'
            onClick={() => jump(measure + 1)}
          >
            <Icon name='next' />
          </button>
          <button disabled={measure === total} onClick={() => jump(total)}>
            末节
          </button>
        </div>
      </div>
      <div className='row controls'>
        <div className='cluster transport'>
          <button
            data-do='full'
            title={blocked}
            disabled={!!blocked}
            onClick={() => session.play('full')}
          >
            <Icon name={full && !paused ? 'pause' : 'play'} />
            {full ? (paused ? '继续播放' : '暂停全谱') : '播放全谱'}
          </button>
          <div className='cluster audition' role='group' aria-label='本节对听'>
            {linked ? (
              <button
                aria-pressed={mode === 'source'}
                onClick={() => session.play('source')}
              >
                <Icon name={mode === 'source' ? 'stop' : 'wave'} />
                {mode === 'source' ? '停止' : '听原音'}
              </button>
            ) : (
              <button
                onClick={() =>
                  ask({
                    title: '重新选择同一首原音',
                    body: (
                      <p>
                        使用完整文件摘要核验原音，仅在本机对听，不上传、不扣额。
                      </p>
                    ),
                    ok: '选择 MP3',
                    run: relink
                  })
                }
              >
                <Icon name='folder' />
                重选原音
              </button>
            )}
            <button
              aria-pressed={mode === 'tab'}
              onClick={() => session.play('tab')}
            >
              <Icon name={mode === 'tab' ? 'stop' : 'notes'} />
              {mode === 'tab' ? '停止' : '听吉他谱'}
            </button>
            <button aria-pressed={loop} onClick={() => session.toggleLoop()}>
              <Icon name='loop' />
              循环本节
            </button>
          </div>
        </div>
        <div className='cluster navigation'>
          {total > 10 ? (
            <div className='overview' role='group' aria-label='全曲小节范围'>
              {Array.from({ length: Math.ceil(total / 10) }, (_, i) => {
                const first = i * 10 + 1,
                  last = Math.min(first + 9, total)
                return (
                  <button
                    ref={start === first - 1 ? groupRef : undefined}
                    key={first}
                    aria-pressed={start === first - 1}
                    onClick={() => jump(first)}
                  >
                    {first === last ? last : `${first}–${last}`}
                  </button>
                )
              })}
            </div>
          ) : (
            <small>
              {linked ? '扒谱范围' : '原音待关联'} {interval(s.job!.range)}
            </small>
          )}
        </div>
      </div>
    </div>
  )
}

export function Preview({ host, ask, selected, jump, exit, relink }: Props) {
  const { state: s, session } = host
  const [editing, setEditing] = useState(false)
  const arranging = editing || !!s.draft
  const cfg = s.draft ?? s.settings
  const { analysis, issues } = s.result!
  const { bindings } = s
  const score = s.document!.score
  const track = score.tracks[0]!
  const measure = track.measures[s.measure - 1]!
  const pending = pendingIssues(s)
  const here = issues.filter(
    (q) =>
      q.kind === 'pitch' &&
      bindings.some((b) => b.noteId === q.noteId && b.measure === s.measure)
  )
  const q =
    here.find((q) => q.id === (s.candidate?.issueId ?? selected)) ??
    here.find((q) => !s.confirmed.includes(q.id)) ??
    here[0]
  const binding = q && bindings.find((b) => b.noteId === q.noteId)
  const beat = measure.beats.find((b) =>
    binding ? b.tick === binding.tick : b.notes.length
  )
  const note = beat?.notes[0]
  const source = q && analysis.melody.find((n) => n.noteId === q.noteId)
  const current = source && (s.edits[source.noteId] ?? source.soundingMidi)
  const region = analysis.keyRegions[0]!
  const plan = s.arrangement
  const shift = plan?.delta ?? 0
  const transpose = `${shift > 0 ? '升' : '降'} ${Math.abs(shift)} 个半音`
  const next =
    pending[
      (pending.findIndex((item) => item.id === q?.id) + 1) % pending.length
    ]
  const discard = () => {
    session.discard()
    setEditing(false)
  }
  const check = () => {
    session.stop()
    if (s.draft)
      ask({
        title: '放弃编配预览？',
        body: <p>返回校对会放弃未应用的编配。也可以取消后先应用编配。</p>,
        ok: '放弃预览',
        run: discard
      })
    else setEditing(false)
  }
  useEffect(() => () => session.stop(), [session])
  return (
    <>
      <section className='preview' aria-label='听歌扒谱预览'>
        <div className='row previewBar'>
          <button
            onClick={() => {
              if (s.candidate) session.discard()
              exit()
            }}
          >
            <Icon name='back' />
            返回原谱
          </button>
          <b>{s.draft ? '编配预览' : '扒谱预览'}</b>
          <small>未写入编辑器</small>
        </div>
        <Paper host={host} jump={jump} />
        <Player host={host} ask={ask} jump={jump} relink={relink} />
      </section>
      <section className='inspector' aria-label='预览操作'>
        <header>
          <button aria-pressed={!arranging} onClick={check}>
            校对旋律
          </button>
          <button
            aria-pressed={arranging}
            onClick={() => {
              session.stop()
              if (s.candidate) session.discard()
              setEditing(true)
            }}
          >
            调整编配
          </button>
        </header>
        <section className='stack'>
          <div className='stats'>
            <div>
              <small>原曲分析</small>
              <b>
                {region.tonic} {region.mode === 'minor' ? '小调' : '大调'}
              </b>
              <small>
                {score.tempoBpm} BPM · {measure.timeSignature.numerator}/
                {measure.timeSignature.denominator} 拍
              </small>
            </div>
            <div>
              <small>{s.draft ? '编配预览' : '当前编配'}</small>
              <b>
                {plan?.shape ?? cfg.key} 指法 ·{' '}
                {plan?.capo ? `夹 ${plan.capo} 品` : '不夹'}
              </b>
              <small>
                {plan?.conflict
                  ? '指法与夹位冲突'
                  : `实音 1=${score.keySignature} · ${cfg.level}`}
              </small>
            </div>
          </div>
          {shift !== 0 && !plan?.conflict && (
            <div className='inset yellow'>
              {transpose}，无法与原录音同调合奏。
            </div>
          )}
        </section>
        {arranging ? (
          <>
            <section>
              <Preferences
                settings={cfg}
                change={(next) => session.previewArrangement(next)}
                ask={ask}
                arrange
              />
            </section>
            <section className='stack'>
              {plan?.conflict ? (
                <div className='inset yellow'>
                  {plan.conflict} 可调整设置或放弃预览，取回已应用的谱。
                </div>
              ) : (
                <p>谱面随设置预览。应用编配后可下载，不会重新上传或扣额。</p>
              )}
              {s.draft ? (
                <div className='row'>
                  <button
                    className='primary'
                    disabled={!!plan?.conflict}
                    onClick={() =>
                      shift
                        ? ask({
                            title: '确认移调',
                            body: (
                              <p>
                                调整后实音 1={score.keySignature}，{transpose}
                                。原录音保持原音高，不能直接合奏。
                              </p>
                            ),
                            ok: '确认移调',
                            run: () => session.apply(true)
                          })
                        : session.apply()
                    }
                  >
                    应用编配
                  </button>
                  <button className='secondary' onClick={discard}>
                    放弃预览
                  </button>
                </div>
              ) : (
                <button className='secondary' onClick={check}>
                  返回校对
                </button>
              )}
            </section>
          </>
        ) : (
          <>
            <section className='stack'>
              <div className='row'>
                <h3 className={pending.length ? 'amber' : 'success'}>
                  {pending.length ? `待校 ${pending.length} 处` : '已校对'}
                </h3>
                {next && (
                  <button
                    className='link'
                    onClick={() => jump(issueBar(s, next), next.id)}
                  >
                    下一处
                    <Icon name='next' />
                  </button>
                )}
              </div>
              {pending.length ? (
                pending.map((item) => {
                  const bar = issueBar(s, item)
                  return (
                    <button
                      className='issue'
                      key={item.id}
                      aria-pressed={q === item}
                      onClick={() => jump(bar, item.id)}
                    >
                      <span className='cluster'>
                        <Icon name='flag' />
                        <span>
                          <b>
                            第 {bar} 小节 {time(s.bars[bar - 1]!.startMs)}
                          </b>
                          <small>{item.reason}</small>
                        </span>
                      </span>
                      <Icon name='next' />
                    </button>
                  )
                })
              ) : (
                <p>可以下载曲谱，或添加到编辑器继续修改。</p>
              )}
            </section>
            <section className='stack barDetail'>
              <div className='row'>
                <h3>
                  第 {s.measure} 小节
                  {binding
                    ? ` · 第 ${Math.floor((binding.tick * measure.timeSignature.denominator) / 3840) + 1} 拍`
                    : ''}
                </h3>
                <small>
                  {note && `${note.string} 弦 ${note.fret} 品`}
                  {q && s.confirmed.includes(q.id) ? ' · 已确认' : ''}
                </small>
              </div>
              {q && source ? (
                <>
                  <p>{q.reason}。对听后选一个更接近原曲的音。</p>
                  <div className='choice'>
                    {[
                      ...new Set([
                        source.soundingMidi,
                        ...(q.candidates ?? []).map((c) => c.soundingMidi)
                      ])
                    ].map((midi, i) => (
                      <button
                        key={midi}
                        aria-pressed={midi === (s.candidate?.midi ?? current)}
                        onClick={() => {
                          if (midi === current) session.discard()
                          else if (session.previewCandidate(q.id, midi))
                            session.play('tab')
                        }}
                      >
                        <b>简谱 {audioNumberedToken(midi, region.oneMidi)}</b>
                        <small>{i ? '备选音' : '识别音'}</small>
                      </button>
                    ))}
                  </div>
                  <button
                    className='primary'
                    onClick={() => {
                      session.confirmCandidate(q.id)
                      // 同小节可以有多个疑点，确认后按 ID 移动，不能只依赖小节编号刷新。
                      const first = pending.find((item) => item.id !== q.id)
                      if (first) jump(issueBar(s, first), first.id)
                    }}
                  >
                    {s.candidate
                      ? '改音并确认'
                      : s.confirmed.includes(q.id)
                        ? '重新确认'
                        : '保留并确认'}
                  </button>
                </>
              ) : (
                <p>这一小节没有标记疑点，可以继续对听。</p>
              )}
            </section>
          </>
        )}
      </section>
    </>
  )
}
