'use client'

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject
} from 'react'
import type { ILXMDocument } from '@liuxianmao/lxm-editor'
import type { StoreApi } from 'zustand/vanilla'
import {
  selectScoreFileStatus,
  type EditorStoreState
} from '../../stores/editor-store'
import type { EditorDraftCoordinator } from '../session/editor-draft-coordinator'
import type { RecognitionBatch } from '../recognition/batch'
import type { EditorHost, EditorHostFile } from '../../editor-host'
import {
  captureEditorVersion,
  sameEditorSession,
  sameEditorVersion,
  type EditorSessionVersion
} from '../session/editor-session-version'
import {
  downloadScoreFile,
  SCORE_FILE_LABEL,
  serializeScoreFile
} from './score-file'

const noSubscription = () => () => {}
export type ScoreFilePanel = 'new' | 'import' | 'json'
type PendingAction = {
  kind: 'replacement' | 'navigation' | 'recognition'
  label: string
  version: EditorSessionVersion
  run: (discard: boolean) => void
  onCancel?: () => void
}
export type BoundScoreFile = EditorHostFile &
  Pick<EditorSessionVersion, 'sessionId' | 'sessionVersion'> & {
    sourceVersion?: number
  }
export type NativeImport = EditorHostFile & {
  bytes: ArrayBuffer
  path?: string
  version: EditorSessionVersion
}
export type RecognizedImport = Pick<NativeImport, 'name' | 'bytes' | 'version'>
type Download = {
  name: string
  /** 只有识谱首次导出需要等用户确认。普通下载和桌面另存沿用原有回执。 */
  version?: EditorSessionVersion
}

export function useScoreFileFlow({
  session,
  drafts,
  recognition,
  isBlocked,
  onBlocked,
  onReplacement,
  onNotice,
  host,
  boundFileRef
}: {
  session: StoreApi<EditorStoreState>
  drafts?: EditorDraftCoordinator
  recognition?: RecognitionBatch
  isBlocked?: () => boolean
  onBlocked?: (trigger: HTMLElement | null, afterDiscard?: () => void) => void
  onReplacement?: () => void
  onNotice?: (type: 'success' | 'warning', content: string) => void
  host?: EditorHost
  boundFileRef?: RefObject<BoundScoreFile | undefined>
}) {
  // 取回的字节只属于本次预览。关窗、草稿阻断或进入旧谱保护时一起释放，避免污染下次本地导入。
  const [opened, setOpened] = useState<ScoreFilePanel | RecognizedImport>()
  // 取件回调可能来自点击时的旧渲染，须同步判断文件面板是否已被后续操作占用。
  const panelOpen = useRef(false)
  const setPanel = (next: typeof opened) => {
    panelOpen.current = !!next
    setOpened(next)
  }
  const recognizedImport = typeof opened === 'object' ? opened : undefined
  const panel = typeof opened === 'object' ? 'import' : opened
  const [pending, setPending] = useState<PendingAction>()
  const [download, setDownload] = useState<Download>()
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [nativeImport, setNativeImport] = useState<NativeImport>()
  const [saving, setSaving] = useState(false)
  const showNotice = (type: 'success' | 'warning', content: string) => {
    if (onNotice) onNotice(type, content)
    else setNotice(content)
  }
  const origin = useRef<HTMLElement | null>(null)
  const pendingRef = useRef<PendingAction | undefined>(undefined)
  const nativeTask = useRef<object | null>(null)
  const previewId = useRef<string | undefined>(undefined)
  const allowUnload = useRef(false)
  const allowPageUnload = () => {
    allowUnload.current = true
  }

  // 是否拦截必须在操作当下读批次，不能依赖上次渲染时的进度，侧栏收起也不影响保护。
  const converting = () =>
    !host && recognition?.store.getState().phase === 'running'
  // 弹窗内只订阅是否转换中，逐页进度不重绘整个编辑器。等待确认时结束便撤下中断提示。
  const recognizing = useSyncExternalStore(
    recognition?.store.subscribe ?? noSubscription,
    converting,
    converting
  )
  // 曲谱、未应用草稿和转换共用一份浏览器提示。beforeunload 仍可被用户取消，
  // 只有 pagehide 才说明实际离开（含进入往返缓存），切换标签页不会触发中止。
  useEffect(() => {
    if ((!drafts && !recognition) || host) return
    const needsProtection = () =>
      recognition?.store.getState().phase === 'running' ||
      selectScoreFileStatus(session.getState()) === 'pending' ||
      !!drafts?.isOutputBlocked()
    const handleUnload = (event: BeforeUnloadEvent) => {
      if (allowUnload.current || !needsProtection()) return
      event.preventDefault()
      event.returnValue = ''
    }
    let listening = false
    const sync = () => {
      const protect = needsProtection()
      if (protect === listening) return
      listening = protect
      if (protect) window.addEventListener('beforeunload', handleUnload)
      else window.removeEventListener('beforeunload', handleUnload)
    }
    const unsubscribeSession = session.subscribe((state, prev) => {
      if (
        state.document !== prev.document ||
        state.fileBaseline !== prev.fileBaseline
      )
        sync()
    })
    const unsubscribeDrafts = drafts?.subscribe(sync)
    const unsubscribeRecognition = recognition?.store.subscribe(
      (state, prev) => {
        if (state.phase !== prev.phase) sync()
      }
    )
    if (recognition)
      window.addEventListener('pagehide', recognition.cancelConversion)
    sync()
    return () => {
      unsubscribeSession()
      unsubscribeDrafts?.()
      unsubscribeRecognition?.()
      window.removeEventListener('beforeunload', handleUnload)
      if (recognition)
        window.removeEventListener('pagehide', recognition.cancelConversion)
    }
  }, [session, drafts, host, recognition])

  useEffect(
    () => () => {
      nativeTask.current = null
      if (previewId.current) host?.discardOpenScore?.(previewId.current)
      previewId.current = undefined
    },
    [session, host]
  )

  const checkDrafts = (trigger = origin.current, afterDiscard?: () => void) => {
    if (!isBlocked?.()) return true
    setPanel(undefined)
    setDownload(undefined)
    onBlocked?.(trigger, afterDiscard)
    return false
  }

  const cancel = () => {
    if (saving) return
    if (previewId.current) host?.discardOpenScore?.(previewId.current)
    previewId.current = undefined
    const trigger = origin.current
    setPanel(undefined)
    setNativeImport(undefined)
    setPending(undefined)
    pendingRef.current?.onCancel?.()
    pendingRef.current = undefined
    setDownload(undefined)
    setError('')
    // 等工作区的浮层协调器解除背景 inert，再恢复文件菜单入口焦点。
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        if (trigger?.isConnected) trigger.focus({ preventScroll: true })
      })
    )
  }

  const openNative = async () => {
    if (!host) return
    const version = captureEditorVersion(session.getState())
    const task = {}
    nativeTask.current = task
    try {
      const result = await host.openScore()
      if (nativeTask.current !== task) {
        if (result.status === 'ok') host.discardOpenScore?.(result.value.id)
        return
      }
      if (result.status === 'error') showNotice('warning', result.message)
      if (result.status !== 'ok') return
      // 系统对话框打开后，任何文档变更都会使这次换谱意图失效。
      if (!sameEditorVersion(session.getState(), version)) {
        host.discardOpenScore?.(result.value.id)
        showNotice('warning', '选择文件期间曲谱已变化，请重新打开。')
        return
      }
      if (!checkDrafts()) {
        host.discardOpenScore?.(result.value.id)
        return
      }
      previewId.current = result.value.id
      setNativeImport({ ...result.value, version })
      setPanel('import')
    } catch {
      if (nativeTask.current === task)
        showNotice('warning', '暂时无法打开曲谱文件，请重试。')
    } finally {
      if (nativeTask.current === task) nativeTask.current = null
    }
  }

  const showPanel = (next: ScoreFilePanel, trigger: HTMLElement | null) => {
    if (host && (nativeTask.current || panel || pendingRef.current)) return
    if (!checkDrafts(trigger)) return
    origin.current =
      trigger?.closest('[inert]') &&
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : trigger
    setError('')
    setNotice('')
    if (host && next === 'import') void openNative()
    else setPanel(next)
    // 识谱首次主动导出与原型一致，直接在菜单点击中发起下载，失败时保留导出面板供重试。
    if (
      !host &&
      next === 'json' &&
      session.getState().requiresExportConfirmation
    )
      exportJson(false)
  }

  const openRecognizedScore = (
    name: string,
    bytes: ArrayBuffer,
    version: EditorSessionVersion,
    trigger: HTMLElement | null
  ): void => {
    // 桌面打开必须经过本机登记。官网异步取件也不能顶掉取件期间打开的其他文件弹窗。
    if (host) return
    if (panelOpen.current || pendingRef.current) {
      showNotice('warning', '请先完成当前文件操作，再重新打开识谱预览。')
      return
    }
    if (!sameEditorVersion(session.getState(), version)) {
      showNotice('warning', '取件期间曲谱已变化，请重新打开识谱预览。')
      return
    }
    if (!checkDrafts(trigger)) return
    origin.current = trigger
    setError('')
    setNotice('')
    setPanel({ name, bytes, version })
  }

  const confirmLeave = (action: PendingAction) => {
    setPanel(undefined)
    setNativeImport(undefined)
    setDownload(undefined)
    setError('')
    pendingRef.current = action
    setPending(action)
  }

  const requestReplacement = (
    document: ILXMDocument,
    source: 'file' | 'new' | 'recognized',
    version: EditorSessionVersion,
    filename?: string,
    sourceVersion?: number
  ) => {
    if (
      host &&
      (source === 'recognized' || nativeTask.current || pendingRef.current)
    )
      return
    if (!checkDrafts()) return
    const current = session.getState()
    if (!sameEditorVersion(current, version)) {
      cancel()
      showNotice('warning', '当前曲谱已变化，请重新发起操作。')
      return
    }
    const replace = async () => {
      const candidate = source === 'file' ? nativeImport : undefined
      if (candidate && host?.confirmOpenScore) {
        // 先完成换谱保护，才允许桌面复核已预览的文件版本并登记；等待时仍保留预览与旧会话。
        const task = {}
        nativeTask.current = task
        setNativeImport(candidate)
        setPanel('import')
        setError('')
        setSaving(true)
        try {
          const result = await host.confirmOpenScore(candidate, document)
          if (nativeTask.current !== task) return
          if (result.status !== 'ok') {
            setError(
              result.status === 'error'
                ? result.message
                : '打开已取消，请重新选择文件。'
            )
            return
          }
          previewId.current = undefined
          if (!sameEditorVersion(session.getState(), version)) {
            setError('打开期间曲谱已变化，请取消后重新打开。')
            return
          }
        } catch {
          if (nativeTask.current === task)
            setError('暂时无法打开曲谱文件，请重试。')
          return
        } finally {
          if (nativeTask.current === task) {
            nativeTask.current = null
            setSaving(false)
          }
        }
      }
      const result = session
        .getState()
        .replaceDocument(document, source, filename)
      if (result.ok) {
        if (boundFileRef) {
          const { sessionId, sessionVersion } = session.getState()
          boundFileRef.current = candidate
            ? {
                id: candidate.id,
                name: candidate.name,
                sourceVersion,
                sessionId,
                sessionVersion
              }
            : undefined
        }
        setPanel(undefined)
        setNativeImport(undefined)
        onReplacement?.()
      } else setError(result.errors.join('；'))
    }
    if (selectScoreFileStatus(current) === 'pending') {
      confirmLeave({
        kind: 'replacement',
        label: source === 'new' ? '新建曲谱' : `打开「${filename}」`,
        run: replace,
        version
      })
    } else void replace()
  }

  const requestNavigation = (
    label: string,
    trigger: HTMLElement | null,
    run: PendingAction['run'],
    afterDiscard?: () => void
  ) => {
    if (host && (nativeTask.current || panel || pendingRef.current))
      return false
    if (!checkDrafts(trigger, afterDiscard)) return false
    const current = session.getState()
    const unsaved = selectScoreFileStatus(current) === 'pending'
    if (!unsaved && !converting()) return true
    origin.current = trigger
    confirmLeave({
      // 已有待导出曲谱时在原对话框说明中断后果，下载和取消都不打断连接。
      // 仅识谱需要确认时不提供放弃曲谱选项，避免重置已保存的官网会话。
      kind: unsaved ? 'navigation' : 'recognition',
      label,
      run,
      version: captureEditorVersion(current)
    })
    return false
  }

  const requestClose = () => {
    if (!host) return
    // 系统只等待本次请求的响应。其他文件操作或草稿对话框结束后可再次尝试关闭。
    if (
      nativeTask.current ||
      panel ||
      pendingRef.current ||
      !checkDrafts(null)
    ) {
      host.resolveClose(false)
      return
    }
    const state = session.getState()
    if (selectScoreFileStatus(state) !== 'pending') {
      host.resolveClose(true)
      return
    }
    origin.current = null
    confirmLeave({
      kind: 'navigation',
      label: '关闭窗口',
      run: () => host.resolveClose(true),
      version: captureEditorVersion(state),
      onCancel: () => host.resolveClose(false)
    })
  }

  const currentAction = () => {
    const action = pendingRef.current
    if (!action) return
    // 留在确认框期间仍可能有宿主写入或文件替换，下载与继续离开都重新核对原版本。
    if (!sameEditorVersion(session.getState(), action.version)) {
      setDownload(undefined)
      setError('当前曲谱已变化，请继续编辑后重新发起此操作。')
      return
    }
    if (!checkDrafts()) {
      action.onCancel?.()
      setPending(undefined)
      pendingRef.current = undefined
      return
    }
    return action
  }

  /** 浏览器只报告下载已发起。首次确认时以下载瞬间的快照为准，即使编辑后撤销也需要重下。 */
  const recordConfirmedDownload = () => {
    if (!download) return false
    const { version } = download
    if (!version) return true
    const current = session.getState()
    if (!version.document || !sameEditorVersion(current, version)) {
      setDownload(undefined)
      setError('下载期间曲谱已变化，请重新导出。')
      return false
    }
    current.recordScoreExport(version.document, version.sessionVersion)
    return true
  }

  const confirmExport = () => {
    if (panel !== 'json' || !download?.version || !checkDrafts()) return
    if (recordConfirmedDownload()) cancel()
  }

  const finishLeave = (discard: boolean) => {
    const action = currentAction()
    if (
      !action ||
      (host && nativeTask.current) ||
      (action.kind !== 'recognition' && !discard && !recordConfirmedDownload())
    )
      return
    pendingRef.current = undefined
    setPending(undefined)
    setDownload(undefined)
    setError('')
    // 确认期间仍可能收到终态。这里只中止仍在进行的转换，换谱与取件都不受影响。
    if (!host && action.kind !== 'replacement') recognition?.cancelConversion()
    action.run(discard)
  }

  const saveNative = async (
    saveAs = false,
    forLeave = false,
    trigger: HTMLElement | null = null
  ) => {
    if (
      !host ||
      nativeTask.current ||
      panel ||
      (!forLeave && pendingRef.current)
    )
      return
    const action = forLeave ? currentAction() : undefined
    if (forLeave ? !action : !checkDrafts(trigger)) return
    const state = session.getState()
    if (!state.document) return
    const version = captureEditorVersion(state)
    const report = (message: string) => {
      if (action) setError(message)
      else showNotice('warning', message)
    }
    const serialized = serializeScoreFile(state.document)
    if (!serialized.ok) {
      report(serialized.errors.join('；'))
      return
    }
    const existing = boundFileRef?.current
    const bound =
      !saveAs &&
      existing?.sessionId === version.sessionId &&
      existing.sessionVersion === version.sessionVersion
        ? existing
        : undefined
    const task = {}
    nativeTask.current = task
    setSaving(true)
    setError('')
    try {
      const exportCopy = saveAs && host.exportScore
      const result = exportCopy
        ? await exportCopy({
            suggestedName: serialized.name,
            text: serialized.text
          })
        : await host.saveScore({
            fileId: bound?.id,
            suggestedName: serialized.name,
            text: serialized.text,
            confirmUpgrade: bound?.sourceVersion !== undefined
          })
      const current = session.getState()
      if (nativeTask.current !== task || !sameEditorSession(current, version))
        return
      if (result.status === 'error') report(result.message)
      if (result.status !== 'ok') return
      // 桌面另存只输出副本，不切换谱库条目，也不清除待保存状态。离开确认中的另存完成后，
      // 仍可重试保存到谱库、继续编辑或明确放弃；只有库内保存成功可以自动继续。
      if (exportCopy) {
        if (action) setDownload({ name: result.value.name })
        else showNotice('success', `已另存「${result.value.name}」。`)
        return
      }
      if (boundFileRef)
        boundFileRef.current = {
          ...result.value,
          sessionId: version.sessionId,
          sessionVersion: version.sessionVersion
        }
      // 记录真正落盘的快照。保存期间的新编辑仍然待保存，不能随关闭或换谱一起放弃。
      current.recordScoreExport(state.document, version.sessionVersion)
      if (action) {
        if (
          selectScoreFileStatus(session.getState()) === 'pending' ||
          !sameEditorVersion(session.getState(), version)
        ) {
          report('保存期间曲谱已变化，请继续编辑后重新发起此操作。')
          return
        }
        if (!currentAction()) return
        pendingRef.current = undefined
        setPending(undefined)
        action.run(false)
      } else showNotice('success', `已保存「${result.value.name}」。`)
    } catch {
      if (
        nativeTask.current === task &&
        sameEditorSession(session.getState(), version)
      )
        report('暂时无法保存曲谱文件，请重试。')
    } finally {
      if (nativeTask.current === task) {
        nativeTask.current = null
        setSaving(false)
      }
    }
  }

  const exportJson = (forLeave: boolean) => {
    if (forLeave ? !currentAction() : !checkDrafts()) return
    const state = session.getState()
    if (!state.document) return
    setDownload(undefined)
    setError('')
    const result = downloadScoreFile(state.document)
    if (!result.ok) {
      setError(result.errors.join('；'))
      return
    }
    // 同一次识谱打开可能从未留下本地副本。主动导出、换谱和离开均在确认后才建立首个基线。
    if (!host && state.requiresExportConfirmation) {
      setDownload({ name: result.name, version: captureEditorVersion(state) })
      return
    }
    // 普通导入、新建以及首次确认后的后续下载保持原来的基线更新时机。
    session.getState().recordScoreExport(state.document, state.sessionVersion)
    if (forLeave) setDownload({ name: result.name })
    else {
      cancel()
      showNotice('success', `已发起${SCORE_FILE_LABEL}下载「${result.name}」。`)
    }
  }

  const isNativeBusy = () => nativeTask.current !== null
  return {
    panel,
    pending,
    recognizing,
    downloaded: download?.name ?? '',
    error,
    notice,
    nativeImport,
    recognizedImport,
    saving,
    host,
    isNativeBusy,
    cancel,
    showPanel,
    openRecognizedScore,
    requestReplacement,
    requestNavigation,
    requestClose,
    finishLeave,
    confirmExport,
    exportJson,
    saveNative,
    checkDrafts,
    allowPageUnload
  }
}
