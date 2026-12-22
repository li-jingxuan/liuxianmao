import { afterEach, describe, expect, it, vi } from 'vitest'
import { webRecognition } from '../lib/score-recognition/api'
import * as environment from '../lib/score-recognition/fingerprint'
import { RecognitionError } from '../lib/score-recognition/protocol'
import { createWorkspaceRecognition } from '../lib/score-recognition/workspace'
import { createRecognitionBatch } from '../../../packages/lxm-editor-react/src/EditorShell/recognition/batch'

function setup() {
  vi.useFakeTimers()
  vi.setSystemTime(new Date('2026-12-15T15:59:59Z'))
  const fingerprint = vi
    .spyOn(environment, 'readFingerprint')
    .mockResolvedValue('a'.repeat(32))
  const quota = vi.spyOn(webRecognition, 'quota').mockResolvedValue({
    limit: 30,
    remaining: 30,
    resetAt: '2026-12-16T16:00:00Z'
  })
  const workspace = createWorkspaceRecognition('user')
  const session = {
    loading: false,
    login: vi.fn(),
    onExpire: vi.fn(),
    fromLogin: false
  }
  workspace.sync(session)
  return {
    workspace,
    session,
    access: workspace.host.access!,
    fingerprint,
    quota
  }
}

afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

describe('官网识谱工作区', () => {
  it('静默超时中止原流，只刷新一次额度，保留原图和顺序等待用户处理', async () => {
    const { access, workspace, quota } = setup()
    await access.refresh()
    const cancel = vi.fn()
    const upload = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(new ReadableStream({ cancel }), {
        headers: { 'Content-Type': 'text/event-stream' }
      })
    )
    const batch = createRecognitionBatch(workspace.host)
    const first = new File(['1'], '1.png')
    const second = new File(['2'], '2.png')
    batch.select([first, second])
    batch.edit(1, 0)
    const submission = batch.submit()
    await vi.advanceTimersByTimeAsync(60_000)
    await submission
    expect(cancel).toHaveBeenCalledOnce()
    const { phase, pages, notice } = batch.store.getState()
    expect(phase).toBe('unknown')
    expect(pages[0].file).toBe(second)
    expect(pages[1].file).toBe(first)
    expect(notice).toContain('重新转换成功会再次扣减')
    expect(notice).not.toContain('未扣')
    await vi.advanceTimersByTimeAsync(120_000)
    expect(upload).toHaveBeenCalledOnce()
    expect(quota).toHaveBeenCalledTimes(2)
    workspace.stop()
  })

  it('首次点击前不读取指纹，并发查询合并，北京时间零点刷新用尽的额度', async () => {
    const { access, quota, fingerprint } = setup()
    expect(access.getState().phase).toBe('first')
    expect(fingerprint).not.toHaveBeenCalled()
    quota.mockResolvedValueOnce({
      limit: 30,
      remaining: 0,
      resetAt: '2026-12-15T16:00:00Z'
    })
    access.start()
    access.refresh()
    await vi.advanceTimersByTimeAsync(0)
    expect(quota).toHaveBeenCalledTimes(1)
    expect(access.getState().quota?.remaining).toBe(0)
    await vi.advanceTimersByTimeAsync(1100)
    expect(access.getState().quota?.remaining).toBe(30)
    expect(quota).toHaveBeenCalledTimes(2)
    expect(fingerprint).toHaveBeenCalledTimes(1)
  })

  it('指纹读取过程中退出，不再查询上一账号的额度', async () => {
    const { access, workspace, session, quota } = setup()
    access.start()
    workspace.sync({ ...session, onExpire: undefined })
    await vi.advanceTimersByTimeAsync(0)
    expect(quota).not.toHaveBeenCalled()
    expect(access.getState().phase).toBe('expired')
    access.start()
    expect(session.login).toHaveBeenCalledOnce()
  })

  it('区分指纹被拒、查额故障和登录失效，均不显示余量为零', async () => {
    const { access, session, fingerprint, quota } = setup()
    quota
      .mockRejectedValueOnce(
        new RecognitionError('FINGERPRINT_REQUIRED', '请重新检查')
      )
      .mockRejectedValueOnce(new TypeError())
      .mockRejectedValueOnce(
        new RecognitionError('SESSION_EXPIRED', '请重新登录')
      )
    for (const phase of ['blocked', 'error', 'expired']) {
      await access.refresh()
      expect(access.getState()).toEqual({ phase })
    }
    expect(fingerprint).toHaveBeenCalledTimes(2)
    expect(session.onExpire).toHaveBeenCalledOnce()
  })

  it('未收到上传终态时只刷新余额，保留结果未知的提示，不自动重传', async () => {
    const { access, workspace, quota } = setup()
    await access.refresh()
    const upload = vi
      .spyOn(webRecognition, 'recognize')
      .mockRejectedValue(new RecognitionError('INCOMPLETE_RESPONSE', '流中断'))
    const file = new File(['test'], 'page.png')
    await expect(
      workspace.host.recognize([file], vi.fn(), new AbortController().signal)
    ).rejects.toMatchObject({ code: 'RESULT_UNKNOWN' })
    expect(upload).toHaveBeenCalledOnce()
    expect(quota).toHaveBeenCalledTimes(2)
  })
})
