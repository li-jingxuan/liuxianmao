'use strict'
const $ = (id) => document.getElementById(id)
// 谱页对象随拖动一起移动，离线场景中的异常也跟随图片，不能绑死在原页号上。
const pages = []
const maxPages = 5
const maxImageBytes = 10 * 1024 * 1024
let phase = 'draft'
let replacementIndex = -1
// 每次取消或清空都使旧的异步步骤失效，防止上一批覆盖刚开始的批次。
let batchVersion = 0
let expiryTimer
let adjusting = false
let simulatedFailure = false
const invalidPreview =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="46"><rect width="100" height="46" fill="white"/><text x="7" y="30" font-size="18">1 2 3 | 5</text></svg>'
  )
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
function make(tag, text) {
  const node = document.createElement(tag)
  if (text !== undefined) node.textContent = text
  return node
}
function showPanel(open, view = 'agent') {
  $('agent').hidden = !open || view !== 'agent'
  $('history').hidden = !open || view !== 'history'
  $('workspace').classList.toggle('closed', !open)
  $('launcher').setAttribute('aria-expanded', String(!$('agent').hidden))
  $('historyAnchor').setAttribute('aria-expanded', String(!$('history').hidden))
  const target =
    view === 'history'
      ? ['historyTitle', 'historyAnchor']
      : ['title', 'launcher']
  $(target[open ? 0 : 1]).focus()
}
$('launcher').onclick = () => showPanel($('agent').hidden)
$('historyAnchor').setAttribute('aria-controls', 'history')
$('historyAnchor').setAttribute('aria-expanded', 'false')
$('historyAnchor').onclick = () => showPanel($('history').hidden, 'history')
$('historyClose').onclick = () => showPanel(false, 'history')
$('close').onclick = () => showPanel(false)
document.addEventListener('keydown', (e) => {
  if (
    e.key === 'Escape' &&
    !document.querySelector('dialog[open]') &&
    !$('workspace').classList.contains('closed') &&
    !$('review').contains(e.target)
  )
    showPanel(false, $('history').hidden ? 'agent' : 'history')
})
function release(page) {
  if (page.local && page.src) URL.revokeObjectURL(page.src)
  page.src = ''
}
function clearBatch() {
  clearTimeout(expiryTimer)
  batchVersion++
  adjusting = false
  simulatedFailure = false
  replacementIndex = dragIndex = -1
  $('input').value = $('replacement').value = ''
  pages.forEach(release)
  pages.length = 0
  phase = 'draft'
  $('feed').replaceChildren()
  $('notice').textContent = ''
  showSkipped([])
  $('agent').querySelector('.scrollArea').scrollTop = 0
}
function showReply(state, title, body) {
  const result = make('div')
  result.dataset.state = state
  for (const line of [`**${title}**`, body].filter(Boolean)) {
    const paragraph = make('p')
    for (const token of line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)) {
      if (token.startsWith('**'))
        paragraph.append(make('strong', token.slice(2, -2)))
      else if (token.startsWith('`'))
        paragraph.append(make('code', token.slice(1, -1)))
      else paragraph.append(token)
    }
    result.append(paragraph)
  }
  $('feed').replaceChildren(result)
  return result
}
function revealReply() {
  $('feed').scrollIntoView({ block: 'nearest' })
}
function badIndices() {
  return pages.flatMap((page, i) => (page.invalid ? [i] : []))
}
let dragIndex = -1
function movePage(from, to) {
  if (
    phase !== 'draft' ||
    from < 0 ||
    to < 0 ||
    to >= pages.length ||
    from === to
  )
    return
  const [page] = pages.splice(from, 1)
  pages.splice(to, 0, page)
  render()
  $('notice').textContent = `第 ${from + 1} 页已移至第 ${to + 1} 页。`
  $('files').children[to].querySelector('.grip').focus()
}
function addSorting(row, index) {
  row.draggable = true
  row.ondragstart = (e) => {
    dragIndex = index
    e.dataTransfer.setData('text/plain', String(index))
    e.dataTransfer.effectAllowed = 'move'
  }
  row.ondragover = (e) => {
    if (dragIndex >= 0) {
      e.preventDefault()
      row.classList.add('over')
    }
  }
  row.ondragleave = () => row.classList.remove('over')
  row.ondragend = () => {
    dragIndex = -1
    $('files')
      .querySelectorAll('.over')
      .forEach((el) => el.classList.remove('over'))
  }
  row.ondrop = (e) => {
    e.preventDefault()
    row.classList.remove('over')
    movePage(dragIndex, index)
    dragIndex = -1
  }
  const grip = make('button', '⠿')
  grip.className = 'grip'
  grip.setAttribute('aria-label', `调整第 ${index + 1} 页顺序`)
  grip.setAttribute('aria-describedby', 'sortHint')
  const moves = make('div')
  moves.className = 'moves'
  moves.hidden = true
  grip.setAttribute('aria-expanded', 'false')
  grip.onclick = () => {
    moves.hidden = !moves.hidden
    grip.setAttribute('aria-expanded', String(!moves.hidden))
  }
  grip.onkeydown = (e) => {
    if (['ArrowUp', 'ArrowDown'].includes(e.key)) {
      e.preventDefault()
      movePage(index, index + (e.key === 'ArrowUp' ? -1 : 1))
    }
  }
  for (const [name, step] of [
    ['上移', -1],
    ['下移', 1]
  ]) {
    const b = make('button', name)
    b.disabled = !pages[index + step]
    b.onclick = () => movePage(index, index + step)
    moves.append(b)
  }
  row.prepend(grip)
  row.append(moves)
}
function downloadLink(text) {
  const link = make('a', text)
  link.href = sampleUrl
  link.download = '合并曲谱-模拟样件.lxm'
  return link
}
function failureAction(row, page, index) {
  const button = make('button', '!')
  button.className = 'issue'
  const reason = make('p', page.reason)
  reason.className = 'reason'
  reason.id = `reason-${index}`
  reason.hidden = true
  button.setAttribute('aria-label', `查看第 ${index + 1} 页失败原因`)
  button.setAttribute('aria-describedby', reason.id)
  button.setAttribute('aria-controls', reason.id)
  let pinned = false
  const show = (visible) => {
    reason.hidden = !visible
    button.setAttribute('aria-expanded', String(visible))
  }
  show(false)
  button.onmouseenter = button.onfocus = () => show(true)
  // 焦点移到下一页时保留原因，避免鼠标按下到松开之间相邻按钮移位。再次点击或 Esc 收起。
  button.onclick = () => {
    pinned = !pinned
    show(pinned)
  }
  button.onkeydown = (e) => {
    if (e.key === 'Escape' && !reason.hidden) {
      e.stopPropagation()
      pinned = false
      show(false)
    }
  }
  row.append(button, reason)
}
function render() {
  const issues = badIndices()
  const busy = phase === 'converting'
  const editable = phase === 'draft'
  $('files').replaceChildren()
  pages.forEach((page, index) => {
    const row = make('li')
    row.dataset.page = index + 1
    row.dataset.invalid = String(page.invalid)
    const thumbnail = make(page.src ? 'img' : 'span')
    if (page.src) {
      thumbnail.src = page.src
      thumbnail.alt = ''
      thumbnail.draggable = false
    }
    const info = make('div')
    const meta = make('div')
    meta.className = 'meta'
    meta.append(make('b', `第 ${index + 1} 页`))
    if (page.status) {
      const state = make('small', page.status)
      state.className = 'state'
      meta.append(state)
    }
    row.dataset.state = page.status || ''
    const filename = make('span', page.name)
    filename.className = 'filename'
    filename.title = page.name
    info.append(meta, filename)
    row.append(thumbnail, info)
    if (page.reason && !busy) failureAction(row, page, index)
    if (phase === 'done') {
      const link = downloadLink('下载')
      link.className = 'textAction'
      link.title =
        link.ariaLabel = `下载，第 ${index + 1} 页入口，保存 ${pages.length} 页合并曲谱`
      row.append(link)
    }
    // 异常行的操作单独占一行，展开原因不会挤窄文件名，单页和多页布局一致。
    const repairable = (editable || phase === 'repair') && page.invalid
    const actions = repairable ? make('div') : row
    if (repairable) {
      actions.className = 'repairActions'
      row.append(actions)
    }
    if (editable) {
      const remove = make('button', '移除')
      remove.setAttribute('aria-label', `移除，第 ${index + 1} 页`)
      remove.onclick = () => {
        release(pages.splice(index, 1)[0])
        $('notice').textContent = pages.length ? '请检查剩余谱页是否连续。' : ''
        if (!pages.length) {
          adjusting = false
          simulatedFailure = false
        }
        render()
        ;($('files').querySelector('button') || $('pick')).focus()
      }
      actions.append(remove)
    }
    if (repairable) {
      const action = make('button', '替换图片')
      action.setAttribute('aria-label', `替换图片，第 ${index + 1} 页`)
      action.className = 'replace'
      action.onclick = () => {
        replacementIndex = index
        $('replacement').click()
      }
      actions.append(action)
    }
    if (editable && pages.length > 1) addSorting(row, index)
    $('files').append(row)
  })
  $('count').textContent = `${pages.length} / ${maxPages}`
  $('pick').hidden = !editable
  $('pick').disabled = pages.length === maxPages
  $('sortHint').hidden = !editable || pages.length < 2
  $('recovery').hidden =
    !(adjusting || ['repair', 'failed', 'expired'].includes(phase)) ||
    busy ||
    phase === 'done'
  $('adjust').hidden = editable
  $('send').disabled =
    !pages.length || ((editable || phase === 'repair') && issues.length > 0)
  $('send').classList.toggle('secondary', busy || phase === 'done')
  const labels = {
    converting: '取消转换',
    repair: `重新提交完整 ${pages.length} 页`,
    done: '＋ 新转换任务',
    failed: '重试转换',
    expired: '重新提交图片'
  }
  $('send').textContent =
    labels[phase] || (pages.length ? `提交 ${pages.length} 页识谱` : '提交识谱')
  $('load').disabled = busy
  $('scenario').disabled = busy
  $('reviewPage').replaceChildren(
    ...issues.map((i) => new Option(`第 ${i + 1} 页`, i))
  )
  $('demoReplace').disabled =
    !issues.length || !(editable || phase === 'repair')
}
function demoPage(index, invalid = false) {
  return {
    name: `${invalid ? '简谱' : '六线谱'}片段-${index + 1}.png`,
    src: invalid ? invalidPreview : 'tab.png',
    invalid: false
  }
}
// 未加入的文件留在固定操作区。文件名再长也不会把摘要和提交按钮推出视口。
function showSkipped(skipped) {
  const details = $('skipped')
  details.hidden = !skipped.length
  details.open = false
  details.querySelector('summary').textContent =
    `有 ${skipped.length} 张未加入，查看原因`
  details
    .querySelector('ul')
    .replaceChildren(...skipped.map((item) => make('li', item)))
}
function appendPages(incoming, skipped = []) {
  const remaining = maxPages - pages.length
  pages.push(...incoming.slice(0, remaining))
  for (const page of incoming.slice(remaining)) {
    skipped.push(`${page.name} · 最多 ${maxPages} 张`)
    release(page)
  }
  showSkipped(skipped)
  $('notice').textContent = ''
  render()
}
// 仅演示浏览器能直接判断的格式和体积。正式接口核对文件签名、图片元数据、动画标记和像素上限。
function fileProblem(file) {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type))
    return '请选择 PNG、JPEG 或 WebP 图片。'
  if (!file.size || file.size > maxImageBytes)
    return '图片不能为空或超过 10 MiB。'
  return ''
}
$('pick').onclick = () => $('input').click()
function localPage(file) {
  return {
    name: file.name,
    src: URL.createObjectURL(file),
    local: true,
    invalid: false
  }
}
$('input').onchange = (e) => {
  const files = [...e.target.files]
  e.target.value = ''
  if (phase !== 'draft' || !files.length) return
  const incoming = []
  const skipped = []
  for (const file of files) {
    const problem = fileProblem(file)
    if (problem) skipped.push(`${file.name} · ${problem}`)
    else incoming.push(localPage(file))
  }
  appendPages(incoming, skipped)
}
// 场景仅驱动离线识别结果。实际文件名、图片内容不会用于猜测有效性。
function initialIssue(scenario, index) {
  if (
    (scenario === 'other' && index === 0) ||
    (scenario === 'mixed' && index === 1)
  )
    return '这张图片是简谱，请换成同一曲目的六线谱。'
  if (scenario === 'mixed' && index === 3)
    return '图片裁去了部分谱线，无法辨认完整六线谱。请换成完整谱页。'
  return ''
}
$('load').onclick = () => {
  clearBatch()
  const scenario = $('scenario').value
  const count = { multi: 3, mixed: 5, limit: 6 }[scenario] || 1
  appendPages(
    Array.from({ length: count }, (_, i) => {
      const cropped = scenario === 'mixed' && i === 3
      const reason = initialIssue(scenario, i)
      const page = demoPage(i, Boolean(reason) && !cropped)
      if (cropped) {
        page.name = '谱线裁切-4.png'
        page.src =
          'data:image/svg+xml,' +
          encodeURIComponent(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 40"><rect width="60" height="40" fill="white"/><path d="M0 20h60m-60 6h60m-60 6h60m-60 6h60" stroke="#59616c" fill="none"/><text x="23" y="29" font-size="9">3</text></svg>'
          )
      }
      page.presetIssue = reason
      return page
    })
  )
  showPanel(true)
}
function showIssues() {
  const indices = badIndices().map((i) => `第 ${i + 1} 页`)
  if (indices.length)
    showReply(
      'blocked',
      `${indices.join('、')}需要处理`,
      '请替换异常页，或返回调整谱页。重提时会重新识别整批图片。'
    )
  else
    showReply(
      'resubmit',
      '替换完成，等待重提',
      `请重新提交完整 ${pages.length} 页，核对新图并合成整谱。`
    )
}
// 换图只更新原来的行。场景选项决定下一次整批识别的结果，此时没有单页识别请求。
function replacePage(index, replacement) {
  if (!['repair', 'draft'].includes(phase) || !pages[index]?.invalid) {
    release(replacement)
    return
  }
  release(pages[index])
  pages[index] = replacement
  replacement.presetIssue =
    $('replacementResult').value === 'invalid'
      ? '替换图仍未识别到六线谱，请重新选择谱页。'
      : ''
  replacement.status = '已替换，待重试'
  $('notice').textContent = ''
  if (phase === 'repair') showIssues()
  render()
  const next = $('files').querySelector('.replace')
  ;(next || $('send')).focus()
}
$('demoReplace').onclick = () => {
  const index = Number($('reviewPage').value)
  const page = demoPage(index, $('replacementResult').value === 'invalid')
  page.name = '替换-' + page.name
  replacePage(index, page)
}
$('replacement').onchange = (e) => {
  const file = e.target.files[0]
  e.target.value = ''
  if (!file) return
  const problem = fileProblem(file)
  if (problem) {
    $('notice').textContent = problem
    return
  }
  $('notice').textContent = ''
  replacePage(replacementIndex, localPage(file))
}
function startAgain() {
  clearBatch()
  $('scenario').value = 'ok'
  render()
  $('pick').focus()
}
// 返回调整时保留已知问题。用户可以移除缺页、重新排序，或者直接在原位置换图。
function adjustPages() {
  batchVersion++
  phase = 'draft'
  adjusting = true
  for (const page of pages) {
    if (!page.invalid && page.status !== '已替换，待重试') page.status = ''
  }
  $('feed').replaceChildren()
  $('notice').textContent = '已保留原图和顺序，请确认谱页连续。'
  render()
  ;($('files').querySelector('.grip, .issue, button') || $('pick')).focus()
}
$('adjust').onclick = adjustPages
$('discard').onclick = () => {
  $('discardHint').textContent =
    `将清空本批 ${pages.length} 张图片。编辑器中的曲谱会保留。`
  $('discardDialog').showModal()
}
$('confirmDiscard').onclick = () => {
  $('discardDialog').close()
  startAgain()
}

// 每次按当前顺序模拟一条完整事件流。超时和过期只演示一次，重提原图可走通成功流程。
async function convert() {
  const version = ++batchVersion
  const mode = $('scenario').value
  const oneOff = !simulatedFailure
  phase = 'converting'
  showSkipped([])
  $('notice').textContent = ''
  for (const [index, page] of pages.entries()) {
    page.presetIssue ??= adjusting ? '' : initialIssue(mode, index)
    page.status = '等待中'
    page.reason = ''
    page.invalid = false
  }
  showReply(
    'converting',
    '正在逐页识谱',
    `按当前顺序处理 ${pages.length} 页，全部通过后合成整谱。`
  )
  for (const page of pages) {
    page.status = '识别中'
    render()
    await pause(950)
    if (version !== batchVersion) return
    if (oneOff && mode === 'error') {
      simulatedFailure = true
      phase = 'failed'
      for (const item of pages) item.status = '未完成'
      showReply(
        'failed',
        '整批识谱超时',
        '已保留原图及顺序。请重试整批转换，或返回调整谱页。'
      )
      render()
      revealReply()
      return
    }
    page.reason = page.presetIssue
    page.invalid = Boolean(page.reason)
    page.status = page.invalid ? '转换失败' : '已识别，待合谱'
  }
  if (badIndices().length) {
    phase = 'repair'
    showIssues()
  } else {
    showReply('converting', '正在合成整谱', '正在检查曲谱并保存 .lxm 文件。')
    render()
    await pause(500)
    if (version !== batchVersion) return
    if (oneOff && mode === 'expired') {
      simulatedFailure = true
      expireResult()
    } else {
      phase = 'done'
      for (const page of pages) page.status = '转换成功'
      showResult()
      // 除了评审区的即时模拟，普通成功场景也遵守成品的 30 分钟期限。
      expiryTimer = setTimeout(() => {
        if (version !== batchVersion || phase !== 'done') return
        expireResult()
        render()
      }, 30 * 60_000)
    }
  }
  const restoreFocus =
    document.activeElement === $('send') ||
    document.activeElement === document.body
  render()
  revealReply()
  if (restoreFocus && !$('agent').hidden) resultFocus()
}
function expireResult() {
  phase = 'expired'
  for (const page of pages) page.status = '已过期'
  showReply(
    'expired',
    '下载链接已过期',
    '已保留原图和顺序。重新提交本批即可生成新曲谱。'
  )
}
function showResult() {
  const result = showReply(
    'ready',
    `${pages.length} 页已合成一份曲谱`,
    '每行下载同一份整谱。ZIP 内含一份 `.lxm`，链接有效期 30 分钟。'
  )
  const actions = make('div')
  actions.className = 'resultActions'
  const archive = make('a', '下载全部')
  archive.className = 'textAction'
  archive.download = '合并曲谱-模拟样件.zip'
  archive.href = archive.download
  archive.title = 'ZIP 压缩包内含本批合并后的整谱 .lxm 一份'
  archive.setAttribute('aria-description', archive.title)
  const open = make('button', '添加到编辑器')
  open.className = 'textAction'
  open.setAttribute('aria-haspopup', 'dialog')
  open.onclick = previewScore
  actions.append(archive, open)
  result.append(actions)
}
function resultFocus() {
  const target =
    $('feed').querySelector('a,button') || $('files').querySelector('.issue')
  target?.focus()
}

// 曲谱会话独立于左栏批次。即使清空选图或下载另一批，也不能解除当前谱的离开保护。
const initialCanvas = $('canvas').firstElementChild
let needsExport = false
function warnBeforeUnload(event) {
  event.preventDefault()
  event.returnValue = true
}
function setExportPending(pending) {
  needsExport = pending
  $('saveState').textContent = pending ? '待导出' : '已导出'
  $('saveState').classList.toggle('pending', pending)
  // 浏览器关闭或刷新时只能使用系统提示。用户确认文件已下载后移除监听。
  if (pending) window.addEventListener('beforeunload', warnBeforeUnload)
  else window.removeEventListener('beforeunload', warnBeforeUnload)
}

// 点击下载只能证明浏览器收到了下载请求。用户确认已下载，才继续刚才的换谱或离开操作。
function guardExport(action, proceed) {
  const exporting = action === 'export'
  if (!needsExport && !exporting) return proceed()
  const guard = $('exportGuard')
  const title = $('sessionTitle').textContent
  $('guardHeading').textContent =
    action === 'replace' ? '换谱前导出当前曲谱？' : '离开前导出曲谱？'
  $('guardHint').textContent =
    `《${title}》尚未导出。${action === 'replace' ? '换谱' : '离开'}后可能无法找回。`
  $('skipExport').hidden = exporting
  $('downloadScore').textContent = '导出 .lxm'
  $('confirmSaved').hidden = true
  const download = () => {
    const link = downloadLink('导出 .lxm')
    link.download = `${title}.lxm`
    link.click()
    $('guardHeading').textContent = '确认曲谱已下载'
    $('guardHint').textContent =
      `已发起「${link.download}」下载。请在本地确认文件已保存。`
    $('skipExport').hidden = true
    $('downloadScore').textContent = '重新下载'
    $('confirmSaved').textContent = exporting ? '已下载' : '已下载，继续'
    $('confirmSaved').hidden = false
  }
  $('downloadScore').onclick = download
  $('confirmSaved').onclick = () => {
    guard.close()
    setExportPending(false)
    proceed()
  }
  $('skipExport').onclick = () => {
    guard.close()
    proceed()
  }
  if (exporting) download()
  guard.showModal()
}
$('exportScore').onclick = () =>
  guardExport('export', () => $('exportScore').focus())
$('leaveEditor').onclick = () =>
  guardExport('leave', () => {
    // 离线原型用初始样谱代表重新进入编辑器，不跳转到外部网站。
    setExportPending(false)
    $('sessionTitle').textContent = ''
    $('sessionTitle').hidden = $('sessionActions').hidden = true
    $('canvas').replaceChildren(initialCanvas)
    $('canvas').setAttribute('aria-label', '风吹过山谷六线谱')
    showPanel(true)
    startAgain()
    $('notice').textContent = '已模拟离开编辑器，恢复初始示例。'
  })
// 使用行下载的同一份 UTF-8 文件驱动预览和会话画面。预览仅填充对话框，
// 取消或 Esc 由原生 dialog 回焦，不会触碰当前谱面、识谱批次或文件。
function previewScore() {
  if (phase !== 'done') return
  const bytes = Uint8Array.from(atob(sampleUrl.split(',')[1]), (c) =>
    c.charCodeAt(0)
  )
  const { score, schemaVersion } = JSON.parse(new TextDecoder().decode(bytes))
  const track = score.tracks[0]
  const meter = track.measures[0].timeSignature
  const meta = `${track.name} · ${track.measures.length} 小节 · ${score.keySignature} 调 · ${meter.numerator}/${meter.denominator} · ${score.tempoBpm} BPM`
  $('previewTitle').textContent = score.title
  $('previewMeta').textContent = `${meta} · .lxm v${schemaVersion}`
  const current = $('sessionTitle').textContent || '风吹过山谷'
  $('replaceHint').textContent =
    `确认后将在当前会话打开整谱，替换《${current}》。`
  const version = batchVersion
  $('confirmOpen').onclick = () => {
    $('preview').close()
    guardExport('replace', () => {
      // 已解码的预览保留独立快照，取件链接过期不会撤销这次确认。
      if (version === batchVersion) openSample(score, track, meta)
    })
  }
  $('preview').showModal()
}
function openSample(score, track, meta) {
  // 固定样件每小节仅有一弦上的一个全音符；按实际小节、品位和跳转标记绘制只读缩略谱。
  const sheet = make('article')
  sheet.className = 'sampleSheet'
  const heading = make('h2', score.title)
  heading.tabIndex = -1
  const bars = make('div')
  bars.className = 'sampleBars'
  const marks = {
    segno: 'Segno',
    toCoda: 'To Coda',
    dsAlCoda: 'D.S. al Coda',
    coda: 'Coda'
  }
  track.measures.forEach((bar, i) => {
    const cell = make('div')
    const jump = (bar.jumpMarks || []).map((mark) => marks[mark.kind]).join(' ')
    cell.append(make('small', `${i + 1}　${jump}`))
    const staff = make('div')
    staff.className = 'sampleStaff'
    staff.append(make('b', bar.beats[0].notes[0].fret))
    cell.append(staff)
    bars.append(cell)
  })
  sheet.append(
    heading,
    make('p', meta),
    bars,
    make('small', '离线会话预览 · 只读谱面')
  )
  $('canvas').replaceChildren(sheet)
  $('canvas').setAttribute('aria-label', score.title + '六线谱')
  $('sessionTitle').textContent = score.title
  $('sessionTitle').hidden = $('sessionActions').hidden = false
  setExportPending(true)
  heading.focus()
}
function submit() {
  if ($('send').disabled) return
  if (phase === 'done') return startAgain()
  if (phase === 'converting') return adjustPages()
  void convert()
}
$('send').onclick = submit
render()

// 内嵌仓库《跳转练习》v8 样本，file:// 离线下载与 sample.lxm 字节一致。
const sampleUrl =
  'data:application/octet-stream;base64,ewogICJzY2hlbWEiOiAibHhtLXRhYi1zY29yZSIsCiAgInNjaGVtYVZlcnNpb24iOiA4LAogICJkb2N1bWVudFJldmlzaW9uIjogMSwKICAic2NvcmUiOiB7CiAgICAiaWQiOiAicmVxMTA1LXByYWN0aWNlIiwgInRpdGxlIjogIui3s+i9rOe7g+S5oCIsICJhcnJhbmdlciI6ICIiLCAia2V5U2lnbmF0dXJlIjogIkMiLCAibWV0YSI6IHt9LCAidGVtcG9CcG0iOiAxMjAsCiAgICAidHJhY2tzIjogW3sKICAgICAgImlkIjogInRyYWNrIiwgIm5hbWUiOiAi5ZCJ5LuWIiwgImluc3RydW1lbnQiOiAiZ3VpdGFyIiwgImNhcG8iOiAwLCAic3RhcnRCYXJsaW5lIjogIm5vbmUiLAogICAgICAidHVuaW5nIjogeyJzdHJpbmdzIjogWwogICAgICAgIHsiaW5kZXgiOiAxLCAicGl0Y2giOiAiRTQiLCAibWlkaSI6IDY0fSwgeyJpbmRleCI6IDIsICJwaXRjaCI6ICJCMyIsICJtaWRpIjogNTl9LAogICAgICAgIHsiaW5kZXgiOiAzLCAicGl0Y2giOiAiRzMiLCAibWlkaSI6IDU1fSwgeyJpbmRleCI6IDQsICJwaXRjaCI6ICJEMyIsICJtaWRpIjogNTB9LAogICAgICAgIHsiaW5kZXgiOiA1LCAicGl0Y2giOiAiQTIiLCAibWlkaSI6IDQ1fSwgeyJpbmRleCI6IDYsICJwaXRjaCI6ICJFMiIsICJtaWRpIjogNDB9CiAgICAgIF19LAogICAgICAidGVjaG5pcXVlcyI6IFtdLCAibnVtYmVyZWRNYXJrcyI6IFtdLAogICAgICAibWVhc3VyZXMiOiBbCiAgICAgICAgeyJpZCI6ICJtMSIsICJ0aW1lU2lnbmF0dXJlIjogeyJudW1lcmF0b3IiOiA0LCAiZGVub21pbmF0b3IiOiA0fSwgImJhcmxpbmUiOiAic2luZ2xlIiwgInR1cGxldHMiOiBbXSwgImNob3JkU3ltYm9scyI6IFtdLCAibnVtYmVyZWRWb2ljZSI6IHsiZXZlbnRzIjogW10sICJ0dXBsZXRzIjogW119LCAibHlyaWNzIjogW10sICJiZWF0cyI6IFt7ImlkIjogImIxIiwgInRpY2siOiAwLCAia2luZCI6ICJub3RlcyIsICJyaHl0aG0iOiB7ImJhc2UiOiAid2hvbGUiLCAiZG90cyI6IDB9LCAibm90ZXMiOiBbeyJpZCI6ICJuMSIsICJzdHJpbmciOiAxLCAiZnJldCI6IDB9XX1dfSwKICAgICAgICB7ImlkIjogIm0yIiwgInRpbWVTaWduYXR1cmUiOiB7Im51bWVyYXRvciI6IDQsICJkZW5vbWluYXRvciI6IDR9LCAiYmFybGluZSI6ICJzaW5nbGUiLCAidHVwbGV0cyI6IFtdLCAiY2hvcmRTeW1ib2xzIjogW10sICJudW1iZXJlZFZvaWNlIjogeyJldmVudHMiOiBbXSwgInR1cGxldHMiOiBbXX0sICJseXJpY3MiOiBbXSwgImJlYXRzIjogW3siaWQiOiAiYjIiLCAidGljayI6IDAsICJraW5kIjogIm5vdGVzIiwgInJoeXRobSI6IHsiYmFzZSI6ICJ3aG9sZSIsICJkb3RzIjogMH0sICJub3RlcyI6IFt7ImlkIjogIm4yIiwgInN0cmluZyI6IDEsICJmcmV0IjogMX1dfV0sICJqdW1wTWFya3MiOiBbeyJpZCI6ICJqbS1zZWdubyIsICJraW5kIjogInNlZ25vIn1dfSwKICAgICAgICB7ImlkIjogIm0zIiwgInRpbWVTaWduYXR1cmUiOiB7Im51bWVyYXRvciI6IDQsICJkZW5vbWluYXRvciI6IDR9LCAiYmFybGluZSI6ICJzaW5nbGUiLCAidHVwbGV0cyI6IFtdLCAiY2hvcmRTeW1ib2xzIjogW10sICJudW1iZXJlZFZvaWNlIjogeyJldmVudHMiOiBbXSwgInR1cGxldHMiOiBbXX0sICJseXJpY3MiOiBbXSwgImJlYXRzIjogW3siaWQiOiAiYjMiLCAidGljayI6IDAsICJraW5kIjogIm5vdGVzIiwgInJoeXRobSI6IHsiYmFzZSI6ICJ3aG9sZSIsICJkb3RzIjogMH0sICJub3RlcyI6IFt7ImlkIjogIm4zIiwgInN0cmluZyI6IDEsICJmcmV0IjogMn1dfV19LAogICAgICAgIHsiaWQiOiAibTQiLCAidGltZVNpZ25hdHVyZSI6IHsibnVtZXJhdG9yIjogNCwgImRlbm9taW5hdG9yIjogNH0sICJiYXJsaW5lIjogInNpbmdsZSIsICJ0dXBsZXRzIjogW10sICJjaG9yZFN5bWJvbHMiOiBbXSwgIm51bWJlcmVkVm9pY2UiOiB7ImV2ZW50cyI6IFtdLCAidHVwbGV0cyI6IFtdfSwgImx5cmljcyI6IFtdLCAiYmVhdHMiOiBbeyJpZCI6ICJiNCIsICJ0aWNrIjogMCwgImtpbmQiOiAibm90ZXMiLCAicmh5dGhtIjogeyJiYXNlIjogIndob2xlIiwgImRvdHMiOiAwfSwgIm5vdGVzIjogW3siaWQiOiAibjQiLCAic3RyaW5nIjogMSwgImZyZXQiOiAzfV19XSwgImp1bXBNYXJrcyI6IFt7ImlkIjogImptLWV4aXQiLCAia2luZCI6ICJ0b0NvZGEiLCAiY29kYUlkIjogImptLWNvZGEifV19LAogICAgICAgIHsiaWQiOiAibTUiLCAidGltZVNpZ25hdHVyZSI6IHsibnVtZXJhdG9yIjogNCwgImRlbm9taW5hdG9yIjogNH0sICJiYXJsaW5lIjogInNpbmdsZSIsICJ0dXBsZXRzIjogW10sICJjaG9yZFN5bWJvbHMiOiBbXSwgIm51bWJlcmVkVm9pY2UiOiB7ImV2ZW50cyI6IFtdLCAidHVwbGV0cyI6IFtdfSwgImx5cmljcyI6IFtdLCAiYmVhdHMiOiBbeyJpZCI6ICJiNSIsICJ0aWNrIjogMCwgImtpbmQiOiAibm90ZXMiLCAicmh5dGhtIjogeyJiYXNlIjogIndob2xlIiwgImRvdHMiOiAwfSwgIm5vdGVzIjogW3siaWQiOiAibjUiLCAic3RyaW5nIjogMSwgImZyZXQiOiA0fV19XX0sCiAgICAgICAgeyJpZCI6ICJtNiIsICJ0aW1lU2lnbmF0dXJlIjogeyJudW1lcmF0b3IiOiA0LCAiZGVub21pbmF0b3IiOiA0fSwgImJhcmxpbmUiOiAic2luZ2xlIiwgInR1cGxldHMiOiBbXSwgImNob3JkU3ltYm9scyI6IFtdLCAibnVtYmVyZWRWb2ljZSI6IHsiZXZlbnRzIjogW10sICJ0dXBsZXRzIjogW119LCAibHlyaWNzIjogW10sICJiZWF0cyI6IFt7ImlkIjogImI2IiwgInRpY2siOiAwLCAia2luZCI6ICJub3RlcyIsICJyaHl0aG0iOiB7ImJhc2UiOiAid2hvbGUiLCAiZG90cyI6IDB9LCAibm90ZXMiOiBbeyJpZCI6ICJuNiIsICJzdHJpbmciOiAxLCAiZnJldCI6IDV9XX1dLCAianVtcE1hcmtzIjogW3siaWQiOiAiam0tZHMiLCAia2luZCI6ICJkc0FsQ29kYSIsICJzZWdub0lkIjogImptLXNlZ25vIiwgInRvQ29kYUlkIjogImptLWV4aXQifV19LAogICAgICAgIHsiaWQiOiAibTciLCAidGltZVNpZ25hdHVyZSI6IHsibnVtZXJhdG9yIjogNCwgImRlbm9taW5hdG9yIjogNH0sICJiYXJsaW5lIjogInNpbmdsZSIsICJ0dXBsZXRzIjogW10sICJjaG9yZFN5bWJvbHMiOiBbXSwgIm51bWJlcmVkVm9pY2UiOiB7ImV2ZW50cyI6IFtdLCAidHVwbGV0cyI6IFtdfSwgImx5cmljcyI6IFtdLCAiYmVhdHMiOiBbeyJpZCI6ICJiNyIsICJ0aWNrIjogMCwgImtpbmQiOiAibm90ZXMiLCAicmh5dGhtIjogeyJiYXNlIjogIndob2xlIiwgImRvdHMiOiAwfSwgIm5vdGVzIjogW3siaWQiOiAibjciLCAic3RyaW5nIjogMSwgImZyZXQiOiA2fV19XX0sCiAgICAgICAgeyJpZCI6ICJtOCIsICJ0aW1lU2lnbmF0dXJlIjogeyJudW1lcmF0b3IiOiA0LCAiZGVub21pbmF0b3IiOiA0fSwgImJhcmxpbmUiOiAic2luZ2xlIiwgInR1cGxldHMiOiBbXSwgImNob3JkU3ltYm9scyI6IFtdLCAibnVtYmVyZWRWb2ljZSI6IHsiZXZlbnRzIjogW10sICJ0dXBsZXRzIjogW119LCAibHlyaWNzIjogW10sICJiZWF0cyI6IFt7ImlkIjogImI4IiwgInRpY2siOiAwLCAia2luZCI6ICJub3RlcyIsICJyaHl0aG0iOiB7ImJhc2UiOiAid2hvbGUiLCAiZG90cyI6IDB9LCAibm90ZXMiOiBbeyJpZCI6ICJuOCIsICJzdHJpbmciOiAxLCAiZnJldCI6IDd9XX1dLCAianVtcE1hcmtzIjogW3siaWQiOiAiam0tY29kYSIsICJraW5kIjogImNvZGEifV19CiAgICAgIF0KICAgIH1dCiAgfQp9Cg=='
