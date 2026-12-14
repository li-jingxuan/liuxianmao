// 登录只接受固定样例。示例账号在内存中记录演示密码序号和用户确认的展示名，刷新即重置。
const $ = (selector) => document.querySelector(selector)
const dialog = $('dialog')
const entry = $('#entry')
const panel = $('#panel')
const target = $('#target')
const username = $('#username')
const code = $('#code')
const send = $('#send')
const submit = $('#submit')
const scenario = $('#scenario')
const samples = [
  { kind: 'phone', value: '13800000000', mask: '138****0000' },
  {
    kind: 'email',
    value: 'tab@example.com',
    mask: 't***@example.com',
    password: 1
  },
  { kind: 'email', value: 'new@example.com', mask: 'n***@example.com' }
]
const passwords = [null, 'Guitar2026', 'Valley2026']
let user, mode, toastTimer, timer, pending
let sequence = 0
const isLogin = () => mode === 'code' || mode === 'password'
const icon = (id) => `<svg aria-hidden="true"><use href="#${id}"></use></svg>`

function notify(text, success = true) {
  clearTimeout(toastTimer)
  $('#toast span').textContent = text
  $('#toast svg').toggleAttribute('hidden', !success)
  $('#toast').hidden = false
  toastTimer = setTimeout(() => ($('#toast').hidden = true), 3000)
}

// 同一个导航保留当前页面和滚动位置。Esc 从菜单、对话框逐层返回稳定的触发按钮。
function showPanel(open) {
  panel.hidden = !open
  if (user) entry.setAttribute('aria-expanded', String(open))
}
function updateNav() {
  showPanel(false)
  entry.classList.toggle('primary', !user)
  if (!user) {
    entry.textContent = '登录 / 注册'
    entry.removeAttribute('aria-expanded')
    entry.removeAttribute('aria-controls')
    entry.setAttribute('aria-haspopup', 'dialog')
    $('#identity').textContent = ''
    $('#contact').textContent = ''
    return
  }
  entry.removeAttribute('aria-haspopup')
  entry.setAttribute('aria-controls', 'panel')
  // 展示名只能作为文本使用。菜单保留完整姓名与当前账号，用户名永远不参与联系方式匹配。
  entry.innerHTML = icon('user') + '<span dir="auto"></span>' + icon('down')
  const display = user.username || user.mask
  $('#entry span').textContent = display
  $('#entry span').title = display
  $('#identity').textContent = display
  $('#contact').textContent = user.username ? user.mask : '尚未设置用户名'
  $('#passwordAction span').textContent = user.password
    ? '修改密码'
    : '设置密码'
  $('#passwordAction small').hidden = !user.password
}
entry.onclick = () => (user ? showPanel(panel.hidden) : openAuth('code'))
entry.onkeydown = (event) => {
  if (user && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
    event.preventDefault()
    showPanel(true)
    $(event.key === 'ArrowDown' ? '#nameAction' : '#logout').focus()
  }
}
panel.onkeydown = (event) => {
  if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return
  event.preventDefault()
  const buttons = [...panel.querySelectorAll('button')]
  const step = event.key === 'ArrowDown' ? 1 : -1
  buttons[
    (buttons.indexOf(event.target) + step + buttons.length) % buttons.length
  ].focus()
}
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && !panel.hidden) {
    showPanel(false)
    entry.focus()
  }
})
for (const name of ['click', 'focusin']) {
  document.addEventListener(name, (event) => {
    if (!event.target.closest('.account')) showPanel(false)
  })
}
$('#nameAction').onclick = () => openAuth('name')
$('#passwordAction').onclick = () => openAuth(user.password ? 'change' : 'set')
$('#logout').onclick = () => {
  user = null
  updateNav()
  entry.focus()
  notify('已退出登录')
}
document.querySelectorAll('[data-page]').forEach((button) => {
  button.onclick = () => {
    const home = button.dataset.page === 'home'
    $('#home').hidden = !home
    $('#download').hidden = home
    $('nav [aria-current]').removeAttribute('aria-current')
    const active = $(`nav [data-page="${button.dataset.page}"]`)
    active.setAttribute('aria-current', 'page')
    if (button.closest('[hidden]')) active.focus()
    window.scrollTo(0, 0)
  }
})
document.querySelectorAll('[data-context]').forEach((button) => {
  button.onclick = () =>
    notify('离线稿仅演示账号操作，请点击右上角的账号入口。', false)
})

// 登录接口只有 hasPassword，没有 isNew。验证成功统一返回原页，用户需要时再从菜单设密码。
function openAuth(next) {
  showPanel(false)
  $('#toast').hidden = true
  target.value = ''
  switchMode(next)
  dialog.showModal()
  firstField().focus()
  timer = setInterval(syncTime, 250)
}
function closeAuth() {
  clearInterval(timer)
  clearTimeout(pending)
  setBusy(false)
  dialog.close()
  $('form').reset()
  $('#passwordFields').replaceChildren()
  entry.focus({ preventScroll: true })
}
$('#close').onclick = closeAuth
$('#cancel').onclick = closeAuth
dialog.oncancel = (event) => {
  event.preventDefault()
  closeAuth()
}
const firstField = () => {
  if (mode === 'name') return username
  return isLogin() ? target : $('#current') || $('#next')
}
const labels = {
  name: '修改用户名',
  code: '登录六线猫',
  password: '登录六线猫',
  set: '设置登录密码',
  change: '修改登录密码'
}
const actions = {
  name: '保存',
  code: '登录 / 注册',
  password: '登录',
  set: '设置密码',
  change: '模拟修改密码'
}
const hints = {
  name: '用户名仅用于展示，登录时仍需使用手机号或邮箱。',
  code: '未注册的手机号或邮箱验证通过后将自动注册。',
  password:
    '忘记密码或还没设置密码？<button type="button" id="fallback">用验证码登录</button>',
  set: '密码不能全为空白。设置后仍可用验证码登录。',
  change: '新密码不能全为空白，也不能与当前密码相同。'
}
function passwordField(id, label, placeholder) {
  return `<div class="group"><label for="${id}">${label}</label>
    <div class="field"><input type="password" id="${id}" aria-describedby="${id}Error" autocomplete="off" placeholder="${placeholder}">
      <button class="reveal" type="button" aria-label="显示${label}">${icon('eye')}</button></div>
    <div id="${id}Error" role="alert"></div></div>`
}
function switchMode(next) {
  mode = next
  clearErrors()
  code.value = ''
  $('#heading').textContent = labels[mode]
  $('#tip').innerHTML = hints[mode]
  $('#profile').hidden = isLogin()
  $('#profile').textContent =
    mode === 'name' ? `当前账号　${user.mask}` : (user?.mask ?? '')
  $('#proposal').hidden = mode !== 'change'
  $('[role=tablist]').hidden = !isLogin()
  $('#accountGroup').hidden = !isLogin()
  $('#codeGroup').hidden = mode !== 'code'
  $('#nameGroup').hidden = $('#cancel').hidden = mode !== 'name'
  username.value = mode === 'name' ? user.username || '' : ''
  updateNameCount()
  $('#fields').setAttribute('role', isLogin() ? 'tabpanel' : 'group')
  $('#fields').setAttribute(
    'aria-labelledby',
    isLogin() ? mode + 'Tab' : 'heading'
  )
  for (const method of ['code', 'password']) {
    const tab = $('#' + method + 'Tab')
    tab.setAttribute('aria-selected', String(method === mode))
    tab.tabIndex = method === mode ? 0 : -1
  }
  const current =
    mode === 'change'
      ? passwordField('current', '当前密码', '请输入当前密码')
      : ''
  let fields = ''
  if (mode === 'password')
    fields = passwordField('password', '密码', '请输入登录密码')
  if (mode === 'set' || mode === 'change') {
    fields =
      current +
      passwordField('next', '新密码', '请输入 8 至 128 个字符') +
      passwordField('confirm', '确认新密码', '请再次输入新密码')
  }
  $('#passwordFields').innerHTML = fields
  document.querySelectorAll('.reveal').forEach((button) => {
    button.onclick = () => {
      const input = button.previousElementSibling
      const reveal = input.type === 'password'
      input.type = reveal ? 'text' : 'password'
      button.innerHTML = icon(reveal ? 'blind' : 'eye')
      button.setAttribute(
        'aria-label',
        (reveal ? '隐藏' : '显示') + input.labels[0].textContent
      )
    }
  })
  if ($('#fallback'))
    $('#fallback').onclick = () => {
      switchMode('code')
      if (!sample()) target.focus()
      else if (active(sample())) code.focus()
      else if (send.disabled) target.focus()
      else send.focus()
    }
  configureScenes()
  setBusy(false)
  showExamples()
}
for (const method of ['code', 'password']) {
  const tab = $('#' + method + 'Tab')
  tab.onclick = () => {
    if (mode !== method) switchMode(method)
  }
  tab.onkeydown = (event) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const next =
      event.key === 'Home'
        ? 'code'
        : event.key === 'End'
          ? 'password'
          : mode === 'code'
            ? 'password'
            : 'code'
    if (mode !== next) switchMode(next)
    $('#' + next + 'Tab').focus()
  }
}

// 联系方式规范化只用于匹配样例。更换目标会清掉表单中的旧码，各目标独立保留冷却和请求状态。
const normalize = () =>
  target.value
    .trim()
    .toLowerCase()
    .replace(/^(?:\+?86)(?=1\d{10}$)/, '')
const sample = () => samples.find((account) => account.value === normalize())
const active = (account) => account?.request?.until > Date.now()
const seconds = (deadline) =>
  Math.max(0, Math.ceil(((deadline || 0) - Date.now()) / 1000))
function clearErrors() {
  document
    .querySelectorAll('[role=alert]')
    .forEach((node) => (node.textContent = ''))
  document
    .querySelectorAll('[aria-invalid]')
    .forEach((node) => node.removeAttribute('aria-invalid'))
}
function invalid(input, message) {
  input.setAttribute('aria-invalid', 'true')
  $('#' + input.id + 'Error').textContent = message
  input.focus()
  input.select()
}
function checkAccount() {
  const value = normalize()
  if (!value) invalid(target, '请输入手机号或邮箱。')
  else if (
    !/^1[3-9]\d{9}$/.test(value) &&
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
  )
    invalid(target, '请输入有效的中国大陆手机号或邮箱。')
  else if (!sample()) invalid(target, '离线演示仅接受示例账号，请在下方选择。')
  else return sample()
}
$('form').oninput = (event) => {
  const input = event.target
  input.removeAttribute('aria-invalid')
  $('#' + input.id + 'Error').textContent = ''
  $('#problem').textContent = ''
  if (input === target) {
    clearErrors()
    code.value = ''
    if ($('#password')) $('#password').value = ''
    syncTime()
    showExamples()
  }
  if (input === code) code.value = code.value.replace(/\D/g, '')
  if (input === username) updateNameCount()
}

// 倒计时按截止时间计算，切方式、关窗或后台停留不会重置。发送限频不拦截仍有效的旧码登录。
let busy = false
const loginLimitMessage = '登录过于频繁，请稍后再试。'
function syncTime() {
  if (!isLogin() || busy) return
  const account = sample()
  const retry = seconds(account?.loginAfter)
  submit.disabled = !!retry
  const label = retry ? `${retry} 秒后重试` : actions[mode]
  if (submit.textContent !== label) submit.textContent = label
  if (!retry && $('#problem').textContent === loginLimitMessage)
    $('#problem').textContent = ''
  if (mode !== 'code') return
  const wait = seconds(account?.sendAfter)
  send.disabled = !!wait
  const sendLabel = wait
    ? `${wait} 秒后重发`
    : account?.request || account?.sendAfter
      ? '重新获取'
      : '获取验证码'
  if (send.textContent !== sendLabel) send.textContent = sendLabel
  const request = account?.request
  if (request && !active(account)) {
    account.request = null
    code.value = ''
    $('#codeError').textContent = '验证码已过期，请重新获取。'
    showExamples()
  }
  const text = active(account) ? `已发送至 ${account.mask}，5 分钟内有效。` : ''
  if ($('#delivery').textContent !== text) $('#delivery').textContent = text
}
function setBusy(value) {
  busy = value
  $('form').setAttribute('aria-busy', String(value))
  dialog
    .querySelectorAll('button:not(#close),select')
    .forEach((control) => (control.disabled = value))
  dialog.querySelectorAll('input').forEach((input) => (input.readOnly = value))
  submit.textContent = value
    ? isLogin()
      ? '正在登录…'
      : '正在保存…'
    : actions[mode]
  syncTime()
}
function simulate(action, finish) {
  const fault = scenario.value.startsWith(action + '-') ? scenario.value : ''
  if (fault) scenario.value = ''
  setBusy(true)
  if (action === 'send') {
    send.textContent = '发送中…'
    submit.textContent = actions[mode]
  }
  pending = setTimeout(() => {
    setBusy(false)
    finish(fault)
    if (dialog.open) {
      syncTime()
      showExamples()
    }
  }, 430)
}
send.onclick = () => {
  clearErrors()
  const account = checkAccount()
  if (!account || busy || seconds(account.sendAfter)) return
  const now = Date.now()
  simulate('send', (fault) => {
    if (fault === 'send-limit' || fault === 'send-offline') {
      if (fault === 'send-limit') account.sendAfter = now + 60000
      $('#problem').textContent =
        fault === 'send-limit'
          ? '发送过于频繁，请稍后再试。'
          : '暂时无法发送验证码，请稍后重试或使用密码登录。'
      if (active(account))
        $('#problem').textContent += '仍可使用上次收到的验证码。'
      code.focus()
      return
    }
    // 只有进入正式发码后才替换旧请求。即使发送失败也需重新等待冷却。
    account.sendAfter = now + 60000
    account.request = null
    code.value = ''
    if (fault === 'send-failed') {
      $('#problem').textContent =
        '发送失败，之前的验证码已失效。请在倒计时结束后重新获取。'
      target.focus()
      return
    }
    account.request = {
      code: String(12345 + 137 * sequence++)
        .padStart(6, '0')
        .slice(-6),
      until: now + 300000,
      attempts: 0
    }
    code.focus()
  })
}

function login() {
  const account = checkAccount()
  if (!account || seconds(account.loginAfter)) return
  const password = $('#password')
  if (mode === 'code') {
    if (!active(account)) {
      $('#codeError').textContent = '请先获取验证码。'
      if (send.disabled) code.focus()
      else send.focus()
      return
    }
    if (code.value.length !== 6) return invalid(code, '请输入 6 位数字验证码。')
  } else if (!password.value) return invalid(password, '请输入登录密码。')
  simulate('login', (fault) => {
    if (fault === 'login-limit') {
      account.loginAfter = Date.now() + 30000
      $('#problem').textContent = loginLimitMessage
      firstField().focus()
      return
    }
    if (mode === 'password') {
      if (!account.password || password.value !== passwords[account.password])
        return invalid(password, '账号或密码错误，请重试或用验证码登录。')
    } else {
      if (fault === 'login-timeout') {
        $('#problem').textContent = '暂时无法核验，请用原验证码重试。'
        code.focus()
        return
      }
      if (!active(account) || account.request.code !== code.value) {
        if (account.request && ++account.request.attempts >= 5) {
          account.request = null
          code.value = ''
        }
        return invalid(
          code,
          active(account)
            ? '验证码错误或已失效，请检查后重试。'
            : '验证码已失效，请重新获取。'
        )
      }
      account.request = null
    }
    user = account
    updateNav()
    closeAuth()
    notify('登录成功')
  })
}

// 用户名目前只有数据库预留字段。编辑期间只改输入框，保存完成才更新当前示例账号。
// 首尾空白不计入长度，不截断粘贴或中文输入。超限保留原文，便于继续修改。
const nameLimit = 20
function updateNameCount() {
  const length = Array.from(username.value.trim()).length
  $('#nameCount').textContent = `${length} / ${nameLimit}`
  $('#nameCount').classList.toggle('over', length > nameLimit)
  return length
}
function saveName() {
  const length = updateNameCount()
  if (!length) return invalid(username, '请输入用户名，不能只填空格。')
  if (length > nameLimit)
    return invalid(username, `用户名最多 ${nameLimit} 个字符，请缩短后再保存。`)
  const draft = username.value.trim()
  if (user.username === draft) {
    closeAuth()
    return
  }
  simulate('save', (fault) => {
    if (fault === 'save-failed') {
      $('#problem').textContent = '用户名保存失败，请重试。'
      username.focus()
      return
    }
    user.username = draft
    updateNav()
    closeAuth()
    notify('用户名已保存')
  })
}

// 首设按服务端以 Unicode 码点计数，确认字段只做本地校验。改密没有现成接口，单独标注并只切换示例密码。
const nextIndex = () => (user.password === 1 ? 2 : 1)
function savePassword() {
  const next = $('#next')
  const current = $('#current')
  if (current && current.value !== passwords[user.password])
    return invalid(current, '当前密码不正确，请重试。')
  const size = Array.from(next.value).length
  if (size < 8 || size > 128 || !next.value.trim())
    return invalid(next, '请输入 8 至 128 个字符，不能全为空白。')
  if (current && current.value === next.value)
    return invalid(next, '新密码应与当前密码不同。')
  if (next.value !== $('#confirm').value)
    return invalid($('#confirm'), '两次输入的密码不一致，请重新确认。')
  if (next.value !== passwords[nextIndex()])
    return invalid(next, '请使用下方的演示密码。')
  simulate('save', (fault) => {
    if (fault === 'save-expired') {
      user = null
      updateNav()
      target.value = ''
      switchMode('code')
      $('#problem').textContent = '登录已过期，请重新登录后再操作。'
      target.focus()
      return
    }
    if (fault === 'save-conflict') {
      user.password = 1
      updateNav()
      closeAuth()
      notify('此账号已设置密码，原密码保持不变。', false)
      return
    }
    user.password = nextIndex()
    updateNav()
    closeAuth()
    notify(
      mode === 'change' ? '演示密码已修改' : '密码已设置，下次可用密码登录'
    )
  })
}
$('form').onsubmit = (event) => {
  event.preventDefault()
  if (busy || submit.disabled) return
  clearErrors()
  if (isLogin()) login()
  else if (mode === 'name') saveName()
  else savePassword()
}

// 辅助按钮直接填入固定样例，模拟状态只作用于对应的下一次操作。
function exampleButton(text, action) {
  const button = document.createElement('button')
  button.textContent = text
  button.onclick = action
  $('#examples').append(button)
}
function showExamples() {
  $('#examples').replaceChildren()
  $('#examples').hidden = mode === 'name'
  if (mode === 'name') return
  if (isLogin()) {
    const account = sample()
    ;['示例手机', '示例邮箱', '新邮箱'].forEach((label, index) => {
      exampleButton(label, () => {
        target.value = samples[index].value
        target.dispatchEvent(new Event('input', { bubbles: true }))
        if (mode === 'password') $('#password').focus()
        else if (send.disabled) code.focus()
        else send.focus()
      })
    })
    if (mode === 'code' && active(account))
      exampleButton('填入 ' + account.request.code, () => {
        if (!active(account)) return syncTime()
        code.value = account.request.code
        clearErrors()
        code.focus()
      })
    if (mode === 'password') {
      const demo = passwords[account?.password || 1]
      exampleButton('填入 ' + demo, () => {
        $('#password').value = demo
        clearErrors()
        $('#password').focus()
      })
    }
  } else {
    const demo = passwords[nextIndex()]
    if (mode === 'change')
      exampleButton('填入当前密码', () => {
        $('#current').value = passwords[user.password]
        clearErrors()
        $('#next').focus()
      })
    exampleButton('填入新密码 ' + demo, () => {
      $('#next').value = $('#confirm').value = demo
      clearErrors()
      $('#confirm').focus()
    })
  }
}
function configureScenes() {
  $('#reviewNote').textContent =
    mode === 'name'
      ? '离线演示 · 刷新后恢复原名'
      : '离线演示 · 请勿输入真实信息'
  $('#scenes').hidden = true
  $('#settings').setAttribute('aria-expanded', 'false')
  $('#advance').hidden = !isLogin()
  $('#expire').hidden = mode !== 'code'
  scenario.replaceChildren(new Option('正常', ''))
  if (mode === 'name') {
    scenario.add(new Option('保存失败', 'save-failed'))
    return
  }
  const options = {
    code: [
      ['发码限频', 'send-limit'],
      ['发送失败', 'send-failed'],
      ['发码服务不可用', 'send-offline'],
      ['核验超时', 'login-timeout']
    ],
    set: [['其他设备已设置密码', 'save-conflict']]
  }
  for (const [label, value] of options[mode] || [])
    scenario.add(new Option(label, value))
  scenario.add(
    isLogin()
      ? new Option('登录限频', 'login-limit')
      : new Option('登录过期', 'save-expired')
  )
}
$('#settings').onclick = () => {
  $('#scenes').hidden = !$('#scenes').hidden
  $('#settings').setAttribute('aria-expanded', String(!$('#scenes').hidden))
  if (!$('#scenes').hidden) scenario.focus()
}
$('#advance').onclick = () => {
  const account = checkAccount()
  if (!account) return
  account.sendAfter = account.loginAfter = 0
  clearErrors()
  syncTime()
  if (mode === 'code') send.focus()
  else submit.focus()
}
$('#expire').onclick = () => {
  const account = checkAccount()
  if (!account) return
  if (!account.request) return invalid(code, '请先获取验证码。')
  account.request.until = account.sendAfter = 0
  syncTime()
  send.focus()
}
