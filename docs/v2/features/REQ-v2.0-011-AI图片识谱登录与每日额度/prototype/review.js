// 离线评审仅演示界面状态。固定样件代替文件读取，所有操作均留在本页内存。
const $ = (id) => document.getElementById(id)
const scenes = {
  guest: '未登录',
  first: '已登录首次使用',
  empty: '待选图',
  draft: '已选图片',
  running: '转换中',
  bad: '坏页失败',
  failed: '服务失败',
  pending: '结果待确认',
  success: '转换成功',
  last: '最后一张',
  reserved: '余量不足',
  full: '次数用完',
  expired: '登录失效',
  blocked: '环境异常'
}
const sample =
  '../../REQ-v2.0-002-支持传入图片六线谱，翻译成 .lxm 曲谱/prototype/tab.png'
const note = '使用示例谱页，不联网、不采集指纹'
let state, pages, left, serial, timer, dragging

for (const [key, label] of Object.entries(scenes)) {
  const button = document.createElement('button')
  button.textContent = label
  button.dataset.scene = key
  button.onclick = () => load(key)
  $('scenes').append(button)
}

function openPanel(open) {
  $('panel').hidden = !open
  $('launcher').setAttribute('aria-expanded', String(open))
  document.querySelector('.workspace').classList.toggle('closed', !open)
  if (!open) $('launcher').focus()
}
$('launcher').onclick = () => openPanel($('panel').hidden)
$('close').onclick = () => openPanel(false)
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || $('login').open) return
  if (!$('rule').hidden) $('rule').hidden = true
  else openPanel(false)
})

function load(key) {
  // 独立场景使用同一组示例余额。切换场景时清除未完成的模拟回调。
  openPanel(true)
  left =
    key === 'full'
      ? 0
      : key === 'success'
        ? 6
        : ['last', 'reserved'].includes(key)
          ? 1
          : 8
  pages = ['empty', 'first', 'guest', 'blocked'].includes(key)
    ? []
    : ['山谷-01.png', '山谷-02.png']
  if (key === 'last') pages.pop()
  serial = pages.length
  $('rule').hidden = true
  render(key)
}

function mode(code) {
  $('byCode').setAttribute('aria-pressed', String(code))
  $('byPassword').setAttribute('aria-pressed', String(!code))
  $('method').textContent = code ? '验证码' : '密码'
  $('example').textContent = code ? '012345' : '••••••••'
  $('getCode').hidden = !code
  $('getCode').textContent = '获取验证码'
  $('tip').textContent = code
    ? '未注册的手机号或邮箱验证通过后将自动注册。'
    : '请使用已设置密码的账号登录。'
  $('signIn').textContent = code ? '登录 / 注册' : '登录'
}
$('byCode').onclick = () => mode(true)
$('byPassword').onclick = () => mode(false)
$('getCode').onclick = () => {
  $('getCode').textContent = '已填入示例码'
}
$('dismiss').onclick = () => $('login').close()
$('entry').onclick = () => {
  if (state === 'blocked' || state === 'first') return resume()
  mode(true)
  $('login').showModal()
}
function resume() {
  render(pages.length ? 'draft' : 'empty')
  $(pages.length ? 'send' : 'pick').focus()
}
$('signIn').onclick = () => {
  $('login').close()
  resume()
}
const showRule = () => {
  $('rule').hidden = false
}
const hideRule = () => {
  $('rule').hidden = true
}
$('info').onfocus = $('info').onclick = $('info').onmouseenter = showRule
$('info').onblur = $('info').parentElement.onmouseleave = hideRule
$('refresh').onclick = () => {
  // 模拟另一批失败，释放先前占用的张数。刷新不恢复断线结果。
  if (state === 'reserved') left = 3
  if (state === 'full') return render('full')
  render(
    'draft',
    state === 'pending' ? '已刷新额度。重新转换成功会再次扣减。' : ''
  )
}

function reorder(from, to) {
  if (from == null || to < 0 || to >= pages.length) return
  pages.splice(to, 0, pages.splice(from, 1)[0])
  render('draft')
  document.querySelectorAll('.grip')[to].focus()
}

function row(name, index, editable) {
  const number = index + 1
  const bad = state === 'bad' && index === 1
  const result = state === 'success'
  const stage = result
    ? '转换成功'
    : state === 'running'
      ? '识别中'
      : bad
        ? '转换失败'
        : state === 'bad'
          ? '已识别，待合谱'
          : state === 'pending'
            ? '待确认'
            : '待提交'
  const item = document.createElement('li')
  item.dataset.state = stage
  const sortable = editable && pages.length > 1
  item.draggable = sortable
  item.innerHTML = `${sortable ? `<button class="grip" aria-label="调整第 ${number} 页顺序">⠿</button>` : ''}
    <img src="${sample}" alt=""><div><span class="filename">${name}</span><div class="meta"><b>第 ${number} 页</b><span class="state">${stage}</span></div></div>`
  if (sortable) {
    item.querySelector('.grip').onkeydown = (event) => {
      if (!['ArrowUp', 'ArrowDown'].includes(event.key)) return
      event.preventDefault()
      reorder(index, index + (event.key === 'ArrowUp' ? -1 : 1))
    }
    item.ondragstart = (event) => {
      dragging = index
      event.dataTransfer.setData('text/plain', name)
    }
    item.ondragover = (event) => event.preventDefault()
    item.ondrop = (event) => {
      event.preventDefault()
      reorder(dragging, index)
      dragging = null
    }
    item.ondragend = () => {
      dragging = null
    }
  }
  if (editable || result || bad) {
    const action = document.createElement('button')
    action.textContent = result ? '下载' : bad ? '替换图片' : '移除'
    action.setAttribute('aria-label', `${action.textContent}，第 ${number} 页`)
    if (result) action.className = 'textAction'
    action.onclick = () => {
      if (result) return demoAction('下载整谱')
      if (bad) pages[index] = '山谷-02-清晰版.png'
      else pages.splice(index, 1)
      resume()
    }
    item.append(action)
  }
  $('files').append(item)
}

function demoAction(action) {
  $('demoNote').textContent = `模拟${action} · 剩余次数不变`
}

function render(key, feedback = '') {
  clearTimeout(timer)
  state = key
  $('demoNote').textContent = note
  for (const button of $('scenes').children)
    button.setAttribute('aria-pressed', String(button.dataset.scene === state))
  const blocked = key === 'blocked'
  const expired = key === 'expired'
  const first = key === 'first'
  const gate = key === 'guest' || first || blocked || expired
  $('gate').hidden = !gate
  $('batch').hidden = gate
  document.querySelector('.compose').hidden = gate
  $('files').replaceChildren()
  $('feed').replaceChildren()
  if (gate) {
    $('gateTitle').textContent = blocked
      ? '暂时无法确认可用次数'
      : expired
        ? '登录已失效'
        : '把六线谱图片变成可编辑的曲谱'
    $('gateCopy').textContent = blocked
      ? '未能验证当前浏览器环境。请重试，或换用支持的浏览器。'
      : expired
        ? '已保留本批图片和顺序。请使用原账号重新登录后继续。'
        : '一次可上传 1–5 张连续谱页，合成一份 .lxm 曲谱，下载或直接打开编辑。'
    $('entry').textContent = blocked
      ? '重新检查'
      : expired
        ? '重新登录'
        : '登录后体验'
    if (first) $('entry').textContent = '开始 AI 识谱'
    $('entry').setAttribute(
      'aria-haspopup',
      blocked || first ? 'false' : 'dialog'
    )
    $('privacy').hidden = blocked || expired
    $('privacy').textContent = first
      ? '开始后使用浏览器环境指纹核算额度'
      : '登录后使用浏览器环境指纹核算额度'
    $('guestHint').textContent = blocked
      ? '未提交图片，未扣次数'
      : expired
        ? '切换账号将清空本批图片'
        : '每天可成功转换 30 张，失败不扣额度'
    return
  }
  const editable = ['empty', 'draft', 'last', 'reserved'].includes(key)
  const running = key === 'running'
  const success = key === 'success'
  const pending = key === 'pending'
  const full = key === 'full'
  $('count').textContent = `${pages.length} / 5`
  $('sortHint').hidden = !editable || pages.length < 2
  pages.forEach((name, index) => row(name, index, editable))
  $('pick').hidden = !editable
  $('pick').disabled = pages.length >= 5
  if (success) {
    $('feed').innerHTML =
      `<div data-state="ready"><p><strong>已合成 ${pages.length} 页曲谱</strong></p><p>每行下载同一份整谱。ZIP 内含一份 .lxm，链接有效期 30 分钟。</p><div class="resultActions"><button class="textAction">下载全部</button><button class="textAction">添加到编辑器</button></div></div>`
    for (const button of $('feed').querySelectorAll('button'))
      button.onclick = () => demoAction(button.textContent)
  }
  if (key === 'bad')
    $('feed').innerHTML =
      '<p class="problem">第 2 页谱线模糊，无法辨认品位。请替换为清晰的图片。</p>'
  const messages = {
    bad: '本批未扣次数。替换后请重新提交整批。',
    failed: '识谱超时，本批未扣次数。可用原图重试。',
    full: '今日可用次数已用完，次日 0 点刷新',
    pending: '未收到最终结果。若已生成曲谱，重新转换成功会再次扣减。',
    running: `正在识谱，成功后扣 ${pages.length} 张。`,
    success: left
      ? `转换成功，本次使用 ${pages.length} 张。`
      : '今日可用次数已用完，次日 0 点刷新。仍可下载或打开本次结果。'
  }
  $('notice').className = success
    ? 'good'
    : running || feedback
      ? 'neutral'
      : ''
  const insufficient = editable && pages.length > left
  $('notice').textContent =
    feedback ||
    messages[key] ||
    (insufficient
      ? `本批需要 ${pages.length} 张，当前还可转换 ${left} 张。`
      : '')
  $('refresh').hidden = !(insufficient || pending || full)
  // 在途批次尚未结算，隐藏旧余额，避免把暂占误读为已经扣次。
  $('quota').innerHTML =
    running || pending
      ? '可用张数待更新'
      : `今日剩余 <strong>${left}</strong> / 30 张`
  const actions = {
    running: '取消转换',
    success: '＋ 新转换任务',
    failed: '重试转换',
    pending: '重新转换',
    full: '今日次数已用完',
    bad: '重新提交完整 2 页',
    empty: '提交识谱'
  }
  $('send').textContent = actions[key] || `提交 ${pages.length} 页识谱`
  $('send').disabled =
    insufficient ||
    full ||
    key === 'empty' ||
    key === 'bad' ||
    (success && !left)
  $('send').className = running || success ? 'secondary' : ''
}

$('pick').onclick = () => {
  if (
    !['empty', 'draft', 'last', 'reserved'].includes(state) ||
    pages.length >= 5
  )
    return
  pages.push(`山谷-${String(++serial).padStart(2, '0')}.png`)
  render('draft')
  if (pages.length === 5) $('send').focus()
}
function complete() {
  left -= pages.length
  render('success')
}
$('send').onclick = () => {
  if (state === 'success') {
    pages = []
    serial = 0
    return resume()
  }
  if (state === 'running') return render('pending')
  if (
    !['draft', 'failed', 'last', 'pending'].includes(state) ||
    left < pages.length
  )
    return
  render('running')
  timer = setTimeout(complete, 1800)
}
load(
  Object.hasOwn(scenes, location.hash.slice(1))
    ? location.hash.slice(1)
    : 'guest'
)
