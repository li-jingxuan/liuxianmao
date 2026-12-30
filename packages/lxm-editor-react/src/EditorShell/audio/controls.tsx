import { useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { AudioSettings, AudioState } from './types'
import { Icon } from './art'
import { estimate } from './view'

export type Question = {
  title: string
  body: ReactNode
  ok: string
  cancel?: string
  danger?: boolean
  authorize?: boolean
  run: () => void
}
export type Ask = (question: Question) => void

/** 二次确认叠在记录上方。保留下层节点，后台进度更新、取消删除都不重建原列表。 */
export function Dialog({
  title,
  kind,
  children,
  close
}: {
  title: string
  kind?: 'settings' | 'jobs'
  children: ReactNode
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useLayoutEffect(() => {
    const dialog = ref.current!
    const origin = document.activeElement
    dialog.showModal()
    return () => {
      dialog.close()
      if (origin instanceof HTMLElement && origin.isConnected)
        origin.focus({ preventScroll: true })
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      className={kind ? 'tools' : ''}
      data-kind={kind}
      onCancel={(event) => {
        event.preventDefault()
        close()
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return
        const rect = event.currentTarget.getBoundingClientRect()
        if (
          event.clientX < rect.left ||
          event.clientX > rect.right ||
          event.clientY < rect.top ||
          event.clientY > rect.bottom
        )
          close()
      }}
      onKeyDown={(event) => {
        event.stopPropagation()
        if (event.key !== 'Tab') return
        const fields = Array.from(
          event.currentTarget.querySelectorAll<HTMLElement>(
            'button:enabled,input:enabled,select:enabled'
          )
        ).filter((el) => el.getClientRects().length)
        if (event.target === (event.shiftKey ? fields[0] : fields.at(-1))) {
          event.preventDefault()
          ;(event.shiftKey ? fields.at(-1) : fields[0])?.focus()
        }
      }}
    >
      <div className='row'>
        <h2 id={id}>{title}</h2>
        {kind && (
          <button aria-label='关闭' onClick={close}>
            <Icon name='close' />
          </button>
        )}
      </div>
      {children}
    </dialog>
  )
}

export function Confirm({
  question: q,
  close
}: {
  question: Question
  close: () => void
}) {
  const [checked, setChecked] = useState(false)
  return (
    <Dialog title={q.title} close={close}>
      {q.body}
      {q.authorize && (
        <label>
          <input
            type='checkbox'
            checked={checked}
            onChange={(e) => setChecked(e.target.checked)}
          />
          我确认按上述范围和用量提交识别
        </label>
      )}
      <footer>
        <button onClick={close}>{q.cancel ?? '取消'}</button>
        <button
          disabled={q.authorize && !checked}
          className={`primary ${q.danger ? 'danger' : ''}`}
          onClick={() => {
            close()
            q.run()
          }}
        >
          {q.ok}
        </button>
      </footer>
    </Dialog>
  )
}

const options = {
  numbers: '简谱',
  chords: '和弦名',
  chart: '和弦图',
  segments: '器乐段',
  lyrics: '歌词',
  tech: '演奏技巧'
}
const keys = Object.keys(options) as (keyof typeof options)[]
function Capo({
  value,
  change
}: {
  value: AudioSettings['capo']
  change: (v: AudioSettings['capo']) => void
}) {
  return (
    <label className='setting'>
      变调夹
      <select
        value={value}
        onChange={(e) =>
          change(e.target.value === '自动' ? '自动' : Number(e.target.value))
        }
      >
        <option>自动</option>
        {Array.from({ length: 13 }, (_, n) => (
          <option key={n}>{n}</option>
        ))}
      </select>
    </label>
  )
}
/** 上传前修改偏好，出谱后只修改预览。依赖项自动补选，关闭前置项必须先询问。 */
export function Preferences({
  settings: s,
  change,
  ask,
  arrange = false
}: {
  settings: AudioSettings
  change: (s: AudioSettings) => void
  ask: Ask
  arrange?: boolean
}) {
  const all = keys.every((k) => s[k])
  function toggle(key: keyof typeof options) {
    const dependent =
      key === 'numbers' ? 'lyrics' : key === 'chords' ? 'chart' : undefined
    if (s[key] && dependent && s[dependent]) {
      ask({
        title: `同时关闭${options[dependent]}？`,
        body: (
          <p>
            {options[dependent]}需要{options[key]}。关闭{options[key]}会同时关闭
            {options[dependent]}。
          </p>
        ),
        ok: '同时关闭',
        run: () => change({ ...s, [key]: false, [dependent]: false })
      })
      return
    }
    const next = { ...s, [key]: !s[key] }
    if (next.lyrics) next.numbers = true
    if (next.chart) next.chords = true
    change(next)
  }
  return (
    <>
      <label className='setting'>
        吉他选调
        <select
          value={s.key}
          onChange={(e) =>
            change({ ...s, key: e.target.value as AudioSettings['key'] })
          }
        >
          {['智能推荐', 'C', 'D', 'G'].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      <div className='setting'>
        保留原曲音高
        <label>
          <input
            type='checkbox'
            checked={s.keep}
            onChange={() => change({ ...s, keep: !s.keep })}
          />
          {s.keep ? '保留' : '允许移调'}
        </label>
      </div>
      <label className='setting'>
        演奏难度
        <select
          value={s.level}
          onChange={(e) =>
            change({ ...s, level: e.target.value as AudioSettings['level'] })
          }
        >
          {['初级', '中级', '高级'].map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      <section className='generation' aria-label='生成内容偏好'>
        <div className='row'>
          <h3>生成内容</h3>
          <button
            className='link'
            aria-disabled={all}
            onClick={() => {
              if (!all)
                change({
                  ...s,
                  numbers: true,
                  chords: true,
                  chart: true,
                  segments: true,
                  lyrics: true,
                  tech: true
                })
            }}
          >
            全选
          </button>
        </div>
        <div className='options'>
          <label>
            <input type='checkbox' checked disabled />
            旋律 TAB <small>必选</small>
          </label>
          {keys.map((k) => (
            <label key={k}>
              <input
                type='checkbox'
                checked={s[k]}
                onChange={() => toggle(k)}
              />
              {options[k]}
            </label>
          ))}
        </div>
      </section>
      {arrange && (
        <Capo value={s.capo} change={(capo) => change({ ...s, capo })} />
      )}
    </>
  )
}

export function Settings({
  state,
  save,
  close
}: {
  state: AudioState
  save: (range: AudioState['range'], capo: AudioSettings['capo']) => void
  close: () => void
}) {
  const [capo, setCapo] = useState(state.settings.capo)
  const [fragment, setFragment] = useState(
    state.range.startMs !== 0 || state.range.endMs !== state.durationMs
  )
  const [start, setStart] = useState(String(state.range.startMs / 1000))
  const [end, setEnd] = useState(String(state.range.endMs / 1000))
  // 输入按秒保留三位小数；清空和越界期间禁用应用，关闭只丢弃本弹层的修改。
  const range = fragment
    ? {
        startMs: Math.round(Number(start) * 1000),
        endMs: Math.round(Number(end) * 1000)
      }
    : { startMs: 0, endMs: state.durationMs }
  const valid =
    !fragment || [start, end].every((v) => /^\d+(\.\d{1,3})?$/.test(v))
  const cost = valid ? estimate(range, state.durationMs) : 0
  const remaining = state.quota?.remainingSeconds ?? 0
  return (
    <Dialog title='扒谱设置' kind='settings' close={close}>
      <label className='setting'>
        扒谱范围
        <select
          value={fragment ? '选取片段' : '整首'}
          onChange={(e) => setFragment(e.target.value === '选取片段')}
        >
          <option>整首</option>
          <option>选取片段</option>
        </select>
      </label>
      {fragment && (
        <>
          <div className='row bounds'>
            {(['从', '到'] as const).map((label, i) => (
              <label key={label}>
                {label}
                <input
                  type='number'
                  min='0'
                  max={state.durationMs / 1000}
                  step='.001'
                  value={i ? end : start}
                  onChange={(e) => (i ? setEnd : setStart)(e.target.value)}
                />
              </label>
            ))}
          </div>
          <small>以秒为单位，精确到毫秒。上传完整文件，仅分析所选片段。</small>
        </>
      )}
      <Capo value={capo} change={setCapo} />
      <div className='row inset' aria-live='polite'>
        <b>{cost ? `预计预占 ${cost} 秒` : '请选择有效范围'}</b>
        <span className={cost > remaining ? 'amber' : 'muted'}>
          今日可用 {remaining} 秒
        </span>
      </div>
      <footer>
        <button onClick={close}>取消</button>
        <button
          className='primary'
          disabled={!cost}
          onClick={() => save(range, capo)}
        >
          应用设置
        </button>
      </footer>
    </Dialog>
  )
}
