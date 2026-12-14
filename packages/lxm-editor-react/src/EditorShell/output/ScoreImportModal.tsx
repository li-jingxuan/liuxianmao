'use client'

import { Button } from 'antd'
import { readScoreTonality, type ILXMDocument } from '@liuxianmao/lxm-editor'
import { useEffect, useRef, useState } from 'react'
import type { StoreApi } from 'zustand/vanilla'
import type { EditorStoreState } from '../../stores/editor-store'
import {
  captureEditorVersion,
  sameEditorVersion,
  type EditorSessionVersion
} from '../session/editor-session-version'
import { displaySignature } from './new-score'
import { ScoreFileDialog } from './ScoreFileDialog'
import {
  decodeScoreFile,
  SCORE_FILE_EXTENSION,
  SCORE_FILE_LABEL,
  SCORE_FILE_MAX_BYTES
} from './score-file'
import type { NativeImport, RecognizedImport } from './use-score-file-flow'
import styles from './score-file.module.scss'

type Candidate = {
  name: string
  document: ILXMDocument
  sourceVersion?: number
  version: EditorSessionVersion
}

/** 本地文件、桌面候选和识谱整谱共用严格解码与失败分类，未经校验的字节不能进入编辑会话。 */
function inspectCandidate(
  name: string,
  bytes: ArrayBuffer,
  version: EditorSessionVersion,
  recognized = false
) {
  const checked = decodeScoreFile(bytes)
  if (checked.ok) {
    const candidate: Candidate = {
      name,
      document: checked.document,
      sourceVersion: checked.upgraded ? checked.sourceVersion : undefined,
      version
    }
    return { candidate, errors: [], summary: '' }
  }
  // 识谱预览没有本地选文件入口。保留解码详情，但失败提示指向可执行的重试操作。
  if (recognized)
    return {
      candidate: undefined,
      errors: checked.errors,
      summary: '识谱成品无法打开，请取消后重试。'
    }
  const summary =
    checked.reason === 'format'
      ? ''
      : checked.reason === 'version'
        ? '此文件版本暂不支持，请使用兼容版本导出的曲谱。'
        : checked.reason === 'syntax'
          ? `文件内容无法读取，请重新选择原始 ${SCORE_FILE_EXTENSION} 文件。`
          : '曲谱结构无效，请检查原文件后重试。'
  return { candidate: undefined, errors: checked.errors, summary }
}

export function ScoreImportModal({
  session,
  canContinue,
  onClose,
  onOpen,
  recognizedFile,
  nativeFile,
  nativeBusy,
  nativeError
}: {
  session: StoreApi<EditorStoreState>
  canContinue: () => boolean
  onClose: () => void
  onOpen: (
    document: ILXMDocument,
    filename: string,
    version: EditorSessionVersion,
    sourceVersion?: number
  ) => void
  recognizedFile?: RecognizedImport
  nativeFile?: NativeImport
  nativeBusy?: boolean
  nativeError?: string
}) {
  const input = useRef<HTMLInputElement>(null)
  const canContinueRef = useRef(canContinue)
  const request = useRef(0)
  const reading = useRef(false)
  const [busy, setBusy] = useState(false)
  // 已取回的成品与桌面候选都可直接预览。此后只使用解码快照，链接过期不影响本次确认。
  const providedFile = recognizedFile ?? nativeFile
  const [{ candidate, errors, summary: errorSummary }, setPreview] = useState(
    () =>
      providedFile
        ? inspectCandidate(
            providedFile.name,
            providedFile.bytes,
            providedFile.version,
            !!recognizedFile
          )
        : { candidate: undefined, errors: [], summary: '' }
  )

  const clearCandidate = (errors: string[] = []) =>
    setPreview({ candidate: undefined, errors, summary: '' })

  useEffect(
    () => () => {
      request.current += 1
    },
    []
  )
  useEffect(() => {
    canContinueRef.current = canContinue
  }, [canContinue])

  const readFile = async (files: FileList | undefined) => {
    if (!files?.length || reading.current || !canContinueRef.current()) return
    clearCandidate()
    if (files.length !== 1) {
      clearCandidate([`请一次选择一个 ${SCORE_FILE_EXTENSION} 曲谱文件。`])
      return
    }
    const file = files[0]!
    // 文件选择器的过滤可被绕过，拖放也会直达这里。先校验最终扩展名，兼容大小写，
    // 再校验内容、版本和排版，避免把任意改名文件识别成六线猫曲谱。
    if (!file.name.toLowerCase().endsWith(SCORE_FILE_EXTENSION)) {
      clearCandidate([`请选择 ${SCORE_FILE_EXTENSION} 曲谱文件。`])
      return
    }
    if (file.size > SCORE_FILE_MAX_BYTES) {
      clearCandidate([
        `曲谱文件为 ${(file.size / 1024 / 1024).toFixed(2)} MiB，超过 10 MiB 上限。`
      ])
      return
    }
    const version = captureEditorVersion(session.getState())
    const generation = ++request.current
    reading.current = true
    setBusy(true)
    try {
      const bytes = await file.arrayBuffer()
      if (generation !== request.current) return
      if (!sameEditorVersion(session.getState(), version)) {
        clearCandidate(['读取期间曲谱已变化，请重新选择文件。'])
        return
      }
      if (!canContinueRef.current()) return
      setPreview(inspectCandidate(file.name, bytes, version))
    } catch {
      if (generation === request.current)
        clearCandidate(['文件读取失败，请重新选择。'])
    } finally {
      if (generation === request.current) {
        reading.current = false
        setBusy(false)
      }
    }
  }

  const close = () => {
    request.current += 1
    onClose()
  }
  const open = () => {
    if (!candidate) return
    if (!sameEditorVersion(session.getState(), candidate.version)) {
      clearCandidate([
        recognizedFile
          ? '当前曲谱已变化，请重新打开识谱预览。'
          : '当前曲谱已变化，请重新选择文件。'
      ])
      return
    }
    onOpen(
      candidate.document,
      candidate.name,
      candidate.version,
      candidate.sourceVersion
    )
  }
  const score = candidate?.document.score
  const measures = score?.tracks[0]?.measures
  const tonality = candidate && readScoreTonality(candidate.document)

  return (
    <ScoreFileDialog
      title={providedFile ? '打开曲谱预览' : '导入曲谱'}
      onClose={close}
      busy={nativeBusy}
    >
      {!providedFile && (
        <div
          className={styles.dropZone}
          onDragOver={(event) => {
            event.preventDefault()
            event.dataTransfer.dropEffect = busy ? 'none' : 'copy'
          }}
          onDrop={(event) => {
            event.preventDefault()
            void readFile(event.dataTransfer.files)
          }}
        >
          <p>将曲谱拖到这里，或从电脑选择文件。</p>
          <small>{SCORE_FILE_LABEL} · 最大 10 MiB</small>
          <Button
            data-initial-focus
            htmlType='button'
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            {candidate ? '重新选择' : '选择文件'}
          </Button>
          <input
            ref={input}
            type='file'
            accept={SCORE_FILE_EXTENSION}
            className={styles.hiddenInput}
            aria-label='选择六线猫曲谱文件'
            onChange={(event) => {
              const fileInput = event.currentTarget
              void readFile(fileInput.files ?? undefined)
              fileInput.value = ''
            }}
          />
        </div>
      )}
      {busy && <p role='status'>正在读取曲谱…</p>}
      {nativeError && (
        <p role='alert' className={styles.error}>
          {nativeError}
        </p>
      )}
      {!!errors.length && (
        <div role='alert' className={styles.error}>
          <p>{errorSummary || errors[0]}</p>
          {(errorSummary || errors.length > 1) && (
            <details>
              <summary>查看错误详情（{errors.length} 项）</summary>
              <ul>
                {errors.slice(0, 5).map((error, index) => (
                  <li key={index}>{error}</li>
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
      {score && candidate && (
        <>
          <dl aria-label='导入曲谱预览' aria-live='polite'>
            <dt>文件</dt>
            <dd>{candidate.name}</dd>
            {nativeFile?.path && (
              <>
                <dt>位置</dt>
                <dd>{nativeFile.path}</dd>
              </>
            )}
            <dt>曲名</dt>
            <dd>{score.title.trim() || '未命名曲谱'}</dd>
            {recognizedFile && (
              <>
                <dt>音轨</dt>
                <dd>{score.tracks[0]?.name || '未命名音轨'}</dd>
                <dt>速度</dt>
                {/* 原图可能没有速度标记，不能用试听默认值冒充识谱结果。 */}
                <dd>
                  {score.tempoBpm === undefined
                    ? '未设置'
                    : `${score.tempoBpm} BPM`}
                </dd>
                <dt>格式版本</dt>
                <dd>
                  .lxm v
                  {candidate.sourceVersion ?? candidate.document.schemaVersion}
                </dd>
              </>
            )}
            <dt>编谱作者</dt>
            <dd>{score.arranger || '未填写'}</dd>
            <dt>拍号</dt>
            <dd>
              {measures?.[0] && displaySignature(measures[0].timeSignature)}
            </dd>
            <dt>小节</dt>
            <dd>{measures?.length}</dd>
            <dt>{recognizedFile ? '调号' : '数字 1'}</dt>
            <dd>{score.keySignature ? `1=${score.keySignature}` : '未设置'}</dd>
            <dt>调性</dt>
            <dd>
              {tonality?.kind === 'confirmed'
                ? `${tonality.tonality.tonic} ${tonality.tonality.mode === 'major' ? '大调' : '小调'}`
                : '大小调未确认'}
            </dd>
          </dl>
          {candidate.sourceVersion !== undefined && (
            <p>
              版本 {candidate.sourceVersion} 将升级后打开，原文件不会被覆盖。
            </p>
          )}
          {recognizedFile && (
            <>
              <p>
                确认后将在当前会话打开整谱，替换《
                {candidate.version.document?.score.title.trim() || '未命名曲谱'}
                》。
              </p>
              <p>
                打开后请导出 .lxm 到本地。新建转换任务会保留编辑器中的曲谱。
              </p>
            </>
          )}
        </>
      )}
      <div className={styles.actions}>
        <Button
          data-initial-focus={providedFile ? true : undefined}
          disabled={nativeBusy}
          onClick={close}
        >
          取消
        </Button>
        <Button
          type='primary'
          onClick={open}
          disabled={!candidate || busy}
          loading={nativeBusy}
        >
          {recognizedFile ? '确认打开' : '打开曲谱'}
        </Button>
      </div>
    </ScoreFileDialog>
  )
}
