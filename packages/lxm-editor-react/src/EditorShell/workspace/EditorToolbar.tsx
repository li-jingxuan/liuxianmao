'use client'
import {
  type ComponentProps,
  type ReactNode,
  type Ref,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore
} from 'react'
import { Alert, Button, Tooltip } from 'antd'
import { DeleteOutlined, RedoOutlined, UndoOutlined } from '@ant-design/icons'
import { Headphones } from 'lucide-react'
import {
  LXMScoreCommandEnum,
  LXM_TUPLET_RATIOS,
  type ILXMRhythm,
  type MusicTextRange,
  type RhythmPatternTarget
} from '@liuxianmao/lxm-editor'
import {
  useEditorSessionStore,
  useEditorStore
} from '../../stores/editor-store'
import { MusicAssetIcon } from '../../resources/MusicAssetIcon'
import type { MusicControlIcon } from '../../resources/MusicAssetIcon'
import {
  deriveEditorToolState,
  type ToolAvailability
} from '../tools/editor-tool-state'
import { ShortcutHint } from '../session/EditorShortcutReference'
import {
  RhythmPatternPanel,
  useSharedRhythmPatternBusy
} from '../tools/RhythmPatternPanel'
import {
  MeasureBoundary,
  resolveMeasureControlTarget
} from '../tools/MeasureBoundary'
import { MeasureActions } from '../tools/MeasureActions'
import {
  MeasureSymbols,
  resolveMeasureEndingId,
  type MeasureSymbolCallbacks
} from '../tools/MeasureSymbols'
import measureStyles from '../tools/MeasureControls.module.scss'
import { resolveEditorRhythmPatternTarget } from '../tools/editor-rhythm-pattern-target'
import {
  NumberedTupletToolbar,
  resolveTupletToolbarTarget,
  TupletToolbar
} from '../tools/TupletToolbar'
import {
  resolveNumberedBeatTupletTarget,
  resolveNumberedTupletTarget
} from '../tools/editor-numbered-tuplet-target'
import {
  TechniqueToolbar,
  type TechniqueToolbarController
} from '../tools/TechniqueToolbar'
import { TECHNIQUE_OPTIONS } from '../tools/technique-catalog'
import {
  techniquesInToolbarSelection,
  toolbarTechniqueAvailability
} from '../tools/technique-toolbar-model'
import {
  EditorToolPanelHost,
  type ContextToolGroup,
  type EditorToolPanelController
} from '../tools/EditorToolPanelHost'
import { createBeatPasteController } from '../tools/beat-paste-controller'
import { useEditorRuntime } from '../session/EditorSessionRuntime'
import type { EditorCommandAdapter } from '../session/editor-command-adapter'
import type {
  MeasureToolTarget,
  ToolActionHandler
} from '../tools/editor-tool-actions'
import type { ToolNavigation } from '../tools/editor-tool-catalog'
import type { SelectionRequestResult } from '../session/editor-object-selection'
import editorToolPanelStyles from '../shared/editor-tool-panel.module.scss'
import type { MusicTextTarget } from '../music-text/music-text-draft'
import { resolveEditorRhythmTarget } from '../tools/editor-rhythm-target'
import { resolveEditorChordTarget } from '../chords/editor-chord-target'
import {
  resolveQuickTechnique,
  type QuickTechnique
} from '../tools/editor-technique-target'
import { tabToolTargetReason } from '../tools/editor-tool-guard'
import {
  resolveNumberedArcOptions,
  type NumberedArcKind
} from '../tools/editor-tie-target'
import {
  NumberedArcTool,
  type NumberedArcToolController
} from '../tools/NumberedArcTool'
import {
  EditorToolSymbolButton,
  TechniqueSymbol
} from '../tools/EditorToolSymbolButton'
import symbolStyles from '../tools/EditorToolSymbolButton.module.scss'
import toolbarStyles from './EditorToolbar.module.scss'
import { PlaybackToolbar } from '../playback/PlaybackToolbar'
import type { ScorePlaybackControls } from '../playback/controller'
import { PracticeMetronomeControls } from '../playback/MetronomeControls'
import { PracticeMetronome } from '../playback/practice-metronome'

export type { EditorToolbarAction } from '../tools/editor-tool-actions'
type ToolbarContextTool = ContextToolGroup | 'numberedArc'
export interface EditorToolbarController {
  openContextTool: (
    group: ToolbarContextTool,
    anchor: HTMLElement,
    onClose: () => void,
    focusSelector?: string
  ) => boolean
  openMeasureSymbols: () => void
  closeContextTool: EditorToolPanelController['closeContextTool']
  getContextToolDisabledReason: (group: ToolbarContextTool) => string | null
}

const RHYTHMS: {
  base: ILXMRhythm['base']
  icon: MusicControlIcon
  label: string
}[] = [
  { base: 'whole', icon: 'noteWhole', label: '全音符' },
  { base: 'half', icon: 'noteHalf', label: '二分音符' },
  { base: 'quarter', icon: 'noteQuarter', label: '四分音符' },
  { base: 'eighth', icon: 'noteEighth', label: '八分音符' },
  { base: 'sixteenth', icon: 'noteSixteenth', label: '十六分音符' },
  { base: 'thirtySecond', icon: 'noteThirtySecond', label: '三十二分音符' }
]
const ToolButton = (props: ComponentProps<typeof EditorToolSymbolButton>) => (
  <EditorToolSymbolButton {...props} showDisabledReason={false} />
)

/** 桌面菜单只组织入口；预览控制器随会话存活。 */
export const EditorToolbar = ({
  ref,
  activeTarget,
  continuousRange = null,
  measureSelection,
  blocked,
  numberedBlocked,
  onAction,
  beforeAction,
  beforeRhythmPatternAction,
  execute,
  onOpenChord,
  onRhythmPatternScopeChange,
  chordEntryBlocked = false,
  contextChordOpen = false,
  sidebarCollapsed,
  onToggleSidebar,
  sidebarToggleRef,
  playback,
  onRepairJumpMark,
  onRepairRepeatEnding,
  isPlaybackEntryBlocked,
  onOpenJumpMarks,
  onOpenRepeatEnding,
  onOpenMeasureRepeat,
  onPlaceJumpMark,
  customToolbar
}: {
  ref?: Ref<EditorToolbarController>
  activeTarget: MusicTextTarget | null
  continuousRange?: MusicTextRange | null
  measureSelection?: { anchor: MeasureToolTarget; focus: MeasureToolTarget }
  blocked: boolean
  numberedBlocked: boolean
  onAction: ToolActionHandler
  beforeAction: () => void
  beforeRhythmPatternAction?: () => void
  execute: EditorCommandAdapter
  onNavigate: (destination: ToolNavigation) => SelectionRequestResult
  onOpenChord?: (target: MusicTextTarget) => void
  onRhythmPatternScopeChange?: (scope: RhythmPatternTarget | null) => void
  chordEntryBlocked?: boolean
  contextChordOpen?: boolean
  sidebarCollapsed: boolean
  onToggleSidebar: () => void
  sidebarToggleRef: Ref<HTMLButtonElement>
  playback: ScorePlaybackControls
  onRepairJumpMark: ComponentProps<typeof PlaybackToolbar>['onRepairJumpMark']
  onRepairRepeatEnding: ComponentProps<
    typeof PlaybackToolbar
  >['onRepairRepeatEnding']
  isPlaybackEntryBlocked: () => boolean
  customToolbar?: ReactNode
} & MeasureSymbolCallbacks) => {
  const session = useEditorSessionStore()
  const { drafts, modals, idPrefix } = useEditorRuntime()
  const document = useEditorStore((state) => state.document),
    selection = useEditorStore((state) => state.selection),
    numberedSelection = useEditorStore((state) => state.numberedSelection)
  const sessionVersion = useEditorStore((state) => state.sessionVersion)
  // 用实际换谱时递增的版本区分练习会话。选择、编辑及取消确认都应复用当前参数和计拍。
  const [practice] = useState(() => new PracticeMetronome())
  useLayoutEffect(() => {
    practice.reset()
    const leave = () => practice.reset()
    window.addEventListener('pagehide', leave)
    return () => {
      window.removeEventListener('pagehide', leave)
      practice.stop()
    }
  }, [practice, sessionVersion])
  const canUndo = useEditorStore((state) => state.canUndo),
    canRedo = useEditorStore((state) => state.canRedo)
  const inputRhythm = useEditorStore((state) => state.numberedInputRhythm)
  const numberedAutoAdvance = useEditorStore(
    (state) => state.numberedAutoAdvance
  )
  const inputRhythmTarget = useEditorStore(
    (state) => state.numberedInputRhythmTarget
  )
  const tabInputRhythmOverrides = useEditorStore(
    (state) => state.tabInputRhythmOverrides
  )
  const inputRhythmExplicit = useEditorStore(
    (state) => state.numberedInputRhythmExplicit
  )
  const selectedTechniqueId = useEditorStore(
    (state) => state.selectedTechniqueId
  )
  const selectedTraversalIds = useEditorStore(
    (state) => state.selectedTraversalIds
  )
  const setSelectedTechniqueId = useEditorStore(
      (state) => state.setSelectedTechniqueId
    ),
    setErrorMessage = useEditorStore((state) => state.setErrorMessage)
  const modal = useSyncExternalStore(
    modals.subscribe,
    modals.getSnapshot,
    () => null
  )
  useSyncExternalStore(drafts.subscribe, drafts.getSnapshot, drafts.getSnapshot)
  const host = useRef<EditorToolPanelController>(null)
  const arcTool = useRef<NumberedArcToolController>(null)
  // 右键菜单复用工具栏现有面板和草稿保护。工具栏未挂载或正在试听时，没有可打开的工具面板。
  useImperativeHandle(
    ref,
    () => ({
      openContextTool: (group, anchor, onClose, focusSelector) => {
        if (group === 'numberedArc') {
          if (!host.current?.prepareHide()) return false
          return arcTool.current?.openContextTool(anchor, onClose) ?? false
        }
        arcTool.current?.closeContextTool()
        return (
          host.current?.openContextTool(
            group,
            anchor,
            onClose,
            focusSelector
          ) ?? false
        )
      },
      openMeasureSymbols: () =>
        host.current?.open('measure', '[data-measure-symbol-heading]'),
      closeContextTool: () =>
        (host.current?.closeContextTool() ?? true) &&
        (arcTool.current?.closeContextTool() ?? true),
      getContextToolDisabledReason: (group) =>
        group === 'numberedArc'
          ? arcTool.current
            ? arcTool.current.getDisabledReason()
            : '当前没有可用的简谱弧线工具。'
          : host.current
            ? host.current.getContextToolDisabledReason(group)
            : '当前没有可用的编辑工具。'
    }),
    []
  )
  const playbackToggleRef = useRef<HTMLButtonElement>(null)
  const [playbackEntryNotice, setPlaybackEntryNotice] = useState('')
  const sharedRhythmBusy = useSharedRhythmPatternBusy()
  const immediateBusyRef = useRef(false)
  const [immediateBusy, setImmediateBusyState] = useState(false)
  const setImmediateBusy = useCallback((busy: boolean) => {
    immediateBusyRef.current = busy
    setImmediateBusyState(busy)
  }, [])
  const rhythmBusyRef = useRef(false)
  const [, setRhythmBusy] = useState(false)
  const setRhythmProtection = useCallback((busy: boolean) => {
    rhythmBusyRef.current = busy
    setRhythmBusy(busy)
  }, [])
  const techniquePanel = useRef<TechniqueToolbarController>(null)
  const activeTargetRef = useRef(activeTarget)
  useLayoutEffect(() => {
    activeTargetRef.current = activeTarget
  }, [activeTarget])
  const getActiveTarget = useCallback(() => activeTargetRef.current, [])
  const protectedDraft = drafts
    .inspect()
    .pending.some((item) => item.kind !== 'beatPaste')
  const editingBlocked = blocked || protectedDraft || drafts.inspect().busy
  const numberedEditingBlocked =
    numberedBlocked || protectedDraft || drafts.inspect().busy
  const techniqueBlocked =
    blocked ||
    drafts
      .inspect()
      .pending.some(
        (item) => item.kind !== 'beatPaste' && item.kind !== 'technique'
      )
  const live = useRef({
    editingBlocked,
    numberedEditingBlocked,
    continuousRange,
    measureSelection,
    modal,
    beforeAction,
    execute
  })
  const executeLatest: EditorCommandAdapter = useCallback(
    (command, impact, submission) =>
      live.current.execute(command, impact, submission),
    []
  )
  const beforeLatest = useCallback(() => live.current.beforeAction(), [])
  const applyNumberedArc = useCallback(
    async (kind: NumberedArcKind) => {
      beforeLatest()
      if (live.current.modal || live.current.numberedEditingBlocked)
        return false
      return onAction({ type: 'numberedArc', kind })
    },
    [beforeLatest, onAction]
  )
  const getRhythmPatternTarget = useCallback(() => {
    const now = session.getState()
    return now.document
      ? resolveEditorRhythmPatternTarget(
          now.document,
          now.selection,
          live.current.continuousRange,
          getActiveTarget(),
          now.numberedSelection
        )
      : { ok: false as const, message: '当前没有可编辑的乐谱。' }
  }, [session, getActiveTarget])
  const getSelectionIdentity = useCallback(() => {
    const now = session.getState()
    return JSON.stringify({
      selection: now.selection,
      numberedSelection: now.numberedSelection,
      continuousRange: live.current.continuousRange,
      measureSelection: live.current.measureSelection,
      activeTarget: getActiveTarget()
    })
  }, [session, getActiveTarget])
  const blockedReason = useCallback(
    () => (live.current.editingBlocked ? '先完成属性编辑，再修改 TAB。' : null),
    []
  )
  const restorePaste = useCallback(() => host.current?.restore('beat'), [])
  // 构造函数只保存以下延迟回调，不会在 render 中读取 ref；读取发生于用户意图或订阅通知。
  // eslint-disable-next-line react-hooks/refs
  const [paste] = useState(() =>
    createBeatPasteController({
      session,
      drafts,
      modals,
      execute: executeLatest,
      beforeAction: beforeLatest,
      getBlockedReason: blockedReason,
      restoreFocus: restorePaste,
      previewId: `${idPrefix}beat-paste-preview`
    })
  )
  useEffect(() => paste.start(), [paste])
  useLayoutEffect(() => {
    live.current = {
      editingBlocked,
      numberedEditingBlocked,
      continuousRange,
      measureSelection,
      modal,
      beforeAction,
      execute
    }
    paste.invalidate()
  }, [
    paste,
    editingBlocked,
    numberedEditingBlocked,
    continuousRange,
    measureSelection,
    modal,
    beforeAction,
    execute
  ])
  // 复制确认的关闭动画晚于命令回调。按弹窗来源保留工具直到动画结束，取消后可以回到原位置列表。
  const preserveToolForModal =
    modal?.request.kind === 'rhythm-pattern-discard' ||
    modal?.request.kind === 'shortcuts' ||
    (modal?.request.kind === 'structure-impact' &&
      modal.request.source === 'measure-copy')
  useEffect(() => {
    if (modal && !preserveToolForModal) host.current?.close()
  }, [modal, preserveToolForModal])
  // 简谱连续选区优先于之前保留的 TAB 选区；简谱单音仅打开所属连音组。
  const numberedArc =
    continuousRange?.kind === 'numbered' ||
    activeTarget?.kind === 'numbered' ||
    !!numberedSelection
  const numberedTuplet = useMemo(
    () =>
      document && numberedArc
        ? resolveNumberedTupletTarget(
            document,
            continuousRange,
            activeTarget,
            numberedSelection
          )
        : null,
    [document, numberedArc, continuousRange, activeTarget, numberedSelection]
  )
  const numberedBeatTuplet = useMemo(
    () =>
      document && numberedArc
        ? resolveNumberedBeatTupletTarget(
            document,
            continuousRange,
            activeTarget,
            numberedSelection
          )
        : null,
    [document, numberedArc, continuousRange, activeTarget, numberedSelection]
  )
  if (!document) return null
  const rhythmPatternTarget = resolveEditorRhythmPatternTarget(
    document,
    selection,
    continuousRange,
    activeTarget,
    numberedSelection
  )
  const rhythmPatternBlocked =
    (rhythmPatternTarget.ok && rhythmPatternTarget.target.layer === 'numbered'
      ? numberedEditingBlocked
      : editingBlocked) ||
    !!modal ||
    drafts.inspect().pending.length > 0
  const tools = deriveEditorToolState(document, selection, selectedTraversalIds)
  const measureFocus = activeTarget ?? numberedSelection ?? selection?.focus
  const measureTarget =
    measureSelection?.focus ??
    (continuousRange
      ? {
          trackId: continuousRange.trackId,
          measureId: continuousRange.focus.measureId
        }
      : measureFocus
        ? { trackId: measureFocus.trackId, measureId: measureFocus.measureId }
        : null)
  const measureControlTarget = resolveMeasureControlTarget(
    document,
    measureTarget
  )
  // 小节范围以谱序列出的稳定 ID 表示。简谱／歌词范围优先，避免沿用已退出的 TAB 选区。
  const measureAnchor =
    measureSelection?.anchor ??
    continuousRange?.anchor ??
    (!activeTarget && !numberedSelection ? selection?.anchor : undefined)
  const measureIndex = measureControlTarget?.index ?? -1
  const anchorIndex =
    measureAnchor && measureControlTarget
      ? measureControlTarget.track.measures.findIndex(
          ({ id }) => id === measureAnchor.measureId
        )
      : measureIndex
  const firstMeasureIndex = Math.min(
    anchorIndex < 0 ? measureIndex : anchorIndex,
    measureIndex
  )
  const lastMeasureIndex = Math.max(anchorIndex, measureIndex)
  const measureIds =
    measureControlTarget?.track.measures
      .slice(firstMeasureIndex, lastMeasureIndex + 1)
      .map(({ id }) => id) ?? []
  // 简谱和歌词的连续选区仍以焦点小节显示并操作。只有房子需要读取完整的小节范围。
  const multipleMeasures = !continuousRange && measureIds.length > 1
  const measureLabel = !measureControlTarget
    ? '未选择小节'
    : multipleMeasures
      ? `第 ${firstMeasureIndex + 1}–${lastMeasureIndex + 1} 小节`
      : `第 ${measureIndex + 1} 小节`
  const endingId = measureControlTarget
    ? resolveMeasureEndingId(measureControlTarget.track, measureIds)
    : undefined
  const tabReason = tabToolTargetReason(session.getState(), activeTarget)
  const tabPanelReason =
    activeTarget || continuousRange ? '请先选择 TAB 目标。' : tabReason
  const tabPanelSelection = tabPanelReason ? null : selection
  const tupletTarget = resolveTupletToolbarTarget(document, tabPanelSelection)
  const canUseTuplet =
    !!tupletTarget.range?.group ||
    LXM_TUPLET_RATIOS.some(({ actual }) => !tupletTarget.ratioReason(actual))
  const canUseTechnique =
    !tabPanelReason &&
    (document.score.tracks.some((track) =>
      track.techniques.some((item) => item.id === selectedTechniqueId)
    ) ||
      TECHNIQUE_OPTIONS.some(
        ({ value }) =>
          !toolbarTechniqueAvailability(document, selection, value, null)
      ) ||
      techniquesInToolbarSelection(document, selection).length > 0)
  const toolTargetReasons = {
    measure: measureControlTarget ? null : '请选择目标小节。',
    beat: rhythmPatternTarget.ok ? null : rhythmPatternTarget.message,
    tuplet: numberedTuplet
      ? numberedTuplet.ok || numberedBeatTuplet?.ok
        ? null
        : numberedTuplet.message
      : canUseTuplet
        ? null
        : tabPanelReason ||
          tupletTarget.reason ||
          '请选择同小节内符合连音比例的连续拍点，或选中已有连音组。',
    technique: canUseTechnique
      ? null
      : tabPanelReason || '当前 TAB 选区没有可用的技巧。'
  }
  // 简谱和 TAB 共享工具栏位置。回到谱面后连续选区仍指向简谱，不能由残留的 TAB 选区决定入口。
  const arcBlocked = !!modal || numberedEditingBlocked
  const chordTarget = resolveEditorChordTarget(
    document,
    selection,
    activeTarget,
    !!numberedSelection || !!continuousRange
  )
  const chordAvailability: ToolAvailability =
    modal || chordEntryBlocked
      ? { enabled: false, reason: '请先完成当前输入或弹层操作。' }
      : !onOpenChord
        ? { enabled: false, reason: '和弦编辑入口暂不可用。' }
        : { enabled: chordTarget.enabled, reason: chordTarget.reason }
  // 干净的和弦气泡会锁住 TAB 工具，但不应锁住自身的删除入口。
  const chordDeletionAvailability: ToolAvailability =
    protectedDraft || drafts.inspect().busy
      ? { enabled: false, reason: '请先应用或取消当前草稿。' }
      : chordAvailability
  const chordActive =
    !contextChordOpen &&
    activeTarget?.kind === 'chord' &&
    !!chordTarget.target &&
    activeTarget.trackId === chordTarget.target.trackId &&
    activeTarget.measureId === chordTarget.target.measureId &&
    activeTarget.beatId === chordTarget.target.beatId
  const reason = editingBlocked
    ? '先完成属性编辑，再修改 TAB；可继续浏览工具说明。'
    : null
  const available = (value: ToolAvailability): ToolAvailability =>
    modal || editingBlocked
      ? { enabled: false, reason: modal ? '请先完成当前弹层操作。' : reason! }
      : value
  const restAvailability = available(
    tabReason ? { enabled: false, reason: tabReason } : tools.beatRange
  )
  const run: ToolActionHandler = async (action) => {
    beforeAction()
    if (
      (action.type === 'restToggle' || action.type === 'quickTechnique') &&
      tabToolTargetReason(session.getState(), getActiveTarget())
    )
      return false
    if (
      action.type !== 'undo' &&
      action.type !== 'redo' &&
      live.current.editingBlocked
    )
      return false
    const success = await onAction(action)
    if (success && !('target' in action) && action.type !== 'quickTechnique')
      host.current?.close(true)
    return success
  }
  const rhythmTarget = resolveEditorRhythmTarget(
    document,
    selection,
    activeTarget,
    inputRhythm,
    inputRhythmExplicit,
    tabInputRhythmOverrides,
    numberedAutoAdvance,
    inputRhythmTarget
  )
  const rhythmAvailability: ToolAvailability =
    modal ||
    (rhythmTarget.kind === 'numbered' ? numberedBlocked : editingBlocked)
      ? { enabled: false, reason: '请先完成当前草稿或确认操作。' }
      : { enabled: rhythmTarget.enabled, reason: rhythmTarget.reason }
  const runRhythm: ToolActionHandler = async (action) => {
    beforeAction()
    if (!rhythmAvailability.enabled) return false
    return onAction(action)
  }
  const runQuickTechnique = (technique: QuickTechnique) => () =>
    void run({ type: 'quickTechnique', technique })
  const exitPlayback = () => {
    playback.setEnabled(false)
    playbackToggleRef.current?.focus({ preventScroll: true })
  }
  const togglePlayback = () => {
    if (playback.enabled) {
      exitPlayback()
      return
    }
    const protection = drafts.inspect()
    if (
      modals.isOpen() ||
      protection.composing ||
      protection.busy ||
      isPlaybackEntryBlocked() ||
      protection.pending.some(
        (item) =>
          item.kind === 'technique' ||
          item.kind === 'beatPaste' ||
          item.kind === 'jumpMark'
      ) ||
      host.current?.prepareHide() === false
    ) {
      setPlaybackEntryNotice(
        '请先完成当前输入或处理编辑工具中的草稿，再切换至试听。'
      )
      return
    }
    setPlaybackEntryNotice('')
    beforeAction()
    // 只有试听入口最终通过输入和浮层守卫后，才结束独立练习并交接给谱面播放。
    practice.stop()
    playback.setEnabled(true)
  }
  return (
    <div
      className={toolbarStyles.root}
      data-custom-toolbar={
        customToolbar !== undefined && !playback.enabled ? 'true' : undefined
      }
      role='toolbar'
      aria-label={playback.enabled ? '木吉他试听' : '节奏、小节与历史工具'}
      aria-describedby={`${idPrefix}${playback.enabled ? 'editor-playback-description' : 'editor-tool-reason'}`}
      onKeyDown={(event) => {
        // 试听控件与入口同属顶栏。Esc 退出后把焦点还给原入口，组合输入时交给输入法。
        if (
          event.key !== 'Escape' ||
          !playback.enabled ||
          event.nativeEvent.isComposing ||
          event.defaultPrevented
        )
          return
        event.preventDefault()
        event.stopPropagation()
        exitPlayback()
      }}
    >
      {/* 替换编辑按钮时保留面板控制器。右键菜单的参数会通过 Portal 挂回当前工作区，继续复用同一份草稿。 */}
      {customToolbar !== undefined && !playback.enabled && (
        <div className={toolbarStyles.custom}>{customToolbar}</div>
      )}
      {playback.enabled ? (
        <PlaybackToolbar
          key={sessionVersion}
          playback={playback}
          onRepairJumpMark={onRepairJumpMark}
          onRepairRepeatEnding={onRepairRepeatEnding}
        />
      ) : (
        <div className={toolbarStyles.content}>
          <div
            className={`${toolbarStyles.row} ${toolbarStyles.primary}`}
            data-toolbar-row='rhythm'
          >
            <div
              className={toolbarStyles.toolbarGroup}
              role='group'
              aria-label='历史'
            >
              <ToolButton
                label='撤销'
                title={<ShortcutHint shortcuts={['undo']} />}
                availability={{
                  enabled: canUndo && !modal,
                  reason: modal
                    ? '请先完成当前弹层操作。'
                    : canUndo
                      ? ''
                      : '没有可撤销的修改。'
                }}
                onClick={() => void run({ type: 'undo' })}
              >
                <UndoOutlined className={symbolStyles.historyIcon} />
              </ToolButton>
              <ToolButton
                label='重做'
                title={<ShortcutHint shortcuts={['redo']} />}
                availability={{
                  enabled: canRedo && !modal,
                  reason: modal
                    ? '请先完成当前弹层操作。'
                    : canRedo
                      ? ''
                      : '没有可重做的修改。'
                }}
                onClick={() => void run({ type: 'redo' })}
              >
                <RedoOutlined className={symbolStyles.historyIcon} />
              </ToolButton>
            </div>
            <div
              className={toolbarStyles.toolbarGroup}
              role='group'
              aria-label='基础时值'
            >
              {RHYTHMS.map((rhythm) => (
                <ToolButton
                  key={rhythm.base}
                  label={`设置为${rhythm.label}`}
                  availability={rhythmAvailability}
                  pressed={rhythmTarget.rhythm?.base === rhythm.base}
                  onClick={() =>
                    void runRhythm({ type: 'rhythm', base: rhythm.base })
                  }
                >
                  <MusicAssetIcon
                    assetId={rhythm.icon}
                    className={editorToolPanelStyles.toolbarIcon}
                  />
                </ToolButton>
              ))}
            </div>
            <div
              className={toolbarStyles.toolbarGroup}
              role='group'
              aria-label='附点与休止'
            >
              {([1, 2] as const).map((dots) => (
                <ToolButton
                  key={dots}
                  label={dots === 1 ? '单附点' : '双附点'}
                  availability={rhythmAvailability}
                  pressed={rhythmTarget.rhythm?.dots === dots}
                  onClick={() =>
                    void runRhythm({
                      type: 'dots',
                      // 与时值共用当前谱层的目标；重复点击恢复普通时值。
                      dots: rhythmTarget.rhythm?.dots === dots ? 0 : dots
                    })
                  }
                >
                  <MusicAssetIcon
                    assetId={dots === 1 ? 'noteDot' : 'noteDoubleDotted'}
                    className={editorToolPanelStyles.toolbarIcon}
                  />
                </ToolButton>
              ))}
              <ToolButton
                label='切换休止'
                availability={restAvailability}
                pressed={tools.restState === 'all'}
                title={<ShortcutHint shortcuts={['rest', 'restore']} />}
                onClick={() => void run({ type: 'restToggle' })}
              >
                <TechniqueSymbol kind='rest' />
              </ToolButton>
            </div>
          </div>
          <div
            className={`${toolbarStyles.row} ${toolbarStyles.secondary}`}
            data-toolbar-row='techniques'
          >
            <EditorToolPanelHost
              ref={host}
              quickTechniques={(
                [
                  'hammerOn',
                  'pullOff',
                  'slide',
                  'tie',
                  'strumDown',
                  'strumUp',
                  'arpeggioDown',
                  'arpeggioUp'
                ] as const
              ).map((quick) => {
                if (quick === 'tie' && numberedArc) {
                  // 选区或草稿锁变化时销毁旧气泡，避免重新选音或结束确认后弹出上一次的命令。
                  return (
                    <NumberedArcTool
                      ref={arcTool}
                      key={`numbered-arc:${JSON.stringify(continuousRange ?? numberedSelection)}:${arcBlocked}`}
                      options={resolveNumberedArcOptions(
                        document,
                        continuousRange
                      )}
                      blocked={arcBlocked}
                      onApply={applyNumberedArc}
                    />
                  )
                }
                const result = resolveQuickTechnique(document, selection, quick)
                const labels = {
                  hammerOn: '击弦',
                  pullOff: '勾弦',
                  slide: '滑音',
                  tie: '延音线',
                  strumDown: '下扫',
                  strumUp: '上扫',
                  arpeggioDown: '下琶音',
                  arpeggioUp: '上琶音'
                }
                return (
                  <ToolButton
                    key={quick}
                    label={labels[quick]}
                    availability={available(
                      tabReason
                        ? { enabled: false, reason: tabReason }
                        : {
                            enabled: result.ok,
                            reason: result.ok ? '' : result.message
                          }
                    )}
                    pressed={result.ok && result.pressed}
                    onClick={runQuickTechnique(quick)}
                  >
                    {quick === 'hammerOn' ? (
                      'H'
                    ) : quick === 'pullOff' ? (
                      'P'
                    ) : quick === 'slide' ? (
                      'S'
                    ) : (
                      <TechniqueSymbol kind={quick} />
                    )}
                  </ToolButton>
                )
              })}
              beforeOpen={(group) => {
                if (group === 'beat') beforeRhythmPatternAction?.()
                else beforeAction()
              }}
              blocked={!!modal}
              preserveOnBlock={preserveToolForModal}
              targetReasons={toolTargetReasons}
              // 休止拍也允许打开技巧面板。面板内仍按当前 TAB 选择判定每个技巧是否适用。
              contextTechniqueReason={tabPanelReason}
              contextTupletReason={numberedArc ? null : '请先选择简谱目标。'}
              canHide={() =>
                !rhythmBusyRef.current &&
                !sharedRhythmBusy &&
                !immediateBusyRef.current &&
                (techniquePanel.current?.canHide() ?? true)
              }
              onHideTechnique={() => techniquePanel.current?.discard()}
              subscribeProtection={drafts.subscribe}
              onTechniqueIntent={(intent) =>
                techniquePanel.current?.openTechnique(intent) ?? false
              }
              beatTargetIdentity={
                rhythmPatternTarget.ok
                  ? JSON.stringify(rhythmPatternTarget.target)
                  : null
              }
              getBeatTargetIdentity={() => {
                const target = getRhythmPatternTarget()
                return target.ok ? JSON.stringify(target.target) : null
              }}
            >
              {{
                measure: (
                  <div aria-label='小节工具菜单'>
                    <div className={measureStyles.header}>
                      <h3 tabIndex={-1} data-measure-tool-heading>
                        小节工具
                      </h3>
                      <span>{measureLabel}</span>
                      <Button
                        type='text'
                        aria-label='关闭小节工具'
                        onClick={() => host.current?.close(true)}
                      >
                        ×
                      </Button>
                    </div>
                    <div className={measureStyles.measureMenu}>
                      <MeasureBoundary
                        document={document}
                        target={measureTarget}
                        blocked={editingBlocked || !!modal || immediateBusy}
                        multipleMeasures={multipleMeasures}
                        onAction={run}
                      />
                      {measureTarget && measureControlTarget && (
                        <MeasureSymbols
                          document={document}
                          trackId={measureTarget.trackId}
                          measure={measureControlTarget.measure}
                          multipleMeasures={multipleMeasures}
                          blocked={editingBlocked || !!modal || immediateBusy}
                          repeatEndingId={endingId}
                          repeatEndingDisabledReason={
                            measureControlTarget.track.measures.length < 2
                              ? '至少需要一个共享小节和一个结尾小节'
                              : undefined
                          }
                          onOpenRepeatEnding={() => {
                            if (
                              onOpenRepeatEnding(
                                measureTarget,
                                measureIds,
                                endingId
                              )
                            )
                              host.current?.close()
                          }}
                          onOpenJumpMarks={(request) => {
                            if (onOpenJumpMarks(measureTarget, request))
                              host.current?.close()
                          }}
                          onPlaceJumpMark={
                            onPlaceJumpMark &&
                            ((kind) => {
                              void onPlaceJumpMark(measureTarget, kind)
                            })
                          }
                          onOpenMeasureRepeat={() => {
                            if (onOpenMeasureRepeat(measureTarget))
                              host.current?.close()
                          }}
                        />
                      )}
                      <MeasureActions
                        document={document}
                        target={measureTarget}
                        blocked={editingBlocked || !!modal}
                        onAction={run}
                        getDocument={() => session.getState().document}
                        getTargetIdentity={getSelectionIdentity}
                        onBusyChange={setImmediateBusy}
                      />
                    </div>
                  </div>
                ),
                beat: (
                  <RhythmPatternPanel
                    session={session}
                    document={document}
                    targetResult={rhythmPatternTarget}
                    targetIdentity={JSON.stringify({
                      selection,
                      numberedSelection,
                      continuousRange,
                      activeTarget
                    })}
                    getTargetResult={getRhythmPatternTarget}
                    getTargetIdentity={getSelectionIdentity}
                    beforeAction={() => beforeRhythmPatternAction?.()}
                    execute={executeLatest}
                    blocked={rhythmPatternBlocked}
                    getBlocked={() => {
                      const target = getRhythmPatternTarget()
                      return (
                        !!live.current.modal ||
                        (target.ok && target.target.layer === 'numbered'
                          ? live.current.numberedEditingBlocked
                          : live.current.editingBlocked) ||
                        drafts.inspect().busy ||
                        drafts.inspect().pending.length > 0
                      )
                    }}
                    onBusyChange={setRhythmProtection}
                    onScopeChange={onRhythmPatternScopeChange}
                    onClose={() => host.current?.close(true)}
                    onHandoff={() => host.current?.close()}
                    onSuccess={(scope) => {
                      onRhythmPatternScopeChange?.(scope)
                      host.current?.close(true)
                    }}
                  />
                ),
                tuplet: (
                  <div>
                    <div className={measureStyles.header}>
                      <h3>连音工具</h3>
                      <Button
                        type='text'
                        aria-label='关闭连音工具'
                        onClick={() => host.current?.close(true)}
                      >
                        ×
                      </Button>
                    </div>
                    {numberedTuplet && numberedBeatTuplet ? (
                      <NumberedTupletToolbar
                        target={numberedTuplet}
                        beatTarget={numberedBeatTuplet}
                        blocked={arcBlocked}
                        onApply={async (action) => {
                          const applied = await onAction(action)
                          if (applied && action.operation === 'createInBeat')
                            host.current?.close(true)
                          return applied
                        }}
                      />
                    ) : (
                      !numberedTuplet && (
                        <TupletToolbar
                          document={document}
                          selection={tabPanelSelection}
                          execute={execute}
                          blocked={editingBlocked}
                          blockedReason={tabPanelReason ?? undefined}
                          onBusyChange={setImmediateBusy}
                        />
                      )
                    )}
                  </div>
                ),
                technique: (
                  <TechniqueToolbar
                    ref={techniquePanel}
                    document={document}
                    selection={selection}
                    selectedTechniqueId={selectedTechniqueId}
                    execute={execute}
                    blocked={techniqueBlocked || !!tabPanelReason}
                    beforeAction={beforeAction}
                    getActiveTarget={getActiveTarget}
                    setSelectedTechniqueId={setSelectedTechniqueId}
                    setErrorMessage={setErrorMessage}
                    onShowParameters={() =>
                      host.current?.open(
                        'technique',
                        '[data-technique-parameters] input, [data-technique-parameters] button, [data-technique-parameters] [role="combobox"]'
                      )
                    }
                    onClose={() => host.current?.close(true)}
                    onSuccess={() => {}}
                  />
                )
              }}
            </EditorToolPanelHost>
            <div
              className={toolbarStyles.toolbarGroup}
              role='group'
              aria-label='和弦'
            >
              <ToolButton
                label={chordTarget.label}
                availability={chordAvailability}
                pressed={chordActive}
                expanded={chordActive}
                onClick={() => {
                  if (!chordAvailability.enabled || !chordTarget.target) return
                  onOpenChord?.(chordTarget.target)
                  host.current?.close()
                }}
              >
                <svg
                  width='20'
                  height='20'
                  viewBox='0 0 24 24'
                  fill='none'
                  stroke='currentColor'
                  strokeWidth='1.7'
                  strokeLinecap='round'
                  strokeLinejoin='round'
                  aria-hidden='true'
                  focusable='false'
                >
                  <path d='M4 4v16M8 4v16M12 4v16M16 4v16M4 5h12M4 10h12M4 15h12M4 20h12' />
                  <circle cx='8' cy='10' r='2' fill='currentColor' />
                  {!chordTarget.chord && <path d='M20 3v6m-3-3h6' />}
                </svg>
              </ToolButton>
              {chordTarget.chord && chordTarget.target && (
                <ToolButton
                  label='删除和弦'
                  availability={chordDeletionAvailability}
                  onClick={async () => {
                    if (
                      !chordDeletionAvailability.enabled ||
                      !chordTarget.target ||
                      !chordTarget.chord
                    )
                      return
                    beforeAction()
                    const result = await execute({
                      type: LXMScoreCommandEnum.RemoveChordSymbol,
                      ...chordTarget.target,
                      chordSymbolId: chordTarget.chord.id
                    })
                    if (result.status === 'applied' || result.status === 'noop')
                      host.current?.close(true)
                    else if ('message' in result)
                      setErrorMessage(result.message)
                  }}
                >
                  <DeleteOutlined />
                </ToolButton>
              )}
            </div>
          </div>
        </div>
      )}
      <div
        className={toolbarStyles.viewControls}
        role='group'
        aria-label='工作区布局'
        data-editor-associated-panel={`${idPrefix}music-text-sidebar`}
        data-editor-panel-control
      >
        <Tooltip
          title={playback.enabled ? null : '木吉他试听'}
          trigger={['hover', 'focus']}
          placement='bottomRight'
          styles={
            playback.enabled ? { root: { visibility: 'hidden' } } : undefined
          }
        >
          <button
            ref={playbackToggleRef}
            type='button'
            className={`${toolbarStyles.panelToggle} ${toolbarStyles.playbackToggle}`}
            aria-label={playback.enabled ? '退出试听' : '木吉他试听'}
            aria-controls={
              playback.enabled
                ? `${idPrefix}editor-playback-controls`
                : undefined
            }
            aria-expanded={playback.enabled}
            data-playback-toggle
            onPointerDown={(event) => {
              if (event.button === 0) event.preventDefault()
            }}
            onClick={togglePlayback}
          >
            <Headphones size={17} strokeWidth={1.7} aria-hidden='true' />
            {playback.enabled ? '退出试听' : '试听'}
          </button>
        </Tooltip>
        {!playback.enabled && (
          <PracticeMetronomeControls
            key={sessionVersion}
            practice={practice}
            document={document}
            accent={playback.clickAccent}
            onAccent={playback.setClickAccent}
          />
        )}
        {!playback.enabled && (
          <Tooltip
            title={sidebarCollapsed ? '展开编辑面板' : '收起编辑面板'}
            trigger={['hover', 'focus']}
            placement='bottomRight'
          >
            <button
              ref={sidebarToggleRef}
              type='button'
              className={toolbarStyles.panelToggle}
              aria-label='编辑面板'
              aria-controls={`${idPrefix}music-text-sidebar`}
              aria-expanded={!sidebarCollapsed}
              onClick={onToggleSidebar}
            >
              <svg
                width='20'
                height='20'
                viewBox='0 0 24 24'
                fill='none'
                stroke='currentColor'
                strokeWidth='1.7'
                strokeLinecap='round'
                strokeLinejoin='round'
                aria-hidden='true'
                focusable='false'
              >
                <rect x='3' y='4' width='18' height='16' rx='2' />
                <path d='M15 4v16' />
                {!sidebarCollapsed && (
                  <path d='M17 7h2v10h-2z' fill='currentColor' stroke='none' />
                )}
              </svg>
            </button>
          </Tooltip>
        )}
      </div>
      <span id={`${idPrefix}editor-tool-reason`} className={toolbarStyles.hint}>
        {rhythmAvailability.reason || reason || '当前选区可编辑音符与节奏。'}
      </span>
      {playbackEntryNotice && (
        <Alert
          className={toolbarStyles.toolbarNotice}
          type='warning'
          title={playbackEntryNotice}
          showIcon
          closable
          onClose={() => setPlaybackEntryNotice('')}
        />
      )}
      <PasteNotice controller={paste} />
    </div>
  )
}
const PasteNotice = ({
  controller
}: {
  controller: ReturnType<typeof createBeatPasteController>
}) => {
  const state = useSyncExternalStore(
    controller.subscribe,
    controller.getSnapshot,
    controller.getSnapshot
  )
  return state.notice ? (
    <Alert
      className={toolbarStyles.toolbarNotice}
      type={state.phase === 'stale' ? 'warning' : 'info'}
      title={state.notice}
      showIcon
    />
  ) : null
}
