'use client'

import { Button } from 'antd'
import type { ILXMDocument } from '@liuxianmao/lxm-editor'
import type { StoreApi } from 'zustand/vanilla'
import type { EditorStoreState } from '../../stores/editor-store'
import { captureEditorVersion } from '../session/editor-session-version'
import { NewScoreModal } from './NewScoreModal'
import { ScoreFileDialog } from './ScoreFileDialog'
import { ScoreImportModal } from './ScoreImportModal'
import { SCORE_FILE_LABEL, scoreFileName } from './score-file'
import type { useScoreFileFlow } from './use-score-file-flow'
import styles from './score-file.module.scss'

const exportLabel = `导出${SCORE_FILE_LABEL}`

export function ScoreFilePanels({
  flow,
  session,
  document
}: {
  flow: ReturnType<typeof useScoreFileFlow>
  session: StoreApi<EditorStoreState>
  document: ILXMDocument | null
}) {
  const scoreTitle = document?.score.title ?? ''
  const title = scoreTitle.trim() || '未命名曲谱'
  const firstExport = session.getState().requiresExportConfirmation
  const confirmingExport = flow.panel === 'json' && !!flow.downloaded
  const showExport =
    !flow.host &&
    flow.pending?.kind !== 'recognition' &&
    (flow.pending || confirmingExport)
  // 换谱仍在同一工作区中，不会打断识谱。只有真正离开时才显示中断提示。
  const interruption = flow.recognizing &&
    flow.pending?.kind !== 'replacement' && (
      <p>AI 图片识谱正在转换中，离开将中断本次转换。</p>
    )
  return (
    <>
      {flow.panel === 'new' && (
        <NewScoreModal
          onCancel={flow.cancel}
          onCreate={(candidate) => {
            flow.requestReplacement(
              candidate,
              'new',
              captureEditorVersion(session.getState())
            )
          }}
        />
      )}
      {flow.panel === 'import' && (
        <ScoreImportModal
          session={session}
          nativeFile={flow.nativeImport}
          recognizedFile={flow.recognizedImport}
          nativeBusy={flow.saving}
          nativeError={flow.error}
          canContinue={flow.checkDrafts}
          onClose={flow.cancel}
          onOpen={(candidate, name, version, sourceVersion) => {
            flow.requestReplacement(
              candidate,
              flow.recognizedImport ? 'recognized' : 'file',
              version,
              name,
              sourceVersion
            )
          }}
        />
      )}
      {flow.panel === 'json' && !confirmingExport && (
        <ScoreFileDialog title={exportLabel} onClose={flow.cancel}>
          <dl>
            <dt>曲名</dt>
            <dd>{title}</dd>
            <dt>文件名</dt>
            <dd>{scoreFileName(scoreTitle)}</dd>
          </dl>
          <p>下次导入此文件即可继续编辑。</p>
          {flow.error && (
            <p role='alert' className={styles.error}>
              {flow.error}
            </p>
          )}
          <div className={styles.actions}>
            <Button data-initial-focus onClick={flow.cancel}>
              取消
            </Button>
            <Button type='primary' onClick={() => flow.exportJson(false)}>
              {exportLabel}
            </Button>
          </div>
        </ScoreFileDialog>
      )}
      {flow.pending && flow.host && (
        <ScoreFileDialog
          title='离开前保存曲谱？'
          onClose={flow.cancel}
          busy={flow.saving}
        >
          <p>
            即将{flow.pending.label}。「{title}」有未保存的内容。
          </p>
          {flow.host.exportScore && flow.downloaded && (
            <p role='status'>已另存「{flow.downloaded}」。</p>
          )}
          {flow.error && (
            <p role='alert' className={styles.error}>
              {flow.error}
            </p>
          )}
          <div className={styles.actions}>
            <Button
              data-initial-focus
              disabled={flow.saving}
              onClick={flow.cancel}
            >
              继续编辑
            </Button>
            <Button
              danger
              disabled={flow.saving}
              onClick={() => flow.finishLeave(true)}
            >
              不保存并继续
            </Button>
            {flow.error && (
              <Button
                disabled={flow.saving}
                onClick={() => void flow.saveNative(true, true)}
              >
                另存为…
              </Button>
            )}
            <Button
              type='primary'
              loading={flow.saving}
              onClick={() => void flow.saveNative(false, true)}
            >
              保存并继续
            </Button>
          </div>
        </ScoreFileDialog>
      )}
      {/* 单独离开识谱时无需放弃或导出当前曲谱，默认焦点放在保留连接的操作上。 */}
      {flow.pending?.kind === 'recognition' && (
        <ScoreFileDialog title='确认离开编辑器？' onClose={flow.cancel}>
          <p>即将{flow.pending.label}。</p>
          {interruption}
          {flow.error && (
            <p role='alert' className={styles.error}>
              {flow.error}
            </p>
          )}
          <div className={styles.actions}>
            <Button data-initial-focus onClick={flow.cancel}>
              留下
            </Button>
            <Button danger onClick={() => flow.finishLeave(false)}>
              确认离开
            </Button>
          </div>
        </ScoreFileDialog>
      )}
      {/* 识谱首次主动导出与离开保护共用下载确认。只有离开或换谱才提供放弃选项、执行后续动作。 */}
      {showExport && (
        <ScoreFileDialog
          title={
            firstExport && flow.downloaded
              ? '确认曲谱已下载'
              : firstExport && flow.pending?.kind === 'replacement'
                ? '换谱前导出当前曲谱？'
                : '离开前导出曲谱？'
          }
          onClose={flow.cancel}
        >
          {flow.pending && <p>即将{flow.pending.label}。</p>}
          {flow.pending && interruption}
          {flow.downloaded ? (
            <p role='status'>
              已发起{SCORE_FILE_LABEL}下载「{flow.downloaded}
              」。
              {firstExport
                ? '请在本地确认文件已保存。'
                : '请确认文件已下载，再继续。'}
            </p>
          ) : (
            <p>
              「{title}」还有未导出的内容。下载{SCORE_FILE_LABEL}
              后，下次可导入继续编辑。
            </p>
          )}
          {flow.error && (
            <p role='alert' className={styles.error}>
              {flow.error}
            </p>
          )}
          <div className={styles.actions}>
            <Button data-initial-focus onClick={flow.cancel}>
              继续编辑
            </Button>
            {flow.downloaded ? (
              <>
                <Button onClick={() => flow.exportJson(!!flow.pending)}>
                  重新下载
                </Button>
                <Button
                  type='primary'
                  onClick={
                    confirmingExport
                      ? flow.confirmExport
                      : () => flow.finishLeave(false)
                  }
                >
                  {confirmingExport ? '已下载' : '已下载，继续'}
                </Button>
              </>
            ) : (
              <>
                <Button danger onClick={() => flow.finishLeave(true)}>
                  不导出并继续
                </Button>
                <Button type='primary' onClick={() => flow.exportJson(true)}>
                  {firstExport ? '导出 .lxm' : exportLabel}
                </Button>
              </>
            )}
          </div>
        </ScoreFileDialog>
      )}
    </>
  )
}
