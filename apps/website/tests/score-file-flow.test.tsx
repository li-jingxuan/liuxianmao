import { isValidElement, type ReactElement, type ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  keySignatureForTonality,
  LXMScoreCommandEnum,
  readScoreTonality,
  type ScoreTonalityV1
} from '@liuxianmao/lxm-editor'
import { EXAMPLE_MVP_7_2_DOCUMENT } from '../../../packages/lxm-editor/example/fixtures'
import {
  createEditorSessionStore as createEditorSession,
  selectScoreFileStatus
} from '../../../packages/lxm-editor-react/src/stores/editor-store'
import { ScoreImportModal } from '../../../packages/lxm-editor-react/src/EditorShell/output/ScoreImportModal'
import { ScoreFilePanels } from '../../../packages/lxm-editor-react/src/EditorShell/output/ScoreFilePanels'
import {
  createRecognitionBatch,
  type RecognitionBatch
} from '../../../packages/lxm-editor-react/src/EditorShell/recognition/batch'
import type { ScoreRecognition } from '../../../packages/lxm-editor-react/src/score-recognition'
import * as scoreFile from '../../../packages/lxm-editor-react/src/EditorShell/output/score-file'
import { createEditorDraftCoordinator } from '../../../packages/lxm-editor-react/src/EditorShell/session/editor-draft-coordinator'
import {
  useScoreFileFlow,
  type BoundScoreFile
} from '../../../packages/lxm-editor-react/src/EditorShell/output/use-score-file-flow'
import type {
  EditorHost,
  EditorHostFile,
  EditorHostResult
} from '../../../packages/lxm-editor-react/src/editor-host'
import { captureEditorVersion } from '../../../packages/lxm-editor-react/src/EditorShell/session/editor-session-version'
import {
  decodeScoreFile,
  serializeScoreFile
} from '../../../packages/lxm-editor-react/src/EditorShell/output/score-file'
import {
  createBlankScore,
  newScoreSignatures,
  newScoreTonics
} from '../../../packages/lxm-editor-react/src/EditorShell/output/new-score'

const harness = vi.hoisted(() => ({ values: [] as unknown[], cursor: 0 }))
vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  useState: (initial: unknown) => {
    const index = harness.cursor++
    if (!(index in harness.values))
      harness.values[index] =
        typeof initial === 'function' ? initial() : initial
    return [
      harness.values[index],
      (next: unknown) => {
        harness.values[index] = next
      }
    ]
  },
  useRef: (initial: unknown) => {
    const index = harness.cursor++
    if (!(index in harness.values)) harness.values[index] = { current: initial }
    return harness.values[index]
  },
  useEffect: (effect: () => void) => effect(),
  useSyncExternalStore: (_subscribe: unknown, snapshot: () => unknown) =>
    snapshot()
}))

beforeEach(() => {
  harness.values = []
  harness.cursor = 0
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

type NodeProps = {
  children?: ReactNode
  onClick?: () => void
  onChange?: (event: unknown) => void
  type?: string
  disabled?: boolean
  'data-initial-focus'?: boolean
}
const nodes = (tree: ReactNode): ReactElement<NodeProps>[] => {
  if (Array.isArray(tree)) return tree.flatMap(nodes)
  if (!isValidElement<NodeProps>(tree)) return []
  return [tree, ...nodes(tree.props.children)]
}
const rename = (
  session: ReturnType<typeof createEditorSession>,
  title: string
) => {
  const current = session.getState().document!.score
  expect(
    session.getState().execute({
      type: LXMScoreCommandEnum.SetNotationInfo,
      title,
      arranger: current.arranger,
      keySignature: current.keySignature
    })?.ok
  ).toBe(true)
}

function importHarness() {
  const session = createEditorSession(EXAMPLE_MVP_7_2_DOCUMENT)
  const canContinue = vi.fn(() => true)
  const onOpen = vi.fn()
  const render = () => {
    harness.cursor = 0
    return nodes(
      ScoreImportModal({ session, canContinue, onClose: vi.fn(), onOpen })
    )
  }
  const serialized = serializeScoreFile(EXAMPLE_MVP_7_2_DOCUMENT)
  if (!serialized.ok) throw new Error('示例曲谱无法序列化')
  const bytes = new TextEncoder().encode(serialized.text).buffer
  const open = () =>
    render().find((node) => node.props.children === '打开曲谱')!.props
  const choose = () => {
    let resolve!: (bytes: ArrayBuffer) => void
    const reading = new Promise<ArrayBuffer>((done) => {
      resolve = done
    })
    const input = render().find((node) => node.props.type === 'file')!
    input.props.onChange!({
      currentTarget: {
        files: [
          {
            size: bytes.byteLength,
            name: '同名.LxM',
            arrayBuffer: () => reading
          }
        ],
        value: '同名.LxM'
      }
    })
    return async () => {
      resolve(bytes)
      await reading
      await Promise.resolve()
    }
  }
  return { session, canContinue, onOpen, open, choose }
}

function desktopFileHarness() {
  const session = createEditorSession(EXAMPLE_MVP_7_2_DOCUMENT)
  const host = {
    openScore: vi.fn<EditorHost['openScore']>(),
    saveScore: vi.fn<EditorHost['saveScore']>(),
    writeOutput: vi.fn<EditorHost['writeOutput']>(),
    print: vi.fn<EditorHost['print']>(),
    onAction: vi.fn<EditorHost['onAction']>(),
    resolveClose: vi.fn<EditorHost['resolveClose']>()
  } satisfies EditorHost
  const boundFileRef = { current: undefined as BoundScoreFile | undefined }
  const useFileFlowForTest = () => {
    harness.cursor = 0
    return useScoreFileFlow({ session, host, boundFileRef })
  }
  return { session, host, render: useFileFlowForTest, boundFileRef }
}

/** 保留真实字节解码、面板回调和会话替换链路。下载仅模拟浏览器接受请求，不代表文件已落盘。 */
function recognitionHarness(tempoBpm?: number, recognition?: RecognitionBatch) {
  const session = createEditorSession(EXAMPLE_MVP_7_2_DOCUMENT)
  const score = createBlankScore({
    title: '识谱整谱',
    arranger: '编谱人',
    tonality: { version: 1, mode: 'major', tonic: 'G' },
    timeSignature: { numerator: 3, denominator: 4 }
  })
  if (tempoBpm !== undefined) score.score.tempoBpm = tempoBpm
  const encoded = serializeScoreFile(score)
  if (!encoded.ok) throw new Error(encoded.errors.join('\n'))
  const bytes = new TextEncoder().encode(encoded.text).buffer
  const trigger = {
    isConnected: true,
    focus: vi.fn()
  } as unknown as HTMLElement
  const isBlocked = vi.fn(() => false)
  const onBlocked = vi.fn()
  const download = vi.spyOn(scoreFile, 'downloadScoreFile').mockReturnValue({
    ok: true,
    name: '导出副本.lxm'
  })
  vi.stubGlobal('requestAnimationFrame', (run: FrameRequestCallback) => run(0))
  const render = function useFileFlowForTest() {
    harness.cursor = 0
    return useScoreFileFlow({ session, isBlocked, onBlocked, recognition })
  }
  const panel = () => {
    const flow = render()
    const tree = nodes(
      ScoreFilePanels({ flow, session, document: session.getState().document })
    )
    const modal = tree.find((node) => node.type === ScoreImportModal)
    if (!modal) return tree
    // 模拟新打开的预览组件挂载，沿用上层文件流程的 hook 状态。
    harness.values.length = harness.cursor
    return nodes(
      ScoreImportModal(modal.props as Parameters<typeof ScoreImportModal>[0])
    )
  }
  const preview = (
    data = bytes,
    version = captureEditorVersion(session.getState())
  ) => {
    render().openRecognizedScore('整谱.lxm', data, version, trigger)
  }
  const click = (label: string) => {
    const button = panel().find((node) => node.props.children === label)
    expect(button?.props.disabled).not.toBe(true)
    button!.props.onClick!()
  }
  const open = () => {
    preview()
    click('确认打开')
  }
  const status = () => selectScoreFileStatus(session.getState())
  return {
    session,
    score,
    trigger,
    isBlocked,
    onBlocked,
    download,
    render,
    panel,
    preview,
    click,
    open,
    status
  }
}

describe('识谱成品与编辑器文件保护', () => {
  function conversion() {
    vi.stubGlobal('window', new EventTarget())
    const recognize = vi.fn<ScoreRecognition['recognize']>(
      () => new Promise(() => {})
    )
    const batch = createRecognitionBatch({
      recognize,
      retrieve: vi.fn(),
      save: vi.fn()
    })
    const flow = recognitionHarness(undefined, batch)
    const navigate = vi.fn()
    const leave = () =>
      flow.render().requestNavigation('返回首页', flow.trigger, navigate)
    const canUnload = () =>
      window.dispatchEvent(new Event('beforeunload', { cancelable: true }))
    const warning = () =>
      flow
        .panel()
        .some(({ props }) =>
          String(props.children).includes('离开将中断本次转换')
        )
    batch.select([new File(['图'], '1.png')])
    flow.render()
    expect(canUnload()).toBe(true)
    void batch.submit()
    const signal = recognize.mock.calls[0][2]
    return {
      ...flow,
      batch,
      recognize,
      signal,
      navigate,
      leave,
      canUnload,
      warning
    }
  }

  it('无待导出曲谱时留下保留原连接，确认才中止并离开，不重置已保存会话', () => {
    const { leave, click, navigate, signal, canUnload, warning, recognize } =
      conversion()
    expect(leave()).toBe(false)
    expect(warning()).toBe(true)
    click('留下')
    expect(navigate).not.toHaveBeenCalled()
    expect(canUnload()).toBe(false)
    expect(signal.aborted).toBe(false)
    expect(leave()).toBe(false)
    click('确认离开')
    expect(signal.aborted).toBe(true)
    expect(recognize).toHaveBeenCalledOnce()
    expect(navigate).toHaveBeenCalledWith(false)
    expect(canUnload()).toBe(true)
    expect(leave()).toBe(true)
  })

  it('原生离开提示和标签切换均不中止，真正离开触发 pagehide 才中止', () => {
    const { signal, canUnload } = conversion()
    expect(canUnload()).toBe(false)
    window.dispatchEvent(new Event('visibilitychange'))
    expect(canUnload()).toBe(false)
    expect(signal.aborted).toBe(false)
    window.dispatchEvent(new Event('pagehide'))
    expect(signal.aborted).toBe(true)
    expect(canUnload()).toBe(true)
  })

  it('转换期间优先检查草稿，未保存曲谱仍可导出或留下，确认离开才中止', () => {
    const {
      session,
      leave,
      click,
      navigate,
      isBlocked,
      onBlocked,
      signal,
      canUnload,
      warning
    } = conversion()
    rename(session, '未导出')
    isBlocked.mockReturnValue(true)
    expect(leave()).toBe(false)
    expect(onBlocked).toHaveBeenCalledOnce()
    isBlocked.mockReturnValue(false)
    expect(leave()).toBe(false)
    expect(warning()).toBe(true)
    click('继续编辑')
    expect(leave()).toBe(false)
    click(`导出${scoreFile.SCORE_FILE_LABEL}`)
    expect(warning()).toBe(true)
    expect(canUnload()).toBe(false)
    expect(signal.aborted).toBe(false)
    click('已下载，继续')
    expect(signal.aborted).toBe(true)
    expect(navigate).toHaveBeenCalledWith(false)
    expect(canUnload()).toBe(true)
  })

  it('确认期间批次结束不再提示中断，也不会清除已到达的结果', () => {
    const { leave, click, batch, signal, canUnload, warning } = conversion()
    expect(leave()).toBe(false)
    batch.store.setState({ phase: 'ready' })
    expect(warning()).toBe(false)
    expect(canUnload()).toBe(true)
    click('确认离开')
    expect(signal.aborted).toBe(false)
    expect(batch.store.getState().phase).toBe('ready')
  })

  it('从真实字节预览整谱，默认聚焦取消，取消后回焦并保留旧谱历史', () => {
    const { session, score, trigger, preview, panel, click, render } =
      recognitionHarness()
    rename(session, '原谱')
    const previous = session.getState()
    preview()
    const tree = panel()
    const texts = tree.map(({ props }) => props.children)
    expect(texts).toContain('识谱整谱')
    expect(texts).toContain(score.score.tracks[0]!.name)
    expect(texts).toContain(score.score.tracks[0]!.measures.length)
    expect(texts).toContain('1=G')
    expect(texts).toContain('3/4')
    expect(texts[texts.indexOf('速度') + 1]).toBe('未设置')
    expect(texts).toContainEqual(['.lxm v', score.schemaVersion])
    expect(texts).toContainEqual(expect.arrayContaining(['原谱']))
    expect(tree.some(({ props }) => props.type === 'file')).toBe(false)
    expect(
      tree.find(({ props }) => props['data-initial-focus'])?.props.children
    ).toBe('取消')
    click('取消')
    expect(trigger.focus).toHaveBeenCalledOnce()
    expect(session.getState()).toBe(previous)
    render().showPanel('import', null)
    expect(render().recognizedImport).toBeUndefined()
    expect(panel().some(({ props }) => props.type === 'file')).toBe(true)
  })

  it('拒绝无效文件、取件期间改后撤销及预览期间被修改的旧快照', () => {
    const { session, preview, panel, click, render } = recognitionHarness(93)
    preview(new ArrayBuffer(0))
    expect(
      panel().some(
        ({ props }) => props.children === '识谱成品无法打开，请取消后重试。'
      )
    ).toBe(true)
    expect(
      panel().find(({ props }) => props.children === '确认打开')?.props.disabled
    ).toBe(true)
    render().cancel()
    const version = captureEditorVersion(session.getState())
    rename(session, '取件期间修改')
    session.getState().undo()
    preview(undefined, version)
    expect(render().panel).toBeUndefined()
    expect(render().notice).toContain('取件期间曲谱已变化')
    preview()
    expect(panel().some(({ props }) => props.children === '93 BPM')).toBe(true)
    const confirm = panel().find(({ props }) => props.children === '确认打开')!
    rename(session, '预览期间修改')
    confirm.props.onClick!()
    expect(render().pending).toBeUndefined()
    expect(session.getState().document?.score.title).toBe('预览期间修改')
    click('取消')
    expect(session.getState().sessionVersion).toBe(0)
  })

  it('迟到的取件回调不会将已经打开的本地文件面板切换成识谱预览', () => {
    const { session, render } = recognitionHarness()
    const { openRecognizedScore } = render()
    const version = captureEditorVersion(session.getState())
    render().showPanel('import', null)
    openRecognizedScore('整谱.lxm', new ArrayBuffer(0), version, null)
    expect(render().notice).toContain('请先完成当前文件操作')
    expect(render().panel).toBe('import')
    expect(render().recognizedImport).toBeUndefined()
  })

  it('草稿优先于待导出保护，取消换谱不改动原会话，明确放弃后新谱仍待导出', () => {
    const {
      session,
      isBlocked,
      onBlocked,
      preview,
      open,
      click,
      render,
      status
    } = recognitionHarness()
    rename(session, '未导出的原谱')
    const previous = session.getState()
    isBlocked.mockReturnValue(true)
    preview()
    expect(render().panel).toBeUndefined()
    isBlocked.mockReturnValue(false)
    preview()
    isBlocked.mockReturnValue(true)
    click('确认打开')
    expect(onBlocked).toHaveBeenCalledTimes(2)
    expect(render().pending).toBeUndefined()
    isBlocked.mockReturnValue(false)
    open()
    click('继续编辑')
    expect(session.getState()).toBe(previous)
    open()
    click('不导出并继续')
    expect(session.getState().document?.score.title).toBe('识谱整谱')
    expect(session.getState().pastEntries).toHaveLength(0)
    expect(session.getState().selection).toBeNull()
    expect(status()).toBe('pending')
  })

  it('首次主动导出取消、重下或改后撤销均保留离开保护，确认当前快照后恢复普通导出', () => {
    const { session, open, render, click, download, status } =
      recognitionHarness()
    open()
    // 工作台换谱后重建文件流程。独立订阅实际的 beforeunload，验证保护随基线切换。
    vi.stubGlobal('window', new EventTarget())
    useScoreFileFlow({
      session,
      drafts: createEditorDraftCoordinator(session.getState)
    })
    const canUnload = () =>
      window.dispatchEvent(new Event('beforeunload', { cancelable: true }))
    expect(canUnload()).toBe(false)
    render().showPanel('json', null)
    expect(download).toHaveBeenCalledOnce()
    click('继续编辑')
    expect(status()).toBe('pending')
    render().showPanel('json', null)
    click('重新下载')
    expect(download).toHaveBeenCalledTimes(3)
    rename(session, '下载之后')
    session.getState().undo()
    click('已下载')
    expect(render().error).toContain('曲谱已变化')
    expect(session.getState().fileBaseline).toBeNull()
    expect(canUnload()).toBe(false)
    render().exportJson(false)
    click('已下载')
    expect(status()).toBe('exported')
    expect(canUnload()).toBe(true)
    rename(session, '确认后继续修改')
    expect(status()).toBe('pending')
    render().showPanel('json', null)
    expect(render().downloaded).toBe('')
    render().exportJson(false)
    expect(status()).toBe('exported')
  })

  it('首次下载失败后可以重试，换回普通本地谱后导出不再等待确认', () => {
    const { session, open, render, click, download, status } =
      recognitionHarness()
    open()
    download.mockReturnValueOnce({ ok: false, errors: ['下载失败'] })
    render().showPanel('json', null)
    expect(render().error).toBe('下载失败')
    expect(render().downloaded).toBe('')
    expect(status()).toBe('pending')
    click(`导出${scoreFile.SCORE_FILE_LABEL}`)
    expect(render().downloaded).toBe('导出副本.lxm')
    click('继续编辑')
    render().requestReplacement(
      EXAMPLE_MVP_7_2_DOCUMENT,
      'file',
      captureEditorVersion(session.getState()),
      '普通文件.lxm'
    )
    click('不导出并继续')
    expect(status()).toBe('imported')
    render().showPanel('json', null)
    expect(download).toHaveBeenCalledTimes(2)
    click(`导出${scoreFile.SCORE_FILE_LABEL}`)
    expect(status()).toBe('exported')
  })

  it('未编辑就换谱也要求导出，撤回下载确认后保留旧谱，确认后为同一成品另开待导出会话', () => {
    const { session, open, click, status } = recognitionHarness()
    open()
    const previous = session.getState()
    open()
    click('导出 .lxm')
    click('继续编辑')
    expect(session.getState()).toBe(previous)
    open()
    click('导出 .lxm')
    expect(status()).toBe('pending')
    const record = vi.spyOn(session.getState(), 'recordScoreExport')
    click('已下载，继续')
    expect(record).toHaveBeenCalledWith(
      previous.document,
      previous.sessionVersion
    )
    expect(session.getState().sessionVersion).toBe(previous.sessionVersion + 1)
    expect(status()).toBe('pending')
    expect(session.getState().requiresExportConfirmation).toBe(true)
  })

  it('站内离开需确认下载，快照过期或新增草稿时禁止继续', () => {
    const { session, open, render, click, isBlocked, status } =
      recognitionHarness()
    const navigate = vi.fn()
    const leave = () => {
      expect(render().requestNavigation('返回首页', null, navigate)).toBe(false)
      click('导出 .lxm')
      expect(status()).toBe('pending')
    }
    open()
    leave()
    click('继续编辑')
    leave()
    rename(session, '保护中的修改')
    click('已下载，继续')
    expect(render().error).toContain('曲谱已变化')
    click('继续编辑')
    leave()
    isBlocked.mockReturnValue(true)
    click('已下载，继续')
    expect(navigate).not.toHaveBeenCalled()
    expect(session.getState().fileBaseline).toBeNull()
    isBlocked.mockReturnValue(false)
    leave()
    click('已下载，继续')
    expect(navigate).toHaveBeenCalledWith(false)
    expect(status()).toBe('exported')
  })

  it('桌面宿主忽略识谱预览入口', () => {
    const { session, render, host } = desktopFileHarness()
    render().openRecognizedScore(
      '整谱.lxm',
      new ArrayBuffer(0),
      captureEditorVersion(session.getState()),
      null
    )
    expect(render().panel).toBeUndefined()
    expect(host.openScore).not.toHaveBeenCalled()
    expect(selectScoreFileStatus(session.getState())).toBe('example')
  })
})

describe('曲谱文件流程', () => {
  it('读取期间新增草稿时拒绝旧候选，重新选择同名文件可以继续', async () => {
    const { canContinue, onOpen, open, choose } = importHarness()
    const finish = choose()
    canContinue.mockReturnValue(false)
    await finish()
    expect(open().disabled).toBe(true)
    expect(onOpen).not.toHaveBeenCalled()
    canContinue.mockReturnValue(true)
    await choose()()
    expect(open().disabled).toBe(false)
    open().onClick!()
    expect(onOpen).toHaveBeenCalledOnce()
  })

  it('开始读取后即使修改再撤销，候选仍然过期', async () => {
    const { session, onOpen, open, choose } = importHarness()
    const finish = choose()
    rename(session, '变化')
    session.getState().undo()
    await finish()
    expect(open().disabled).toBe(true)
    expect(onOpen).not.toHaveBeenCalled()
  })

  it('预览后文档改变，确认不会替换当前谱', async () => {
    const { session, onOpen, open, choose } = importHarness()
    await choose()()
    rename(session, '保留')
    open().onClick!()
    expect(onOpen).not.toHaveBeenCalled()
    expect(open().disabled).toBe(true)
    expect(session.getState().document?.score.title).toBe('保留')
  })

  it('草稿阻断打开文件面板及候选替换，完成后不续跑原操作', () => {
    const session = createEditorSession(EXAMPLE_MVP_7_2_DOCUMENT)
    const isBlocked = vi.fn(() => true)
    const onBlocked = vi.fn()
    const flow = useScoreFileFlow({ session, isBlocked, onBlocked })
    flow.showPanel('import', null)
    flow.showPanel('json', null)
    flow.requestReplacement(
      EXAMPLE_MVP_7_2_DOCUMENT,
      'file',
      captureEditorVersion(session.getState())
    )
    expect(onBlocked).toHaveBeenCalledTimes(3)
    isBlocked.mockReturnValue(false)
    harness.cursor = 0
    expect(
      useScoreFileFlow({ session, isBlocked, onBlocked }).panel
    ).toBeUndefined()
    expect(session.getState().sessionVersion).toBe(0)
  })

  it('新建调性全部可导出，空谱保留每个单位拍的可编辑位置', () => {
    expect(newScoreTonics.major).toHaveLength(12)
    expect(newScoreTonics.minor).toHaveLength(12)
    for (const [mode, tonics] of Object.entries(newScoreTonics)) {
      for (const tonic of tonics) {
        const tonality: ScoreTonalityV1 =
          mode === 'minor'
            ? { version: 1, mode, tonic, minorTonicDegree: 6 }
            : { version: 1, mode: 'major', tonic }
        const document = createBlankScore({
          title: '  调性测试  ',
          arranger: '作者 <&>',
          tonality,
          timeSignature: newScoreSignatures[2]!
        })
        expect(document.score.title).toBe('调性测试')
        expect(document.score.keySignature).toBe(
          keySignatureForTonality(tonality)
        )
        expect(readScoreTonality(document)).toMatchObject({
          kind: 'confirmed',
          tonality
        })
        const measures = document.score.tracks[0]!.measures
        expect(measures).toHaveLength(4)
        expect(
          measures.every(
            (measure) =>
              measure.beats.length === measure.timeSignature.numerator &&
              measure.beats.every(
                (beat) => beat.kind === 'notes' && !beat.notes.length
              )
          )
        ).toBe(true)
        expect(serializeScoreFile(document).ok).toBe(true)
      }
    }
  })

  it.each([
    ['standard', [64, 59, 55, 50, 45, 40]],
    ['dropD', [64, 59, 55, 50, 45, 38]],
    ['halfStepDown', [63, 58, 54, 49, 44, 39]],
    ['openG', [62, 59, 55, 50, 43, 38]],
    ['dadgad', [62, 57, 55, 50, 45, 38]]
  ] as const)('新建曲谱的 %s 调弦通过原生文件往返', (tuning, midi) => {
    const document = createBlankScore({
      title: '调弦测试',
      arranger: '',
      tonality: { version: 1, mode: 'major', tonic: 'C' },
      timeSignature: { numerator: 4, denominator: 4 },
      tuning
    })
    const strings = document.score.tracks[0]!.tuning.strings
    expect(strings.map((string) => string.midi)).toEqual(midi)
    const serialized = serializeScoreFile(document)
    if (!serialized.ok) throw new Error(serialized.errors.join('\n'))
    const restored = decodeScoreFile(
      new TextEncoder().encode(serialized.text).buffer
    )
    expect(restored).toMatchObject({ ok: true, document })
  })

  it('文件基线比较曲谱内容，过期快照与其他会话不得标记当前新修改已导出', () => {
    const session = createEditorSession(EXAMPLE_MVP_7_2_DOCUMENT)
    const read = () => selectScoreFileStatus(session.getState())
    expect(read()).toBe('example')
    session.getState().replaceDocument(EXAMPLE_MVP_7_2_DOCUMENT, 'file')
    const baseline = session.getState()
    expect(read()).toBe('imported')
    rename(session, '编辑之后')
    expect(read()).toBe('pending')
    session
      .getState()
      .recordScoreExport(baseline.document!, baseline.sessionVersion)
    expect(read()).toBe('pending')
    rename(session, baseline.document!.score.title)
    expect(read()).toBe('exported')
    session.getState().replaceDocument(EXAMPLE_MVP_7_2_DOCUMENT, 'new')
    session
      .getState()
      .recordScoreExport(baseline.document!, baseline.sessionVersion)
    expect(read()).toBe('pending')
    expect(session.getState().selection).not.toBeNull()
  })

  it('桌面确认打开后沿用文件标识，失败和取消保留旧谱覆盖提示', async () => {
    const { session, host, render, boundFileRef } = desktopFileHarness()
    host.openScore.mockResolvedValue({
      status: 'ok',
      value: { id: 'old', name: '旧谱.lxm', bytes: new ArrayBuffer(0) }
    })
    render().showPanel('import', null)
    await Promise.resolve()
    const preview = render()
    expect(preview.nativeImport?.id).toBe('old')
    expect(boundFileRef.current).toBeUndefined()
    preview.requestReplacement(
      EXAMPLE_MVP_7_2_DOCUMENT,
      'file',
      preview.nativeImport!.version,
      '旧谱.lxm',
      7
    )
    expect(boundFileRef.current).toMatchObject({ id: 'old', sourceVersion: 7 })
    rename(session, '改过的谱')

    host.saveScore
      .mockResolvedValueOnce({ status: 'cancelled' })
      .mockResolvedValueOnce({ status: 'error', message: '磁盘写入失败' })
    await render().saveNative()
    await render().saveNative()
    expect(host.saveScore).toHaveBeenCalledTimes(2)
    expect(host.saveScore).toHaveBeenLastCalledWith(
      expect.objectContaining({ fileId: 'old', confirmUpgrade: true })
    )
    expect(selectScoreFileStatus(session.getState())).toBe('pending')
    expect(boundFileRef.current).toMatchObject({ id: 'old', sourceVersion: 7 })

    host.saveScore.mockResolvedValueOnce({
      status: 'ok',
      value: { id: 'copy', name: '副本.lxm' }
    })
    await render().saveNative(true)
    expect(host.saveScore).toHaveBeenLastCalledWith(
      expect.objectContaining({ fileId: undefined, confirmUpgrade: false })
    )
    expect(selectScoreFileStatus(session.getState())).toBe('exported')
    expect(boundFileRef.current).toMatchObject({ id: 'copy' })
  })

  it('保存并关闭时按系统回执记录实际快照，新修改阻止关闭', async () => {
    const { session, host, render } = desktopFileHarness()
    rename(session, '保存时的曲名')
    render().requestClose()
    let finish!: (result: EditorHostResult<EditorHostFile>) => void
    host.saveScore.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve
      })
    )
    const saving = render().saveNative(false, true)
    rename(session, '等待期间修改的曲名')
    finish({ status: 'ok', value: { id: 'saved', name: '测试.lxm' } })
    await saving

    expect(host.resolveClose).not.toHaveBeenCalled()
    expect(render().error).toContain('保存期间曲谱已变化')
    expect(session.getState().fileBaseline?.document.score.title).toBe(
      '保存时的曲名'
    )
    expect(selectScoreFileStatus(session.getState())).toBe('pending')
  })
})
