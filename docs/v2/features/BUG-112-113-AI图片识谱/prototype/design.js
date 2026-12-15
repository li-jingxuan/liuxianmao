// 评审场景只使用本地样例。登录、选图、查额、取件和换谱均不调用宿主或浏览器文件接口。
const $ = (selector) => document.querySelector(selector)
const icon = (name) => `<svg aria-hidden="true"><use href="#${name}"/></svg>`
const scenes = {
  guest: '首次进入',
  first: '已登录',
  empty: '选图',
  draft: '排序',
  running: '识谱中',
  repair: '异常页',
  quota: '额度不足',
  result: '识谱成功',
  review: '展开复核',
  expired: '链接过期'
}
const panel = $('#panel')
const content = $('#content')
const actions = $('#actions')
const modal = $('dialog')
const launcher = $('#launcher')
const defaultNote = '模拟操作，不上传图片、不扣额度'
const note = (message) => ($('#notice').textContent = message)
const button = (name, label, css = 'link', attrs = '') =>
  `<button class="${css}" data-action="${name}" ${attrs}>${label}</button>`
let state, pages, quota, processed, complete, badPage, timer, dragging
const names = [
  '当你老了-01.jpg',
  '当你老了-02.jpg',
  '当你老了-03.jpg',
  '当你老了-04.jpg',
  '当你老了-05.jpg'
]

function toggle(open) {
  panel.hidden = !open
  launcher.setAttribute('aria-expanded', String(open))
  if (open) $('#heading').focus()
  else launcher.focus()
}
launcher.onclick = () => toggle(panel.hidden)
$('#collapse').onclick = () => toggle(false)
function dialog(title, message, label, ok) {
  $('#modalTitle').textContent = title
  $('#modalText').textContent = message
  $('#confirm').textContent = label
  $('#confirm').onclick = () => {
    modal.close()
    ok()
  }
  modal.showModal()
}
$('#cancel').onclick = () => modal.close()
$('#scenes').innerHTML = Object.entries(scenes)
  .map(([key, name]) => `<button data-scene="${key}">${name}</button>`)
  .join('')
$('#scenes').onclick = (event) => {
  const key = event.target.dataset.scene
  if (key) location.hash === `#${key}` ? scene(key) : (location.hash = key)
}
function scene(key) {
  pages = ['guest', 'first', 'empty'].includes(key)
    ? []
    : names.slice(0, key === 'quota' ? 3 : 2)
  quota =
    key === 'quota'
      ? 2
      : ['review', 'result', 'expired'].includes(key)
        ? 28
        : 30
  badPage = key === 'repair' ? 1 : -1
  processed = 1
  complete = false
  toggle(true)
  render(key)
}
function loadScene() {
  const key = location.hash.slice(1)
  scene(Object.hasOwn(scenes, key) ? key : 'guest')
}
window.onhashchange = loadScene

function intro(guest) {
  content.innerHTML = `<img class="hero" src="scan.svg" alt="扫描六线谱图片，将品位转为可编辑的音符"/>
    <div class="pitch"><h2>把六线谱图片<br/>变成可编辑的曲谱</h2>
    <p>同曲连续 1–5 页，AI 按顺序合成一份 .lxm 曲谱，可直接编辑或下载。</p>
    ${button('start', icon('spark') + (guest ? '登录后体验' : '开始 AI 识谱'), 'primary')}
    <small>每天可转换 30 张，失败不扣额度</small></div>`
  actions.innerHTML = `<div class="privacy">${guest ? '登录' : '开始'}后使用浏览器环境指纹核算额度<br/>共用浏览器可能共享额度</div>`
}
function meter(refresh = true) {
  return `<div class="meter">今日剩余 <b>${quota}</b> / 30 张
    <button id="helpButton" aria-label="额度说明" aria-describedby="rule">${icon('help')}</button>
    <div hidden id="rule" role="tooltip">账号和浏览器每天各限 30 张，取较小余量。转换时暂占额度，整谱成功后按张扣减，失败不扣。北京时间次日 0 点刷新。</div>
    ${refresh ? button('refresh', '刷新额度') : ''}</div>`
}
function files(mode) {
  return `<ol class="files" aria-label="谱页顺序">${pages
    .map((file, i) => {
      const sort = mode === 'edit' && pages.length > 1
      let status = '',
        action = '',
        color = ''
      if (mode === 'edit')
        action = button(
          'remove',
          icon('close'),
          '',
          `aria-label="移除第 ${i + 1} 页"`
        )
      if (mode === 'running' || mode === 'repair') {
        const waiting =
          mode === 'running' && !complete && i < pages.length - processed
        status = waiting ? '识别中…' : '已识别，待合谱'
        color = waiting ? 'busy' : 'ok'
        if (mode === 'repair' && i === badPage) {
          status = '谱线模糊'
          color = 'warn'
          action = button('replace', '换图')
        } else if (mode === 'repair' && i === 1) status = '已替换，待重试'
      }
      if (mode === 'result') action = button('lxm', '下载整谱')
      return `<li data-index="${i}" draggable="${sort}">
      ${sort ? button('sort', icon('grip'), 'grip', `aria-label="调整第 ${i + 1} 页顺序"`) : ''}
      <img src="score.webp" alt=""/><div class="info"><b>${file}</b><small>第 ${i + 1} 页 <span class="${color}">${status}</span></small></div>${action}</li>`
    })
    .join('')}</ol>`
}
function draft() {
  const n = pages.length
  const limits =
    '<small class="caption">静态 PNG、JPEG、WebP · 每张 ≤ 10 MiB</small>'
  const insufficient = quota < n
  content.innerHTML = `<div class="body">${
    n
      ? `
    <div class="line"><h3>谱页顺序</h3><small>${n} / 5</small></div>
    ${n > 1 ? '<small class="caption">拖动排序，或聚焦排序柄后按 ↑ ↓</small>' : ''}
    ${files('edit')}${button('pick', icon('plus') + '添加图片', 'secondary add', n >= 5 ? 'disabled' : '')}${limits}`
      : `
    <h2>上传六线谱</h2><p>选择同一首歌的 1–5 张连续谱页，按顺序合成一份可编辑的 .lxm。</p>
    ${button('pick', '<img src="scan.svg" alt=""/><span>' + icon('image') + '选择图片</span>', 'empty')}${limits}`
  }</div>`
  const hint = insufficient
    ? `还可用 ${quota} 张，请移除 ${n - quota} 张后提交。`
    : n
      ? `本批 ${n} 张，成功后扣 ${n} 张`
      : '整谱转换成功后按张扣减'
  actions.innerHTML = `<p class="${insufficient ? 'warn' : ''}">${hint}</p>${meter()}${button('submit', icon('spark') + (n ? `提交 ${n} 页识谱` : '提交识谱'), 'primary', !n || insufficient ? 'disabled' : '')}`
}
function progress() {
  content.innerHTML = `<div class="band"><h2>${icon('spark')}${complete ? '正在合成整谱' : 'AI 正在识谱'}</h2><p>已识别 ${processed} / ${pages.length} 页</p>
    <div class="progress">${pages.map((_, i) => `<i class="${i < processed ? 'done' : ''}"></i>`).join('')}</div></div>
    <div class="body">${files('running')}</div>`
  actions.innerHTML = `<p>转换成功后扣 ${pages.length} 张</p>${button('stop', '取消转换', 'secondary')}`
}
// 从底栏直达的进度画面停在后页先完成的时刻。从提交进入时按实际完成页数推进，收起不打断演示。
function submit() {
  processed = 0
  complete = false
  render('running')
  timer = setInterval(() => {
    if (processed < pages.length) {
      processed++
      complete = processed === pages.length
      progress()
    } else {
      quota -= pages.length
      render('result')
    }
  }, 1050)
}
function recovery() {
  const repair = state === 'repair'
  const message = {
    repair:
      badPage >= 0
        ? ['第 2 页看不清', '请换一张清晰的图。本批未扣额度。']
        : ['已替换第 2 页', '请重新提交全部谱页。'],
    expired: [
      '下载链接已过期',
      '已保留原图和顺序。重新转换成功后会再次扣减额度。'
    ],
    unknown: [
      '未收到最终结果',
      '若已生成曲谱，本次已计入额度。重新转换成功会再次扣减。'
    ]
  }[state]
  content.innerHTML = `<div class="body"><div class="alert"><b>${message[0]}</b>${message[1]}</div>${files(repair ? 'repair' : 'read')}</div>`
  actions.innerHTML = `<div class="line">${button('adjust', '返回调整谱页')}${button('discard', '放弃本批')}</div>${meter()}${button('submit', repair ? `重新提交完整 ${pages.length} 页` : '重新转换', 'primary', badPage >= 0 || pages.length > quota ? 'disabled' : '')}`
}
function result() {
  const n = pages.length
  // 使用示例批次演示同一小节中连续、同因的复核项。计数仍按原始拍位逐项计算。
  const total = n === 1 ? 2 : 5
  const open = state === 'review' || total <= 2
  content.innerHTML = `<section class="result">
    <div class="file"><span class="doc">${icon('note')}</span><div><h2>当你老了.lxm</h2><p>${icon('check')}${n === 1 ? '识谱完成' : `${n} 页已合成整谱`}</p></div></div>
    ${button('preview', icon('open') + '添加到编辑器', 'primary', 'aria-haspopup="dialog"')}
    <div class="downloads">${button('lxm', icon('download') + '下载整谱', 'secondary')}${button('zip', '下载 ZIP', 'secondary', 'title="包含一份合并的 .lxm 曲谱"')}</div>
    <small>下载链接有效期 30 分钟</small>
    </section><div class="details">
    <details class="reviews" ${open ? 'open' : ''}><summary>${icon('review')}建议复核 <span>${total} 项</span>${icon('down')}</summary>
      <small>AI 已自动处理，请对照原图核对。</small>
      <section><b>第 1 页 · 第 8 小节 · 第 1–2 拍</b><p>琶音缺少起音，已在第 1–5 弦补入 x。请核对和弦指法。</p></section>
      ${
        n > 1
          ? `<section><b>第 2 页 · 第 18 小节 · 第 3 拍</b><p>第 3 弦品位不明，已用 x 占位。</p></section>
      <section><b>第 2 页 · 第 21 小节 · 第 1–2 拍</b><p>第 2 弦重复，已合并为 1 品。</p></section>`
          : ''
      }
    </details>
    <details class="originals"><summary>${icon('image')}原图（${n} 张）${icon('down')}</summary>${files('result')}</details></div>`
  actions.innerHTML = `<div class="line">${meter(false)}<small>本次用 ${n} 张</small></div>${button('new', icon('plus') + '新转换任务', 'secondary')}`
}
function render(key) {
  clearInterval(timer)
  state = key
  note(defaultNote)
  for (const b of document.querySelectorAll('[data-scene]'))
    b.setAttribute('aria-pressed', String(b.dataset.scene === key))
  const guest = key === 'guest'
  $('#account').innerHTML = guest
    ? ''
    : `<span><i>N</i>Nice ${icon('down')}</span>`
  panel.classList.toggle('intro', guest || key === 'first')
  if (guest || key === 'first') intro(guest)
  else if (['empty', 'draft', 'quota'].includes(key)) draft()
  else if (key === 'running') progress()
  else if (key === 'review' || key === 'result') result()
  else recovery()
  content.scrollTop = 0
  const info = $('#helpButton')
  if (info) {
    info.onmouseenter =
      info.onfocus =
      info.onclick =
        () => ($('#rule').hidden = false)
    info.onblur = info.onmouseleave = () => ($('#rule').hidden = true)
  }
}
function updateDraft() {
  badPage = -1
  render(!pages.length ? 'empty' : pages.length > quota ? 'quota' : 'draft')
}
function move(from, to) {
  if (to < 0 || to >= pages.length || from === to) return
  pages.splice(to, 0, ...pages.splice(from, 1))
  updateDraft()
  $(`[data-index="${to}"] .grip`).focus()
}
content.ondragstart = (event) => {
  const li = event.target.closest('li[draggable="true"]')
  if (!li) return event.preventDefault()
  dragging = Number(li.dataset.index)
  event.dataTransfer.setData('text/plain', String(dragging))
}
content.ondragover = (event) => {
  if (dragging === undefined) return
  event.preventDefault()
  $('.over')?.classList.remove('over')
  event.target.closest('li')?.classList.add('over')
}
content.ondrop = (event) => {
  event.preventDefault()
  const li = event.target.closest('li')
  if (li && dragging !== undefined) move(dragging, Number(li.dataset.index))
  content.ondragend()
}
content.ondragend = () => {
  dragging = undefined
  $('.over')?.classList.remove('over')
}
document.onkeydown = (event) => {
  if (modal.open) return
  if (event.key === 'Escape' && !panel.hidden) {
    if ($('#rule:not([hidden])')) $('#rule').hidden = true
    else toggle(false)
  }
  if (
    event.target.matches('.grip') &&
    ['ArrowUp', 'ArrowDown'].includes(event.key)
  ) {
    event.preventDefault()
    const i = Number(event.target.closest('li').dataset.index)
    move(i, i + (event.key === 'ArrowUp' ? -1 : 1))
  }
}
panel.onclick = (event) => {
  const control = event.target.closest('[data-action]')
  if (!control) return
  const index = Number(control.closest('li')?.dataset.index)
  const action = control.dataset.action
  switch (action) {
    case 'start':
      if (state === 'guest')
        dialog(
          '登录六线猫',
          '此处沿用官网登录。评审使用示例账号，不需要输入个人信息。',
          '模拟登录',
          () => render('empty')
        )
      else render('empty')
      break
    case 'pick':
      pages.push(
        ...names
          .filter((n) => !pages.includes(n))
          .slice(0, pages.length ? 1 : 2)
      )
      updateDraft()
      break
    case 'remove':
      pages.splice(index, 1)
      updateDraft()
      break
    case 'submit':
      submit()
      break
    case 'stop':
      render('unknown')
      break
    case 'adjust':
      updateDraft()
      break
    case 'refresh':
      note(`已刷新，今日还可用 ${quota} 张`)
      break
    case 'replace':
      pages[index] = '当你老了-02-清晰.jpg'
      badPage = -1
      render('repair')
      break
    case 'discard':
      dialog(
        '放弃本批识谱？',
        '清空本批图片，保留编辑器中的曲谱。',
        '放弃本批',
        () => {
          pages = []
          updateDraft()
        }
      )
      break
    case 'new':
      pages = []
      updateDraft()
      break
    case 'lxm':
      note('模拟下载 · 当你老了.lxm（整谱）')
      break
    case 'zip':
      note('模拟下载 · ZIP 内含一份「当你老了.lxm」')
      break
    case 'preview':
      dialog(
        '打开曲谱预览',
        '当你老了.lxm 将替换当前曲谱《理想》。此处衔接原有预览与保存确认，评审不会更改曲谱。',
        '模拟打开',
        () => note('模拟打开完成 · 新谱待导出')
      )
      break
  }
}
loadScene()
