// @env browser
'use client'

import { LxmEditor } from '@liuxianmao/lxm-editor-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useCallback, useLayoutEffect, useMemo, useRef } from 'react'
import {
  AccountControls,
  useAccountEntry
} from '../../components/marketing/account/account-entry'
import { websiteEditorResources } from '../../lib/editor/resources'
import { request } from '../../lib/http/client'
import { createWorkspaceRecognition } from '../../lib/score-recognition/workspace'
import {
  resetWebsiteEditorSession,
  websiteEditorSession
} from '../website-editor-session'

/** 主动退出或换号才切换宿主。普通重渲染、改名和同账号重新登录保留原有批次。 */
export function EditorWorkspace({ learningOpen }: { learningOpen: boolean }) {
  const router = useRouter()
  const account = useAccountEntry()
  const {
    mode,
    setMode,
    session: { user, loading, expire, expiredId }
  } = account
  const requested = useRef(false)
  const login = useCallback(() => {
    requested.current = true
    setMode('code')
  }, [setMode])
  const owner = user?.id ?? expiredId
  const recognition = useMemo(() => createWorkspaceRecognition(owner), [owner])
  const signedIn = !!user
  useLayoutEffect(() => {
    recognition.sync({
      loading,
      login,
      onExpire: signedIn ? expire : undefined,
      fromLogin: requested.current
    })
    return recognition.stop
  }, [recognition, loading, signedIn, expire, login])
  // 只有从识谱入口完成登录才自动查额。取消后从顶栏登录仍需手动开始。
  useLayoutEffect(() => {
    if (!mode) requested.current = false
  }, [mode])
  return (
    <LxmEditor
      fullPage
      session={websiteEditorSession}
      resources={websiteEditorResources}
      scoreRecognition={recognition.host}
      // 音频按有效账号隔离。图片允许同账号重新登录后继续取件，音频失效则立即清除本地原音和手改。
      audioRecognition={{ userId: user?.id, login, expire, request }}
      navigation={{
        homeHref: '/',
        headerExtra: <AccountControls compact account={account} />,
        // 只在显式开启本地进阶预览时声明入口，公共写谱工作台仍使用同一会话和退出确认。
        learningHref: learningOpen ? '/guitar-advanced' : undefined,
        onNavigate: router.push,
        onDiscard: resetWebsiteEditorSession,
        // 交由 Next Link 处理修饰键打开和客户端导航，编辑器会话继续负责离开确认。
        renderLink: (props) => <Link {...props} />
      }}
    />
  )
}
