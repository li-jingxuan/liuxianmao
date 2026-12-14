import { unzipSync } from 'fflate'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRecognitionBatch } from '../../../packages/lxm-editor-react/src/EditorShell/recognition/batch'
import type { ScoreRecognition } from '../../../packages/lxm-editor-react/src/score-recognition'
import { webRecognition } from '../lib/score-recognition/api'

const image = (name: string) => new File([name], name)
const first = image('1.png')
const second = image('2.JPG')
const bytes = Uint8Array.of(0, 255, 13, 10, 128)

function setup(files = [first, second]) {
  const result = {
    fileName: '整谱.lxm',
    downloadUrl: `/api/score-recognition/files/${'ab'.repeat(16)}.lxm`,
    expiresAt: new Date(Date.now() + 1000).toISOString(),
    pageCount: files.length
  }
  const host = {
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
