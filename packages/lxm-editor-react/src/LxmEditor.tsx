'use client'

import { App, ConfigProvider, type ThemeConfig } from 'antd'
import zhCN from 'antd/locale/zh_CN'
import type { ReactNode } from 'react'
import { useStore } from 'zustand'
import { EditorSession as EditorSessionView } from './EditorShell/session/EditorSession'
import { ScoreFilePanels } from './EditorShell/output/ScoreFilePanels'
import { useScoreFileFlow } from './EditorShell/output/use-score-file-flow'
import {
  getEditorSessionFileRef,
  getEditorSessionStore,
  type EditorSession
} from './editor-session.js'
import type {
  LxmEditorNavigation,
  LxmEditorResources,
  LxmEditorToolbar
} from './editor-integration.js'
import type { EditorHost } from './editor-host.js'
import type { ScoreRecognition } from './score-recognition.js'
import type { AudioTransport } from './EditorShell/audio/use-audio-session.js'
import page from './editor-page.module.scss'

// 保留工作区既有色彩和 Ant Design 控件密度。配置仅作用于编辑器子树和它打开的 Portal。
const editorTheme = {
  components: {
    Radio: {
      buttonSolidCheckedBg: '#F0F7FF',
      buttonSolidCheckedColor: '#285BE0',
      buttonSolidCheckedHoverBg: '#E7F0FE',
      buttonSolidCheckedActiveBg: '#DFEAFD'
    },
    Form: {
      itemMarginBottom: 16,
      verticalLabelPadding: '0 0 6px',
      labelColor: '#626E82',
      labelFontSize: 13
    }
  },
  token: {
    colorPrimary: '#285BE0',
    colorText: '#202838',
    colorTextSecondary: '#626E82',
    colorSuccess: '#19734F',
    colorWarning: '#92600C',
    colorError: '#BC3547',
    colorBgLayout: '#F4F6FA',
    colorBgContainer: '#FFFFFF',
    colorBorder: '#8995A8',
    colorBorderSecondary: '#DCE2EC',
    fontFamily: '"PingFang SC", "Microsoft YaHei", Arial, sans-serif',
    fontSize: 13,
    borderRadius: 6,
    controlHeight: 32,
    controlHeightSM: 24,
    controlHeightLG: 40
  }
} satisfies ThemeConfig

export interface LxmEditorProps {
  session: EditorSession
  /** 整页编辑采用 Web 工作台的视口高度和 1400px 最小画布，窄窗可横向滚动。 */
  fullPage?: boolean
  host?: EditorHost
  /** 提供完整的识谱和成品保存能力后才显示入口，默认保持离线工作台。 */
  scoreRecognition?: ScoreRecognition
  /** 官网在图片识谱旁启用音频任务；离线宿主不传，不读取账号或请求音频接口。 */
  audioRecognition?: {
    userId?: string
    login: () => void
    expire: () => void
    request: AudioTransport
  }
  toolbar?: LxmEditorToolbar
  navigation?: LxmEditorNavigation
  resources?: LxmEditorResources
}

/** 工作区为句柄对应的已存在会话构建界面。卸载界面后，宿主仍能通过句柄访问曲谱和历史。 */
export function LxmEditor({ session, fullPage, ...props }: LxmEditorProps) {
  const store = getEditorSessionStore(session)
  const editor = (
    <EditorSessionView
      session={store}
      boundFileRef={getEditorSessionFileRef(session)}
      {...props}
    />
  )
  return (
    <ConfigProvider locale={zhCN} theme={editorTheme}>
      {fullPage ? (
        <div className={page.editorShell} data-editor-page>
          <div className={page.editorContentWrapper}>
            <App className={page.editorContentContainer}>{editor}</App>
          </div>
        </div>
      ) : (
        <App component={false}>{editor}</App>
      )}
    </ConfigProvider>
  )
}

export interface LxmEditorFileActionControls {
  newScore(trigger: HTMLElement | null): void
  importScore(trigger: HTMLElement | null): void
  /** 文件面板或换谱确认打开时，宿主可暂停背景操作，避免与当前建谱或导入交错。 */
  fileDialogOpen: boolean
  notice: string | null
}

export interface LxmEditorFileActionsProps {
  session: EditorSession
  onReplacement?: () => void
  children: (controls: LxmEditorFileActionControls) => ReactNode
}

/** 宿主可在工作区外打开原有文件面板，例如首页建谱成功后再路由到编辑页。 */
export function LxmEditorFileActions({
  session,
  onReplacement,
  children
}: LxmEditorFileActionsProps) {
  const store = getEditorSessionStore(session)
  const sessionId = useStore(store, (state) => state.sessionId)
  // 会话句柄变了就关闭旧对话框，避免旧文件预览把谱写入另一份会话。
  return (
    <FileActions
      key={sessionId}
      session={session}
      onReplacement={onReplacement}
    >
      {children}
    </FileActions>
  )
}

function FileActions({
  session,
  onReplacement,
  children
}: LxmEditorFileActionsProps) {
  const store = getEditorSessionStore(session)
  const document = useStore(store, (state) => state.document)
  const flow = useScoreFileFlow({ session: store, onReplacement })
  return (
    <>
      {children({
        newScore: (trigger) => flow.showPanel('new', trigger),
        importScore: (trigger) => flow.showPanel('import', trigger),
        fileDialogOpen: Boolean(flow.panel || flow.pending),
        notice: flow.notice || null
      })}
      <ConfigProvider locale={zhCN} theme={editorTheme}>
        <ScoreFilePanels flow={flow} session={store} document={document} />
      </ConfigProvider>
    </>
  )
}
