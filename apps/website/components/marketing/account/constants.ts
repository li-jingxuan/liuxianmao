// 同源标签页只通过这个频道通知刷新。有恢复标记时，各页自行查询账号资料。
export const accountChannel = 'lxm-account'
// 提示持续时间为毫秒，失败提示稍长，给用户留出阅读和判断重试的时间。
export const noticeDuration = { success: 2600, error: 5000 }
// 与服务端验证码尝试上限一致。只计明确的错码响应，核验服务异常不消耗次数。
export const maxCodeFailures = 5
export const usernameLimit = 20
export const loginTabs = ['code', 'password'] as const
export const invalidContact = '请输入有效的中国大陆手机号或邮箱。'
export const expiredCode = '验证码已过期，请重新获取。'

// 每种模式按标题、提交按钮、辅助说明排列，切换表单时三处文案同步更新。
export const modes = {
  code: [
    '登录六线猫',
    '登录 / 注册',
    '未注册的手机号或邮箱验证通过后将自动注册。'
  ],
  password: ['登录六线猫', '登录', '忘记密码或还没设置密码？'],
  name: [
    '修改用户名',
    '保存',
    '用户名仅用于展示，登录时仍需使用手机号或邮箱。'
  ],
  set: [
    '设置登录密码',
    '设置密码',
    '密码不能全为空白。设置后仍可用验证码登录。'
  ],
  change: ['修改登录密码', '修改密码', '修改后仅保留本次登录，其他会话将退出。']
} as const
