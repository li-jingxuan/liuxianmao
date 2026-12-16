import { unzipSync } from 'fflate'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRecognitionBatch } from '../../../packages/lxm-editor-react/src/EditorShell/recognition/batch'
import type {
  RecognitionAccess,
  RecognitionAccessState,
  ScoreRecognition
} from '../../../packages/lxm-editor-react/src/score-recognition'
import { webRecognition } from '../lib/score-recognition/api'

const image = (name: string) => new File([name], name)
const first = image('1.png')
const second = image('2.JPG')
const bytes = Uint8Array.of(0, 255, 13, 10, 128)

function setup(files = [first, second], access?: RecognitionAccess) {
  const result = {
    fileName: '整谱.lxm',
    downloadUrl: `/api/score-recognition/files/${'ab'.repeat(16)}.lxm`,
    expiresAt: new Date(Date.now() + 1000).toISOString(),
    pageCount: files.length
  }
  const host = {
    access,
    recognize: vi.fn<ScoreRecognition['recognize']>(async (pages) => ({
      ...result,
      pageCount: pages.length
    })),
    retrieve: vi
      .fn<ScoreRecognition['retrieve']>()
      .mockResolvedValue(bytes.buffer),
    save: vi.fn<ScoreRecognition['save']>().mockResolvedValue(undefined)
  }
  const batch = createRecognitionBatch(host)
  batch.select(files)
  return { batch, host, result, read: batch.store.getState }
}

// 每次读取都使用宿主最新快照，模拟按钮渲染后跨标签提交、刷新和会话失效。
function withQuota(remaining: number, files = [first, second]) {
  const quota = { remaining, limit: 30, resetAt: '2027-01-01T16:00:00Z' }
  const access = {
    getState: vi
      .fn<RecognitionAccess['getState']>()
      .mockReturnValue({ phase: 'ready', quota }),
    subscribe: vi.fn(),
    start: vi.fn(),
    refresh: vi.fn()
  }
  return { ...setup(files, access), access, quota }
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('识谱批次', () => {
  it('跳过空图、超限和不支持的格式，按调整后的顺序提交至多五页', async () => {
    const { batch, host, read } = setup([])
    const large = new File([new Uint8Array(10 * 1024 * 1024 + 1)], '大.png')
    batch.select([
      first,
      new File([], '空.png'),
      large,
      new File(['gif'], '伪.png', { type: 'image/gif' }),
      second,
      image('3.webp'),
      image('4.jpeg'),
      image('5.png'),
      image('6.png')
    ])
    expect(read().skipped).toEqual([
      '空.png · 图片不能为空或超过 10 MiB',
      '大.png · 图片不能为空或超过 10 MiB',
      '伪.png · 仅支持 PNG、JPEG 或 WebP',
      '6.png · 最多 5 张'
    ])
    batch.edit(4, 0)
    batch.edit(2)
    await batch.submit()
    expect(host.recognize.mock.calls[0][0].map((file) => file.name)).toEqual([
      '5.png',
      '1.png',
      '3.webp',
      '4.jpeg'
    ])
  })

  it('并行识别时按已处理页数提示进度，后页先返回不改变原图顺序', async () => {
    const { batch, host, read } = setup()
    const pending = batch.submit()
    const [, progress] = host.recognize.mock.calls[0]
    progress({ pageNumber: 1, stage: 'recognizing' })
    progress({ pageNumber: 2, stage: 'recognizing' })
    expect(read().notice).toBe('已处理 0 页，共 2 页。')
    progress({ pageNumber: 2, stage: 'converting' })
    expect(read()).toMatchObject({
      notice: '已处理 1 页，共 2 页。',
      pages: [
        { file: first, status: '识别中' },
        { file: second, status: '已识别，待合谱' }
      ]
    })
    progress({ pageNumber: 1, stage: 'converting' })
    expect(read().notice).toBe('正在合成整谱…')
    await pending
    expect(read().phase).toBe('ready')
  })

  it.each(['成功', '失败'])(
    '调整时取消旧请求，迟到的进度和%s均不覆盖新批次',
    async (outcome) => {
      const { batch, host, result, read } = setup()
      // 故意让宿主忽略取消，直到新批次完成才返回旧结果。
      let finish!: () => void
      host.recognize.mockImplementationOnce(
        () =>
          new Promise((resolve, reject) => {
            finish = () =>
              outcome === '成功' ? resolve(result) : reject(new Error())
          })
      )
      const old = batch.submit()
      const [, progress, signal] = host.recognize.mock.calls[0]
      batch.adjust()
      expect(signal.aborted).toBe(true)
      batch.edit(1, 0)
      await batch.submit()
      const current = read()
      expect(current.phase).toBe('ready')
      progress({ pageNumber: 1, stage: 'recognizing' })
      finish()
      await old
      expect(read()).toBe(current)
    }
  )

  it('已经交付成品的进度回调不能再改写当前结果或下一批', async () => {
    const { batch, host, read } = setup()
    await batch.submit()
    const [, progress] = host.recognize.mock.calls[0]
    const ready = read()
    progress({ pageNumber: 1, stage: 'recognizing' })
    expect(read()).toBe(ready)
    batch.reset()
    batch.select([second])
    const next = batch.submit()
    progress({ pageNumber: 1, stage: 'succeeded' })
    expect(read().pages).toMatchObject([{ file: second, status: '等待中' }])
    await next
  })

  it('模型故障终态保留先前的 NOT_TAB，仅替换问题页后按原位整批重试', async () => {
    const { batch, host, read } = setup()
    const model = {
      pageNumber: 2,
      code: 'MODEL_UNAVAILABLE',
      message: '模型不可用'
    }
    host.recognize.mockImplementationOnce(async (_, progress) => {
      progress({
        stage: 'failed',
        pageNumber: 1,
        code: 'NOT_TAB',
        message: '不是六线谱'
      })
      progress({ stage: 'failed', ...model })
      throw Object.assign(new Error(model.message), {
        code: model.code,
        pages: [model]
      })
    })
    await batch.submit()
    expect(read()).toMatchObject({
      phase: 'repair',
      notice: model.message,
      pages: [
        { status: '转换失败', reason: '不是六线谱' },
        { status: '未识别' }
      ]
    })
    const [bad, other] = read().pages
    const replacement = image('补拍.webp')
    batch.select([replacement], other.id)
    batch.select([image('无效.gif')], bad.id)
    await batch.submit()
    expect(host.recognize).toHaveBeenCalledOnce()
    expect(read().pages[0]).toBe(bad)
    batch.select([replacement], bad.id)
    expect(read().pages[0]).toMatchObject({
      id: bad.id,
      status: '已替换，待重试'
    })
    await batch.submit()
    const [files] = host.recognize.mock.calls[1]
    expect(files[0]).toBe(replacement)
    expect(files[1]).toBe(second)
    expect(read().phase).toBe('ready')
  })

  it('BUG-114 漏转录即使带页号也能直接重试，不要求替换清楚的原图', async () => {
    const { batch, host, read } = setup()
    const issue = {
      pageNumber: 2,
      code: 'INCOMPLETE_TRANSCRIPTION',
      message: '第 2 页未完整识别歌词，请用原图重试。'
    }
    host.recognize.mockImplementationOnce(async (_, progress) => {
      progress({ stage: 'converting', pageNumber: 1 })
      progress({ stage: 'failed', ...issue })
      throw Object.assign(new Error(issue.message), {
        code: issue.code,
        pages: [issue]
      })
    })
    await batch.submit()
    expect(read()).toMatchObject({ phase: 'failed', notice: issue.message })
    expect(read().pages.some((page) => page.reason)).toBe(false)
    await batch.submit()
    expect(host.recognize.mock.calls[1][0]).toEqual([first, second])
    expect(read().phase).toBe('ready')
  })

  it('整批超时保留已识别页，可直接重试', async () => {
    const { batch, host, read } = setup()
    host.recognize.mockImplementationOnce(async (_, progress) => {
      progress({ pageNumber: 1, stage: 'succeeded' })
      throw Object.assign(new Error('识别超时'), {
        code: 'RECOGNITION_TIMEOUT'
      })
    })
    await batch.submit()
    expect(read()).toMatchObject({
      phase: 'failed',
      notice: '识别超时',
      pages: [{ status: '已识别，待合谱' }, { status: '未识别' }]
    })
    await batch.submit()
    expect(read().phase).toBe('ready')
  })
})

describe('识谱访问与额度', () => {
  it('余 2 选 3 保留原图和页序，移除一页后重复提交只上传一次', async () => {
    const third = image('3.png')
    const { batch, read, host, access, quota } = withQuota(2, [
      first,
      second,
      third
    ])
    expect(batch.access).toBe(access)
    batch.edit(2, 0)
    const draft = read()
    await batch.submit()
    expect(read()).toBe(draft)
    expect(read().pages.map((page) => page.file.name)).toEqual([
      '3.png',
      '1.png',
      '2.JPG'
    ])
    expect(host.recognize).not.toHaveBeenCalled()
    batch.edit(1)
    await Promise.all([batch.submit(), batch.submit()])
    expect(host.recognize).toHaveBeenCalledOnce()
    const [files] = host.recognize.mock.calls[0]
    expect(files[0]).toBe(third)
    expect(files[1]).toBe(second)
    expect(quota.remaining).toBe(2)
    expect(access.refresh).not.toHaveBeenCalled()
  })

  it('非 ready、缺少余额或余额减少时不放行，旧余额不能覆盖新状态', async () => {
    const { batch, read, host, access, quota } = withQuota(30)
    const draft = read()
    const phases: RecognitionAccessState['phase'][] = [
      'guest',
      'first',
      'loading',
      'expired',
      'blocked',
      'error',
      'checking'
    ]
    for (const phase of phases) {
      access.getState.mockReturnValue({ phase, quota })
      batch.select([image('迟到.png')])
      await batch.submit()
    }
    access.getState.mockReturnValue({ phase: 'ready' })
    await batch.submit()
    access.getState.mockReturnValue({
      phase: 'ready',
      quota: { ...quota, remaining: 1 }
    })
    await batch.submit()
    expect(read()).toBe(draft)
    expect(host.recognize).not.toHaveBeenCalled()
    access.getState.mockReturnValue({ phase: 'ready', quota })
    await batch.submit()
    expect(host.recognize).toHaveBeenCalledOnce()
  })

  it('五页中一页失败，原位换图后仍须有整批五张额度', async () => {
    const original = [
      first,
      second,
      image('3.png'),
      image('4.png'),
      image('5.png')
    ]
    const { batch, read, host, access, quota } = withQuota(5, original)
    const issue = { pageNumber: 3, code: 'NOT_TAB', message: '不是六线谱' }
    host.recognize.mockRejectedValueOnce({ ...issue, pages: [issue] })
    await batch.submit()
    expect(read().phase).toBe('repair')
    const replacement = image('补拍.png')
    const { id } = read().pages[2]
    access.getState.mockReturnValue({ phase: 'expired' })
    batch.select([replacement], id)
    expect(read().pages[2].file).toBe(original[2])
    access.getState.mockReturnValue({
      phase: 'ready',
      quota: { ...quota, remaining: 4 }
    })
    batch.select([replacement], id)
    await batch.submit()
    expect(host.recognize).toHaveBeenCalledOnce()
    access.getState.mockReturnValue({ phase: 'ready', quota })
    await batch.submit()
    const [files] = host.recognize.mock.calls[1]
    expect(files).toHaveLength(5)
    files.forEach((file, index) =>
      expect(file).toBe(index === 2 ? replacement : original[index])
    )
  })

  it.each(['取消', '断线'])(
    '%s后保留图片并提示结果未知，刷新不自动重传',
    async (action) => {
      const { batch, read, host, access, quota } = withQuota(2)
      if (action === '断线')
        host.recognize.mockRejectedValueOnce({
          code: 'RESULT_UNKNOWN',
          message: '连接中断'
        })
      const pending = batch.submit()
      const [, progress, signal] = host.recognize.mock.calls[0]
      progress({ stage: 'succeeded', pageNumber: 1 })
      if (action === '取消') {
        batch.adjust()
        expect(signal.aborted).toBe(true)
        progress({ stage: 'succeeded', pageNumber: 2 })
      }
      await pending
      expect(read().phase).toBe('unknown')
      expect(read().pages.map((page) => page.status)).toEqual([
        '待确认',
        '待确认'
      ])
      expect(read().notice).toContain('重新转换成功会再次扣减')
      expect(read().notice).not.toContain('未扣')
      expect(access.refresh).not.toHaveBeenCalled()
      access.getState.mockReturnValue({ phase: 'checking', quota })
      await batch.submit()
      access.getState.mockReturnValue({ phase: 'ready', quota })
      expect(host.recognize).toHaveBeenCalledOnce()
      await batch.submit()
      expect(host.recognize.mock.calls[1][0][0]).toBe(first)
      expect(host.recognize.mock.calls[1][0][1]).toBe(second)
      expect(read().phase).toBe('ready')
    }
  )

  it('用完最后一张后取件不查额，失效链接的重提仍要核对余额', async () => {
    const { batch, host, access, quota } = withQuota(1, [first])
    await batch.submit()
    access.getState
      .mockClear()
      .mockReturnValue({ phase: 'ready', quota: { ...quota, remaining: 0 } })
    await batch.retrieve('file')
    access.getState.mockReturnValue({ phase: 'expired' })
    await batch.retrieve('zip')
    const preview = vi.fn()
    await batch.retrieve('open', preview)
    expect(preview).toHaveBeenCalledOnce()
    expect(host.save).toHaveBeenCalledTimes(2)
    expect(access.getState).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1000)
    await batch.submit()
    expect(host.recognize).toHaveBeenCalledOnce()
  })
})

describe('整谱取件', () => {
  it.each([404, 410])(
    'HTTP %i 统一映射为 EXPIRED，保留原图并停止取件',
    async (status) => {
      const { batch, host, read } = setup()
      // 状态码由网站宿主转换，批次只处理公开错误码。
      vi.stubGlobal(
        'fetch',
        vi.fn().mockResolvedValue(new Response(null, { status }))
      )
      host.retrieve.mockImplementation(webRecognition.retrieve)
      await batch.submit()
      await batch.retrieve('file')
      await expect(host.retrieve.mock.results[0].value).rejects.toMatchObject({
        code: 'EXPIRED'
      })
      expect(read().phase).toBe('expired')
      expect(read().result).toBeUndefined()
      expect(read().pages.map(({ file }) => file.name)).toEqual([
        '1.png',
        '2.JPG'
      ])
      await batch.retrieve('zip')
      expect(host.retrieve).toHaveBeenCalledOnce()
      expect(host.save).not.toHaveBeenCalled()
    }
  )

  describe.each(['到期', '重置'])('%s后丢弃迟到的取件回调', (action) => {
    it.each(['open', 'file', 'zip'] as const)('%s', async (kind) => {
      const { batch, host, read } = setup()
      const preview = vi.fn()
      await batch.submit()
      const pending = batch.retrieve(kind, preview)
      const [, signal] = host.retrieve.mock.calls[0]
      // 在取件 Promise 恢复执行前触发取消。
      if (action === '重置') batch.reset()
      else vi.advanceTimersByTime(1000)
      expect(signal.aborted).toBe(true)
      await pending
      expect(read().phase).toBe(action === '重置' ? 'draft' : 'expired')
      expect(read().fetching).toBeUndefined()
      expect(read().result).toBeUndefined()
      expect(preview).not.toHaveBeenCalled()
      expect(host.save).not.toHaveBeenCalled()
    })
  })

  it('定时器尚未触发时，取件返回也须复查截止时间', async () => {
    const { batch, result, read } = setup()
    const preview = vi.fn()
    await batch.submit()
    const pending = batch.retrieve('open', preview)
    vi.setSystemTime(new Date(result.expiresAt))
    await pending
    expect(read().phase).toBe('expired')
    expect(preview).not.toHaveBeenCalled()
  })

  it('预览、单文件与 ZIP 字节一致，多页只打包一份整谱', async () => {
    const { batch, host, result } = setup()
    const preview = vi.fn()
    await batch.submit()
    await batch.retrieve('open', preview)
    await batch.retrieve('file')
    await batch.retrieve('zip')
    expect(preview).toHaveBeenCalledWith(result.fileName, bytes.buffer)
    expect(host.save).toHaveBeenCalledTimes(2)
    const [[name, file], [zipName, zip]] = host.save.mock.calls
    expect(name).toBe(result.fileName)
    expect(new Uint8Array(file)).toEqual(bytes)
    expect(zipName).toBe('整谱.zip')
    expect(unzipSync(new Uint8Array(zip))).toEqual({ [name]: bytes })
  })
})
