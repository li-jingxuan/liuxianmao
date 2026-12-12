import type { StoreApi } from 'zustand/vanilla'
import {
  applyScoreCommand,
  editNumberedTrack,
  createDocumentIdFactory,
  LXMScoreCommandEnum,
  type ILXMApplyScoreCommandResult,
  type ILXMScoreCommand
} from '@liuxianmao/lxm-editor'
import type { EditorStoreState } from '../../stores/editor-store'
import type { EditorModalController } from './editor-modal-controller'
import {
  captureEditorVersion,
  sameEditorSession,
  sameEditorVersion
} from './editor-session-version'
import { formatNumberedBeatPosition } from '../numbered/numbered-editor-target'
import {
  hasNumberedContentOverwrite,
  numberedRhythmMergeMessage
} from '../numbered/numbered-preview'
import {
  isTabOnlyToolCommand,
  tabToolTargetReason,
  type EditorToolSubmission
} from '../tools/editor-tool-guard'

const rhythmName = (rhythm: { base: string; dots: number }) =>
  `${({ whole: '全音符', half: '二分', quarter: '四分', eighth: '八分', sixteenth: '十六分', thirtySecond: '三十二分' } as Record<string, string>)[rhythm.base]}${rhythm.dots === 1 ? '附点' : rhythm.dots === 2 ? '双附点' : ''}`

export type EditorCommandResult =
  | {
      status: 'applied'
      result: Extract<ILXMApplyScoreCommandResult, { ok: true }>
    }
  | {
      status: 'noop'
      result: Extract<ILXMApplyScoreCommandResult, { ok: true }>
    }
  | {
      status: 'needs-impact'
      result: Extract<ILXMApplyScoreCommandResult, { ok: false }>
    }
  | { status: 'blocked' | 'cancelled' | 'stale'; message: string }
export type EditorCommandAdapter = (
  command: ILXMScoreCommand,
  impact?: 'modal' | 'caller',
  submission?: EditorToolSubmission
) => Promise<EditorCommandResult>

/** 将公共结构确认转换为最终结果；粘贴自行在原弹层承接影响，禁止嵌套 Modal。 */
export const createEditorCommandAdapter =
  (
    session: StoreApi<EditorStoreState>,
    modals: EditorModalController,
    getBlockedReason?: (
      command: ILXMScoreCommand,
      submission?: EditorToolSubmission,
      ownModalId?: number
    ) => string | null
  ): EditorCommandAdapter =>
  async (command, impact = 'modal', submission) => {
    // 复核草稿时只放行本次命令自己的确认弹窗，背景操作仍受弹窗保护。
    let ownModalId: number | undefined
    const snapshot = captureEditorVersion(session.getState())
    const capturedSelection = JSON.stringify(session.getState().selection)
    const capturedNumbered = JSON.stringify(
      session.getState().numberedSelection
    )
    const currentReason = () => {
      if (
        !sameEditorVersion(session.getState(), snapshot) ||
        capturedSelection !== JSON.stringify(session.getState().selection) ||
        capturedNumbered !==
          JSON.stringify(session.getState().numberedSelection) ||
        (submission?.isCurrent && !submission.isCurrent())
      )
        return '目标或文档已变化，请重新操作。'
      const tabReason =
        submission?.tabOnly || isTabOnlyToolCommand(command)
          ? tabToolTargetReason(session.getState(), null)
          : null
      return (
        tabReason ?? getBlockedReason?.(command, submission, ownModalId) ?? null
      )
    }
    const initialReason = currentReason()
    if (initialReason) return { status: 'blocked', message: initialReason }
    if (!snapshot.document)
      return { status: 'blocked', message: '当前没有可编辑的乐谱。' }

    if (command.type === 'numbered.event.setRhythm' && impact === 'modal') {
      const track = snapshot.document.score.tracks.find(
        (item) => item.id === command.trackId
      )
      if (!track) return { status: 'blocked', message: '简谱轨道已失效。' }
      const candidate = editNumberedTrack(
        track,
        command,
        createDocumentIdFactory(snapshot.document),
        true
      )
      if (!candidate.ok)
        return { status: 'blocked', message: candidate.message }
      if (
        hasNumberedContentOverwrite(track, candidate) ||
        candidate.movedEventIds.length ||
        candidate.resizedEventIds.length ||
        candidate.removedMarkIds.length ||
        candidate.changedMarkIds.length
      ) {
        const measure = track.measures.find(
          (item) => item.id === command.measureId
        )!
        const updated = candidate.track.measures.find(
          (item) => item.id === command.measureId
        )!
        const changes = [
          ...new Set([...candidate.movedEventIds, ...candidate.resizedEventIds])
        ].map((id) => {
          const before = measure.numberedVoice.events.find(
            (event) => event.id === id
          )!
          const after = updated.numberedVoice.events.find(
            (event) => event.id === id
          )!
          const label = before.items.map((item) => item.token).join('+')
          return `${label}：${formatNumberedBeatPosition(before.tick, measure.timeSignature.denominator)} → ${formatNumberedBeatPosition(after.tick, measure.timeSignature.denominator)}，${rhythmName(before.rhythm)} → ${rhythmName(after.rhythm)}`
        })
        return new Promise<EditorCommandResult>((resolve) => {
          let outcome: EditorCommandResult | null = null
          const id = modals.open({
            kind: 'structure-impact',
            title: '简谱时值影响确认',
            message: [
              numberedRhythmMergeMessage(track, candidate),
              candidate.movedEventIds.length
                ? `附点修改将互补调整紧邻后音的起点与时值，保留音符内容及其结束拍位。${changes.join('；')}。确认修改吗？`
                : null,
              candidate.removedMarkIds.length || candidate.changedMarkIds.length
                ? `删除 ${candidate.removedMarkIds.length} 个、调整 ${candidate.changedMarkIds.length} 个连接记号。`
                : null
            ]
              .filter(Boolean)
              .join(' '),
            version: snapshot,
            isValid: () =>
              !currentReason() &&
              capturedSelection ===
                JSON.stringify(session.getState().selection) &&
              capturedNumbered ===
                JSON.stringify(session.getState().numberedSelection),
            confirm: ({ isCurrent }) => {
              if (!isCurrent() || currentReason()) return false
              const result = session.getState().execute({
                ...command,
                expectedRevision: snapshot.document!.documentRevision,
                confirmedRemovedMarkIds: candidate.removedMarkIds,
                confirmedChangedMarkIds: candidate.changedMarkIds
              })
              if (!result?.ok) return false
              outcome = { status: result.changed ? 'applied' : 'noop', result }
              return true
            },
            onClose: (reason) =>
              resolve(
                outcome ?? {
                  status: reason === 'stale' ? 'stale' : 'cancelled',
                  message:
                    reason === 'stale'
                      ? '预览已过期，请重新操作。'
                      : '已取消修改。'
                }
              )
          })
          ownModalId = id ?? undefined
          if (id === null)
            resolve({ status: 'blocked', message: '请先完成当前弹层操作。' })
        })
      }
    }

    const rhythmDiscard =
      command.type === LXMScoreCommandEnum.ApplyRhythmPattern &&
      impact === 'modal'
    if (command.type === LXMScoreCommandEnum.RemoveMeasure) {
      const expectedRevision = snapshot.document.documentRevision
      const preview = applyScoreCommand(snapshot.document, {
        ...command,
        expectedRevision
      })
      // 删除按钮已明确指向当前小节。核心仍保护跨小节的简谱连接记号，
      // 所以只授权本次预检报告的变化，并绑定文档版本，与小节删除一起提交和撤销。
      if (!preview.ok && preview.code !== 'NUMBERED_IMPACT_REQUIRED')
        return { status: 'blocked', message: preview.message }
      const next = session.getState().execute({
        ...command,
        expectedRevision,
        ...(!preview.ok
          ? {
              confirmedRemovedMarkIds: preview.removedMarkIds ?? [],
              confirmedChangedMarkIds: preview.changedMarkIds ?? []
            }
          : {})
      })
      if (!sameEditorSession(session.getState(), snapshot))
        return { status: 'stale', message: '编辑会话已变化。' }
      if (!next?.ok)
        return {
          status: 'blocked',
          message: next?.message ?? '当前无法提交修改。'
        }
      return { status: next.changed ? 'applied' : 'noop', result: next }
    }

    // 复制、节奏模板与简谱覆盖先做纯核心预检，确认之前不写入文档或历史。
    const numberedPaste =
      command.type === 'numbered.range.paste' &&
      submission?.numberedContext?.overwrite
        ? submission.numberedContext
        : null
    const numberedClear =
      command.type === LXMScoreCommandEnum.ReplaceMusicTextRange &&
      submission?.numberedContext
    const requiresStructurePreview =
      command.type === LXMScoreCommandEnum.CopyMeasureRange ||
      rhythmDiscard ||
      !!numberedPaste
    if (requiresStructurePreview) {
      const pureResult = applyScoreCommand(snapshot.document, command)
      const confirmDiscard =
        rhythmDiscard &&
        !pureResult.ok &&
        pureResult.code === 'RHYTHM_PATTERN_TEXT_CONFIRMATION_REQUIRED'
      const confirmStrum =
        rhythmDiscard &&
        !pureResult.ok &&
        pureResult.code === 'RHYTHM_PATTERN_OVERWRITE_CONFIRMATION_REQUIRED'
      const requiresConfirmation =
        !!numberedPaste ||
        confirmDiscard ||
        confirmStrum ||
        (!pureResult.ok && pureResult.code === 'NUMBERED_IMPACT_REQUIRED') ||
        (pureResult.ok &&
          (pureResult.effects ?? []).some(
            (effect) =>
              effect.kind === 'technique.omitted' ||
              effect.kind === 'numbered.mark.omitted'
          ))
      if (!requiresConfirmation) {
        const result = session.getState().execute(command)
        if (!sameEditorSession(session.getState(), snapshot))
          return { status: 'stale', message: '编辑会话已变化。' }
        if (result?.ok)
          return { status: result.changed ? 'applied' : 'noop', result }
        return {
          status: 'blocked',
          message: result?.message ?? '当前无法提交修改。'
        }
      }
      const confirmedCommand = confirmStrum
        ? { ...command, allowOverwrite: true }
        : confirmDiscard
          ? { ...command, allowDiscardMusicText: true }
          : !pureResult.ok && pureResult.code === 'NUMBERED_IMPACT_REQUIRED'
            ? {
                ...command,
                expectedRevision: snapshot.document.documentRevision,
                confirmedRemovedMarkIds: pureResult.removedMarkIds ?? [],
                confirmedChangedMarkIds: pureResult.changedMarkIds ?? []
              }
            : {
                ...command,
                expectedRevision: snapshot.document.documentRevision
              }
      const preview =
        confirmStrum ||
        confirmDiscard ||
        (!pureResult.ok && pureResult.code === 'NUMBERED_IMPACT_REQUIRED')
          ? applyScoreCommand(snapshot.document, confirmedCommand)
          : pureResult
      if (!preview.ok)
        return {
          status: 'blocked',
          message: preview.message
        }
      return new Promise<EditorCommandResult>((resolve) => {
        let outcome: EditorCommandResult | null = null
        const effectCount = preview.effects?.length ?? 0
        const removed = !pureResult.ok
          ? (pureResult.removedMarkIds?.length ?? 0)
          : 0
        const changed = !pureResult.ok
          ? (pureResult.changedMarkIds?.length ?? 0)
          : 0
        const title = numberedPaste
          ? '覆盖已有简谱？'
          : confirmStrum
            ? '替换所选小节的 TAB 节奏？'
            : confirmDiscard
              ? '舍弃尾部内容？'
              : '小节范围复制影响确认'
        const message = numberedPaste
          ? `${numberedPaste.scope}为实际写入范围。${removed ? `覆盖将移除 ${removed} 个简谱连接记号。` : ''}${changed ? `另有 ${changed} 个连接记号将调整。` : ''}提交后可一步撤销。`
          : confirmStrum || confirmDiscard
            ? pureResult.message
            : `本次将插入整小节双谱内容；${effectCount} 项复制或关系影响将在确认后一起提交。`
        const id = modals.open({
          kind:
            confirmStrum || confirmDiscard
              ? 'rhythm-pattern-discard'
              : 'structure-impact',
          ...(command.type === LXMScoreCommandEnum.CopyMeasureRange
            ? { source: 'measure-copy' as const }
            : {}),
          title,
          message,
          confirmLabel: numberedPaste
            ? '覆盖并粘贴'
            : confirmStrum
              ? '确认应用'
              : confirmDiscard
                ? '确认舍弃并应用'
                : undefined,
          confirmDanger: confirmDiscard,
          restoreFocus: numberedPaste?.restoreFocus,
          version: snapshot,
          isValid: () =>
            !currentReason() &&
            capturedSelection ===
              JSON.stringify(session.getState().selection) &&
            capturedNumbered ===
              JSON.stringify(session.getState().numberedSelection),
          confirm: ({ isCurrent }) => {
            if (!isCurrent() || currentReason()) return false
            const next = session.getState().execute(confirmedCommand)
            if (!sameEditorSession(session.getState(), snapshot)) return false
            if (!next?.ok) return false
            outcome = {
              status: next.changed ? 'applied' : 'noop',
              result: next
            }
            return true
          },
          onClose: (reason) =>
            resolve(
              outcome ?? {
                status: reason === 'stale' ? 'stale' : 'cancelled',
                message:
                  reason === 'stale'
                    ? '当前预览已过期，请重新操作。'
                    : '已取消修改。'
              }
            )
        })
        ownModalId = id ?? undefined
        if (id === null)
          resolve({ status: 'blocked', message: '请先完成当前弹层操作。' })
      })
    }

    // 清空需要确认时先预检，避免在显示影响前把一次正常的确认请求报成编辑错误。
    const clearPreview = numberedClear
      ? applyScoreCommand(snapshot.document, command)
      : null
    const result =
      clearPreview && !clearPreview.ok
        ? clearPreview
        : session.getState().execute(command)
    if (!sameEditorSession(session.getState(), snapshot))
      return { status: 'stale', message: '编辑会话已变化。' }
    if (result?.ok)
      return { status: result.changed ? 'applied' : 'noop', result }
    if (!result || result.code !== 'NUMBERED_IMPACT_REQUIRED')
      return {
        status: 'blocked',
        message: result?.message ?? '当前无法提交修改。'
      }
    if (impact === 'caller') return { status: 'needs-impact', result }
    const changed = result.changedMarkIds?.length ?? 0
    return new Promise<EditorCommandResult>((resolve) => {
      let outcome: EditorCommandResult | null = null
      const id = modals.open({
        kind: 'structure-impact',
        title: numberedClear ? '简谱连接记号影响确认' : '公共结构影响确认',
        message: numberedClear
          ? `清空${numberedClear.scope}将删除 ${result.removedMarkIds?.length ?? 0} 个简谱连接记号。${changed ? `另有 ${changed} 个连接记号将调整。` : ''}确认后可一步撤销。`
          : `这次结构修改将删除 ${result.removedMarkIds?.length ?? 0} 个简谱连接记号。确认后与结构修改一起提交、一起撤销。`,
        confirmLabel: numberedClear ? '清空内容' : undefined,
        restoreFocus: numberedClear ? numberedClear.restoreFocus : undefined,
        version: snapshot,
        isValid: () =>
          !currentReason() &&
          capturedSelection === JSON.stringify(session.getState().selection) &&
          capturedNumbered ===
            JSON.stringify(session.getState().numberedSelection),
        confirm: ({ isCurrent }) => {
          if (!isCurrent() || currentReason()) return false
          const next = session.getState().execute({
            ...command,
            expectedRevision: snapshot.document!.documentRevision,
            confirmedRemovedMarkIds: result.removedMarkIds ?? [],
            confirmedChangedMarkIds: result.changedMarkIds ?? []
          })
          if (!sameEditorSession(session.getState(), snapshot)) return false
          if (!next?.ok) return false
          outcome = { status: next.changed ? 'applied' : 'noop', result: next }
          return true
        },
        onClose: (reason) =>
          resolve(
            outcome ?? {
              status: reason === 'stale' ? 'stale' : 'cancelled',
              message:
                reason === 'stale'
                  ? '结构预览已过期，请重新操作。'
                  : '已取消修改。'
            }
          )
      })
      ownModalId = id ?? undefined
      if (id === null)
        resolve({ status: 'blocked', message: '请先完成当前弹层操作。' })
    })
  }
