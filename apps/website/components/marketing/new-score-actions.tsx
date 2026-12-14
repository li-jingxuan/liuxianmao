'use client'

import {
  LxmEditorFileActions,
  type LxmEditorFileActionControls
} from '@liuxianmao/lxm-editor-react'
import { useRouter } from 'next/navigation'
import { useEffect, useRef, type ReactNode, type RefObject } from 'react'
import { websiteEditorSession } from '../../app/website-editor-session'
import '@liuxianmao/lxm-editor-react/styles.css'

type EntryProps = { className: string; children: ReactNode }

function NewScoreButton({
  className,
  children,
  newScore,
  fileDialogOpen,
  firstOpenRef
}: EntryProps &
  Pick<LxmEditorFileActionControls, 'newScore' | 'fileDialogOpen'> & {
    firstOpenRef: RefObject<boolean>
  }) {
  const button = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    // 首次点击时模块尚未挂载。补开一次并记录当前按钮，取消时沿用文件流的焦点恢复。
    if (!firstOpenRef.current) return
    firstOpenRef.current = false
    newScore(button.current)
  }, [firstOpenRef, newScore])

  return (
    <button
      type='button'
      ref={button}
      className={className}
      disabled={fileDialogOpen}
      onClick={(event) => newScore(event.currentTarget)}
    >
      {children}
    </button>
  )
}

export function NewScoreActions({ className, children }: EntryProps) {
  const router = useRouter()
  // 文件会话换谱后会重新挂载内部按钮。首次打开标记留在外层，避免确认换谱后再次弹出表单。
  const firstOpenRef = useRef(true)

  // 与编辑页共用会话和未导出确认。只有曲谱校验并写入会话后才进入编辑页。
  return (
    <LxmEditorFileActions
      session={websiteEditorSession}
      onReplacement={() => router.push('/editor')}
    >
      {({ newScore, fileDialogOpen }) => (
        <NewScoreButton
          className={className}
          newScore={newScore}
          fileDialogOpen={fileDialogOpen}
          firstOpenRef={firstOpenRef}
        >
          {children}
        </NewScoreButton>
      )}
    </LxmEditorFileActions>
  )
}
