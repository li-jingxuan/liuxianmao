import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type {
  RecognitionAccessState,
  RecognitionReview
} from '@liuxianmao/lxm-editor-react'
import {
  createRecognitionBatch,
  type RecognitionBatch
} from '../../../packages/lxm-editor-react/src/EditorShell/recognition/batch'
import { RecognitionPanel } from '../../../packages/lxm-editor-react/src/EditorShell/recognition/recognition-panel'
import { EditorStoreContext } from '../../../packages/lxm-editor-react/src/stores/editor-context'
import { createEditorSessionStore } from '../../../packages/lxm-editor-react/src/stores/editor-store'

const measure = {
  pageNumber: 2,
  measureNumber: 18,
  message: '时值不足，已补休止符。'
}
const beat = { ...measure, beatNumber: 3, message: '品位不清，已保留节奏。' }

function ready(remaining: number): RecognitionAccessState {
  return {
    phase: 'ready',
    quota: { remaining, limit: 30, resetAt: '2027-01-01T16:00:00Z' }
  }
}

function setup(count: number, state?: RecognitionAccessState) {
  const access = {
    getState: vi.fn(() => ready(30)),
    subscribe: vi.fn(),
    start: vi.fn(),
    refresh: vi.fn()
  }
  const recognize = vi.fn()
  const batch = createRecognitionBatch({
    access: state ? access : undefined,
    recognize,
    retrieve: vi.fn(),
    save: vi.fn()
  })
  batch.select(
    Array.from({ length: count }, (_, i) => new File(['图'], `${i + 1}.png`))
  )
  if (state) access.getState.mockReturnValue(state)
  return { batch, access, recognize }
}

function renderResult(
  reviews?: RecognitionReview[],
  state?: RecognitionAccessState
) {
  const { batch } = setup(2, state)
  batch.store.setState({
    phase: 'ready',
    result: {
      fileName: '整谱.lxm',
      pageCount: 2,
      downloadUrl: `/api/score-recognition/files/${'a'.repeat(32)}.lxm`,
      expiresAt: new Date(Date.now() + 60_000).toISOString(),
      reviews
    }
  })
  return renderPanel(batch)
}

function renderPanel(batch: RecognitionBatch) {
  // Zustand 服务端渲染默认读取初始化时的空批次，这里使用待测步骤的实际快照。
  const snapshot = { ...batch.store, getInitialState: batch.store.getState }
  return renderToStaticMarkup(
    <EditorStoreContext.Provider value={createEditorSessionStore()}>
      <RecognitionPanel
        id='recognition'
        open
        batch={{ ...batch, store: snapshot }}
        onClose={vi.fn()}
        onPreview={vi.fn()}
      />
    </EditorStoreContext.Provider>
  )
}

describe('识谱访问面板', () => {
  it.each([
    ['guest', '登录后体验'],
    ['first', '开始 AI 识谱'],
    ['expired', '重新登录'],
    ['blocked', '重新检查'],
    ['error', '重试'],
    ['loading', '正在确认登录状态'],
    ['checking', '正在查询额度']
  ] as const)('%s 不挂载选图或换图，也不把未知余额当成耗尽', (phase, label) => {
    const { batch, access } = setup(0, { phase })
    const html = renderPanel(batch)
    expect(html).toContain(label)
    expect(html).toContain('viewBox="0 0 212 120"')
    expect(html).not.toContain('type="file"')
    expect(html).not.toMatch(/添加图片|今日剩余|已用完/)
    if (phase === 'guest' || phase === 'first') {
      expect(html).toContain('每天可成功转换 30 张，失败不扣额度')
      expect(html).toContain('使用浏览器环境指纹核算额度')
      expect(html).toContain('共用浏览器可能共享额度')
    }
    expect(access.start).not.toHaveBeenCalled()
    expect(access.refresh).not.toHaveBeenCalled()
  })

  it('余额、说明、刷新与提交均按张数判断，改变快照或移除图片后原地恢复', () => {
    const { batch, access } = setup(3, ready(2))
    const insufficient = renderPanel(batch)
    expect(insufficient).toContain('今日剩余 <strong>2</strong> / 30 张')
    expect(insufficient).toContain('本批需要 3 张，当前还可转换 2 张')
    expect(insufficient).toMatch(/<button[^>]*disabled=""[^>]*>提交 3 页识谱/)
    expect(insufficient).toContain('刷新额度')
    expect(insufficient).toMatch(
      /aria-label="额度说明"[^>]*aria-describedby="([^"]+)"[^>]*><svg.*id="\1" role="tooltip" hidden=""/
    )
    expect(insufficient).toContain('北京时间次日 0 点刷新')
    expect(insufficient).toContain('账号和浏览器每天各限 30 张')
    access.getState.mockReturnValue(ready(0))
    expect(renderPanel(batch)).toContain('今日可用次数已用完，次日 0 点刷新')
    access.getState.mockReturnValue({ ...ready(2), phase: 'checking' })
    const checking = renderPanel(batch)
    expect(checking).toContain('可用张数待更新')
    expect(checking).toContain('3.png')
    expect(checking).not.toMatch(/今日剩余|type="file"/)
    expect(checking).toMatch(/<button[^>]*disabled=""[^>]*>提交 3 页识谱/)
    access.getState.mockReturnValue(ready(2))
    batch.edit(2)
    const enough = renderPanel(batch)
    expect(enough).toContain('本批 2 张，成功后扣 2 张')
    expect(enough).not.toContain('刷新额度')
    expect(enough).not.toMatch(/<button[^>]*disabled=""[^>]*>提交 2 页识谱/)
    expect(enough).toContain('提交 2 页识谱')
  })

  it('转换期间不展示旧余额，取消后保留整批并提示重复扣减风险', async () => {
    const { batch } = setup(2, ready(3))
    const pending = batch.submit()
    const running = renderPanel(batch)
    expect(running).toContain('可用张数待更新')
    expect(running).toContain('取消转换')
    expect(running).not.toMatch(/今日剩余|刷新额度/)
    batch.adjust()
    await pending
    const html = renderPanel(batch)
    expect(html).toContain(
      '未收到最终结果。若已生成曲谱，本次已计入额度，重新转换成功会再次扣减。'
    )
    expect(html).toContain('重新转换')
    expect(html).toContain('刷新额度')
    expect(html).not.toMatch(/本批未扣|查询本次结果/)
  })

  it.each(['NOT_TAB', 'MODEL_UNAVAILABLE', 'RESULT_UNKNOWN'])(
    '%s 仅明确失败显示本批未扣额度',
    async (code) => {
      const { batch, recognize } = setup(2, ready(5))
      const issue = { pageNumber: 1, code, message: '识谱未完成' }
      recognize.mockRejectedValueOnce({ ...issue, pages: [issue] })
      await batch.submit()
      const html = renderPanel(batch)
      expect(html).toContain('返回调整谱页')
      expect(html).toContain('放弃本批')
      if (code === 'RESULT_UNKNOWN') {
        expect(html).toContain('重新转换成功会再次扣减')
        expect(html).not.toContain('本批未扣额度')
      } else {
        expect(html).toContain('本批未扣额度')
        expect(html).toContain(
          code === 'NOT_TAB' ? '替换图片，第 1 页' : '重试转换'
        )
      }
    }
  )

  it('未接入额度的宿主保留选图和原提交动作', () => {
    const html = renderPanel(setup(1).batch)
    expect(html).toContain('type="file"')
    expect(html).toContain('提交 1 页识谱')
    expect(html).not.toMatch(/登录|额度|今日剩余/)
  })
})

describe('识谱成功面板', () => {
  it('额度耗尽、查额中和登录失效时仍可下载、打包和添加到编辑器', () => {
    for (const state of [
      ready(0),
      { phase: 'checking' },
      { phase: 'expired' },
      { phase: 'error' }
    ] as const) {
      const html = renderResult([measure], state)
      expect(html).toContain('已自动处理 1 项')
      expect(html).toMatch(/<button[^>]*>下载<\/button>/)
      expect(html).toContain('下载全部')
      expect(html).toContain('添加到编辑器')
      expect(html).not.toMatch(
        /<button[^>]*disabled="(?:true)?"[^>]*>(下载|下载全部|添加到编辑器)</
      )
      if (state.phase === 'ready') {
        expect(html).toContain('仍可下载或打开本次结果')
        expect(html).toMatch(/<button[^>]*disabled=""[^>]*>＋ 新转换任务/)
      } else expect(html).not.toContain('type="file"')
    }
  })

  it('缺省和空清单均保留原成功提示，不显示复核入口', () => {
    const html = renderResult()
    expect(html).toContain('2 页已合成一份曲谱')
    expect(html).not.toContain('复核')
    expect(renderResult([])).toBe(html)
  })

  it('少量提示直接展示原图页和整谱位置，缺省节拍时只标到小节', () => {
    const html = renderResult([measure, beat])
    expect(html).toMatch(/<details[^>]* open=""/)
    expect(html).toContain('已自动处理 2 项，请对照原图复核')
    expect(html).toContain(`第 2 页 · 整谱第 18 小节</b>${measure.message}`)
    expect(html).toContain(
      `第 2 页 · 整谱第 18 小节 第 3 拍</b>${beat.message}`
    )
  })

  it('多项默认折叠，下载和添加到编辑器始终可用', () => {
    const html = renderResult([measure, beat, { ...beat, beatNumber: 4 }])
    expect(html).toContain('已自动处理 3 项，请对照原图复核')
    expect(html).not.toMatch(/<details[^>]* open/)
    expect(html).toContain('第 4 拍')
    const actions = html.split('</details>')[1]
    expect(actions).toContain('下载全部')
    expect(actions).toContain('添加到编辑器')
    expect(actions).not.toContain('disabled=""')
    expect(actions).not.toContain('aria-disabled="true"')
  })
})
