// @env browser
import type { ReactElement } from 'react'
import { Button, Form, Input } from 'antd'
import { modes } from './constants'
import type { AuthForm, PasswordValues, Problem } from './types'
import { newPasswordError } from './validation'

interface PasswordFormProps extends Pick<
  AuthForm,
  'retry' | 'submit' | 'clearProblem'
> {
  id: string
  mode: 'set' | 'change'
  busy: boolean
  problem?: Problem
}

/** 首次设密与改密共用规则。失焦只检查当前字段，依赖项变化后更新已填过的字段，
 * 直接按 Enter 也会执行整表校验。密码草稿只保留到弹窗卸载。 */
export function PasswordForm({
  id,
  mode,
  busy,
  problem,
  retry,
  submit,
  clearProblem
}: PasswordFormProps): ReactElement {
  const [, action, hint] = modes[mode]
  const currentError =
    problem?.field === 'currentPassword' ? problem.message : undefined
  return (
    <Form<PasswordValues>
      aria-labelledby={id}
      aria-busy={busy}
      layout='vertical'
      size='large'
      requiredMark={false}
      validateTrigger='onBlur'
      scrollToFirstError={{ focus: true }}
      onValuesChange={clearProblem}
      onFinish={submit}
    >
      {mode === 'change' && (
        <Form.Item
          name='currentPassword'
          label='当前密码'
          rules={[{ required: true, message: '请输入当前密码。' }]}
          validateStatus={currentError ? 'error' : undefined}
          help={currentError && <span role='alert'>{currentError}</span>}
        >
          {/* 请求中保持只读，让服务端返回旧密码错误时仍可立即回焦。 */}
          <Input.Password
            readOnly={busy}
            name='currentPassword'
            autoComplete='current-password'
            placeholder='请输入当前密码'
          />
        </Form.Item>
      )}
      <Form.Item
        name='newPassword'
        label='新密码'
        dependencies={mode === 'change' ? ['currentPassword'] : []}
        rules={[
          ({ getFieldValue }) => ({
            async validator(_, value) {
              const message = newPasswordError(
                value,
                getFieldValue('currentPassword')
              )
              if (message) throw new Error(message)
            }
          })
        ]}
      >
        <Input.Password
          readOnly={busy}
          name='newPassword'
          autoComplete='new-password'
          placeholder='请输入 8 至 32 个字符'
        />
      </Form.Item>
      <Form.Item
        name='confirm'
        label='确认新密码'
        dependencies={['newPassword']}
        rules={[
          ({ getFieldValue }) => ({
            async validator(_, value) {
              if (!value) throw new Error('请再次输入新密码。')
              if (value !== getFieldValue('newPassword'))
                throw new Error('两次输入的新密码不一致。')
            }
          })
        ]}
        extra={hint}
      >
        <Input.Password
          readOnly={busy}
          name='confirm'
          autoComplete='new-password'
          placeholder='请再次输入新密码'
        />
      </Form.Item>
      {problem && !problem.field && <p role='alert'>{problem.message}</p>}
      <Button
        type='primary'
        block
        htmlType='submit'
        loading={busy}
        disabled={busy || !!retry}
      >
        {busy ? '正在保存…' : retry ? `${retry} 秒后重试` : action}
      </Button>
    </Form>
  )
}
