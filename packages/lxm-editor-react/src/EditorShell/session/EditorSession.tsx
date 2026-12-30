'use client'

import { useStore } from 'zustand'
import { useEffect, useMemo, useRef, type RefObject } from 'react'
import type { ScoreRecognition } from '../../score-recognition'
import { createRecognitionBatch } from '../recognition/batch'
import { useAudioSession } from '../audio/use-audio-session'
import type { LxmEditorProps } from '../../LxmEditor'
import type { StoreApi } from 'zustand/vanilla'
import { EditorStoreContext } from '../../stores/editor-context'
import type { EditorStoreState } from '../../stores/editor-store'
import { EditorShell } from '..'
import { EditorSessionRuntime } from './EditorSessionRuntime'
import type {
  LxmEditorNavigation,
  LxmEditorResources,
  LxmEditorToolbar
} from '../../editor-integration'
import { EditorResourceProvider } from '../../resources/editor-resources'
import type { EditorHost } from '../../editor-host'
import type { BoundScoreFile } from '../output/use-score-file-flow'

/** 外部替换成功后重建壳：复用 React 清理机制取消延迟输入、指针与侧栏草稿。 */
export const EditorSession = ({
  session,
  navigation,
  resources,
  toolbar,
  scoreRecognition,
  audioRecognition,
  host,
  boundFileRef
}: {
  session: StoreApi<EditorStoreState>
  host?: EditorHost
  scoreRecognition?: ScoreRecognition
  audioRecognition?: LxmEditorProps['audioRecognition']
  navigation?: LxmEditorNavigation
  resources?: LxmEditorResources
  toolbar?: LxmEditorToolbar
  boundFileRef?: RefObject<BoundScoreFile | undefined>
}) => {
  const sessionId = useStore(session, (state) => state.sessionId)
  const version = useStore(session, (state) => state.sessionVersion)
  // 批次属于工作区。换谱只重建下方编辑区，成品在有效期内仍可下载。宿主或会话句柄切换时终止旧请求。
  const recognition = useMemo(
    () => scoreRecognition && createRecognitionBatch(scoreRecognition),
    [scoreRecognition]
  )
  useEffect(() => () => recognition?.reset(), [recognition, sessionId])
  // 换谱只替换下层编辑器，任务、原音和已确认的校对仍归账号会话；收起、切换图片也不销毁订阅。
  const audio = useAudioSession(
    audioRecognition?.userId,
    audioRecognition?.expire,
    audioRecognition?.request
  )
  // 文件绑定来自公开会话。换谱会重建工作区，并用会话身份过滤旧的授权。
  const localFileRef = useRef<BoundScoreFile | undefined>(undefined)
  return (
    <EditorResourceProvider paths={resources}>
      <EditorStoreContext.Provider value={session}>
        <EditorSessionRuntime key={`${sessionId}:${version}`} session={session}>
          <EditorShell
            recognition={recognition}
            audio={
              audioRecognition && recognition
                ? { ...audio, ...audioRecognition }
                : undefined
            }
            navigation={navigation}
            toolbar={toolbar}
            host={host}
            boundFileRef={boundFileRef ?? localFileRef}
          />
        </EditorSessionRuntime>
      </EditorStoreContext.Provider>
    </EditorResourceProvider>
  )
}
