import type { ReactNode, RefObject } from 'react'
import type {
  CodeReceipt,
  Contact,
  Login,
  Profile
} from '../../../lib/auth/types'
import type { loginTabs, modes } from './constants'

export type Mode = keyof typeof modes
export type LoginMode = (typeof loginTabs)[number]

export interface Challenge {
  requestId: string
  expiresAt: number
  failures: number
}

/** 同一联系方式的发码与提交可分别被限频。两个时刻都存绝对毫秒值，重开弹窗时重算。 */
export interface Attempt {
  challenge?: Challenge
  sendAfter?: number
  retryAfter?: number
}

export type Attempts = Record<string, Attempt>
export type AttemptEvent =
  | { type: 'sent'; receipt: CodeReceipt }
  | { type: 'sendFailed'; status: number; resendAfter: number }
  | { type: 'invalidCode' }
  | { type: 'throttled'; resendAfter: number }

export interface AuthAttempts {
  byKey: Attempts
  record: (key: string, event: AttemptEvent, now: number) => void
  reset: () => void
}

export interface Notice {
  text: string
  error: boolean
}

/** 导航持有会话和写入状态。弹窗关闭后，请求仍可完成并通过导航反馈结果。 */
export interface AccountSession {
  user: Profile | null
  loading: boolean
  busy: boolean
  notice: Notice | null
  setBusy: (value: boolean) => void
  clearNotice: () => void
  onBackgroundError: (text: string) => void
  isCurrent: () => boolean
  finish: (profile: Profile | null, text: string, error?: boolean) => void
  logout: () => Promise<void>
}

export interface AuthDialogProps {
  initialMode: Mode
  session: AccountSession
  attempts: AuthAttempts
  close: () => void
}

type PasswordName = 'password' | 'currentPassword' | 'newPassword' | 'confirm'
export type FieldName = PasswordName | 'target' | 'code' | 'username'

export interface Problem {
  field?: FieldName
  message: string
}

export interface FieldProps {
  name: FieldName
  label: string
  problem?: Problem
  children: ReactNode
}

export interface PasswordValues {
  currentPassword?: string
  newPassword: string
  confirm: string
}

/** 校验完成后仅保留本次操作需要的值，确认密码和其他模式的草稿不会进入请求。 */
export type Submission =
  | { type: 'invalid'; field: FieldName; message: string }
  | { type: 'login'; input: Login }
  | { type: 'rename'; username: string }
  | { type: 'password'; next: string; current?: string }

export interface AuthFieldsProps {
  mode: Mode
  busy: boolean
  problem?: Problem
  target: string
  setTarget: (value: string) => void
  username: string
  setUsername: (value: string) => void
  code: string
  setCode: (value: string) => void
  contact: Contact | null
  attempt: Attempt
  expired: boolean
  wait: number
  sending: boolean
  send: () => Promise<void>
}

export interface AuthForm {
  dialog: RefObject<HTMLDialogElement | null>
  fields: AuthFieldsProps
  retry: number
  switchLogin: (next: LoginMode) => void
  clearProblem: () => void
  submit: (data: FormData | PasswordValues) => Promise<void>
}
