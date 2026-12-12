import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState
} from 'react'
import {
  createEditorSession,
  decodeScoreFile,
  LxmEditorFileActions,
  type EditorHostAction,
  type EditorSession,
  type LxmEditorFileActionControls
} from '@liuxianmao/lxm-editor-react'
import type {
  DesktopBridge,
  LibraryEntry,
  LibraryOutcome,
  ScoreCandidate
} from '../electron/library-types.cjs'
import {
  LibraryDialogs,
  type LibraryDialogState,
  type Preview,
  type ScoreSelection
} from './LibraryDialogs'
import { summarizeScore } from './library-score'
import { LibraryView } from './LibraryView'

function inspect(file: ScoreCandidate, selection: ScoreSelection) {
  const checked = decodeScoreFile(file.bytes)
  if (!checked.ok) return { error: checked.errors.join('；') }
  const preview: Preview = {
    kind: 'preview',
    file,
    selection,
    document: checked.document,
    summary: summarizeScore(checked.document),
    sourceVersion: checked.upgraded ? checked.sourceVersion : undefined
  }
  return { preview }
}

type LibraryScreenProps = {
  bridge: DesktopBridge
  onOpen(session: EditorSession): void
  observeOutcome(result: LibraryOutcome<unknown>): void
  listen(listener: (action: EditorHostAction) => void): () => void
  revision: number
}

export function LibraryScreen(props: LibraryScreenProps) {
  const [newSession] = useState(() => createEditorSession())
  // 谱库复用 Web 的新建弹窗、字段校验和文档写入。仅在写入成功后将同一会话交给编辑器，
  // 让调性、拍号和调弦随曲谱进入工作区，并沿用新谱尚未关联磁盘文件的保存流程。
  return (
    <LxmEditorFileActions
      session={newSession}
      onReplacement={() => props.onOpen(newSession)}
    >
      {({ newScore, fileDialogOpen }) => (
        <LibraryContents
          {...props}
          newScore={newScore}
          fileDialogOpen={fileDialogOpen}
        />
      )}
    </LxmEditorFileActions>
  )
}

function LibraryContents({
  bridge,
  onOpen,
  observeOutcome,
  listen,
  revision,
  newScore,
  fileDialogOpen
}: LibraryScreenProps &
  Pick<LxmEditorFileActionControls, 'newScore' | 'fileDialogOpen'>) {
  const [entries, setEntries] = useState<LibraryEntry[]>([])
  const [unavailable, setUnavailable] = useState(new Set<string>())
  const [dialog, setDialog] = useState<LibraryDialogState>()
  const [error, setError] = useState('')
  const [loadError, setLoadError] = useState('')
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const noticeTimer = useRef<number | undefined>(undefined)
  const working = useRef(false)
  const listTask = useRef<Promise<void> | null>(null)
  const previewId = useRef<string | undefined>(undefined)
  const nativeHandler = useRef<(action: EditorHostAction) => void>(() => {})

  const reload = useCallback(async () => {
    if (listTask.current) return listTask.current
    const task = (async () => {
      setLoading(true)
      const result = await bridge.listLibrary()
      if (result.status === 'ok') {
        setEntries(result.value)
        setLoadError('')
      } else if (result.status === 'error') setLoadError(result.message)
      setLoading(false)
    })()
    listTask.current = task
    try {
      await task
    } finally {
      if (listTask.current === task) listTask.current = null
    }
  }, [bridge])

  useEffect(() => {
    void reload()
  }, [reload, revision])
  useEffect(() => {
    return () => {
      window.clearTimeout(noticeTimer.current)
      if (previewId.current) void bridge.discardScore(previewId.current)
    }
  }, [bridge])

  const message = (content: string) => {
    setNotice(content)
    window.clearTimeout(noticeTimer.current)
    noticeTimer.current = window.setTimeout(() => setNotice(''), 3400)
  }
  const discardPreview = () => {
    if (previewId.current) void bridge.discardScore(previewId.current)
    previewId.current = undefined
  }
  const close = () => {
    if (working.current) return
    discardPreview()
    setDialog(undefined)
    setError('')
  }
  const run = async (operation: () => Promise<void>) => {
    if (working.current) return
    working.current = true
    setBusy(true)
    setError('')
    try {
      // 启动时允许立即发出系统打开，先等首份索引快照结束，避免争用原生文件操作。
      await listTask.current
      await operation()
    } finally {
      working.current = false
      setBusy(false)
    }
  }

  const choose = (selection: ScoreSelection) =>
    void run(async () => {
      const result =
        selection.mode === 'relocate'
          ? await bridge.relocateScore(selection.entry.id)
          : selection.mode === 'import'
            ? await bridge.importScore()
            : await bridge.openScore()
      // 取消原生选择时保留母对话框及上一份预览。新选择失败只替换预览，不触碰库或原件。
      if (result.status === 'cancelled') return
      discardPreview()
      if (result.status === 'error') {
        setDialog({ kind: 'selectError', selection })
        setError(result.message)
        return
      }
      const { preview, error: invalid } = inspect(result.value, selection)
      if (preview) {
        previewId.current = result.value.id
        setDialog(preview)
      } else {
        void bridge.discardScore(result.value.id)
        setDialog({
          kind: 'selectError',
          selection,
          file: { name: result.value.name, path: result.value.path }
        })
        setError(invalid)
      }
    })

  const accept = async (preview: Preview, fromLibrary = false) => {
    const { file, summary, document, sourceVersion, selection } = preview
    const result = await bridge.acceptScore(file.id, summary)
    if (result.status !== 'ok')
      return result.status === 'error'
        ? result.message
        : '操作已取消，请重新选择曲谱。'
    previewId.current = undefined
    observeOutcome(result.value)
    if (selection.mode === 'import') {
      setDialog(undefined)
      await reload()
      message(
        file.registered
          ? '已确认登记。'
          : `已将「${summary.title.trim() || file.name}」加入谱库。`
      )
      return
    }
    const session = createEditorSession()
    // 用已确认的窗口令牌建立编辑会话。普通保存沿用令牌关联的库内条目，即使外部原件后来不可用。
    // 直接打开已有库内条目不属于导入操作；显式选择外部文件仍沿用原来的成功反馈。
    const loaded = session.replaceDocument(document, {
      kind: 'file',
      file: result.value.file,
      sourceVersion,
      showImportNotice: !fromLibrary
    })
    if (!loaded.ok) return loaded.errors.join('；')
    onOpen(session)
  }

  const open = (entry: LibraryEntry) =>
    void run(async () => {
      const fail = (message: string) => {
        if (entry.path)
          setUnavailable((previous) => new Set(previous).add(entry.id))
        setDialog({ kind: 'openError', entry })
        setError(message)
      }
      const result = await bridge.openLibraryScore(entry.id)
      if (result.status !== 'ok') {
        if (result.status === 'error') fail(result.message)
        return
      }
      const { preview, error: invalid } = inspect(result.value, {
        mode: 'open'
      })
      if (preview) {
        previewId.current = result.value.id
        const failure = await accept(preview, true)
        if (failure) fail(failure)
      } else {
        void bridge.discardScore(result.value.id)
        fail(invalid)
      }
    })

  const update = (
    action: 'rename' | 'remove',
    entry: LibraryEntry,
    name = ''
  ) =>
    void run(async () => {
      const result =
        action === 'rename'
          ? await bridge.renameLibraryScore(entry.id, name)
          : await bridge.removeLibraryScore(entry.id)
      if (result.status === 'error') setError(result.message)
      if (result.status !== 'ok') return
      setDialog(undefined)
      await reload()
      message(action === 'rename' ? '已更新库内显示名。' : '已从谱库移除。')
    })

  useLayoutEffect(() => {
    nativeHandler.current = (action) => {
      if (action === 'close') bridge.resolveClose(!working.current)
      // 新建弹窗挂载在谱库之外，系统菜单的打开命令也要等弹窗关闭，避免覆盖正在填写的表单。
      if (action === 'open' && !working.current && !dialog && !fileDialogOpen)
        choose({ mode: 'open' })
    }
  })
  useLayoutEffect(
    () => listen((action) => nativeHandler.current(action)),
    [listen]
  )

  return (
    <>
      {/* 复用弹窗以 Portal 挂到页面上，填写时暂停谱库背景的键盘与点击操作，关闭后由共享流程恢复入口焦点。 */}
      <div inert={fileDialogOpen}>
        <LibraryView
          entries={entries}
          unavailable={unavailable}
          busy={busy}
          loading={loading}
          loadError={loadError}
          notice={notice}
          onNew={newScore}
          onImport={() => choose({ mode: 'import' })}
          onOpen={open}
          onReload={() => void reload()}
          onManage={(kind, entry) => {
            setError('')
            setDialog({ kind, entry })
          }}
        />
      </div>
      {dialog && (
        <LibraryDialogs
          key={dialog.kind}
          state={dialog}
          busy={busy}
          error={error}
          onClose={close}
          onChoose={choose}
          onOpen={open}
          onAccept={(preview) =>
            void run(async () => {
              setError((await accept(preview)) ?? '')
            })
          }
          onRename={(entry, name) => update('rename', entry, name)}
          onRemove={(entry) => update('remove', entry)}
        />
      )}
    </>
  )
}
