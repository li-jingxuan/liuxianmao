'use strict';
const $ = id => document.getElementById(id);
const pages = [];
let phase = 'draft';
let mode = 'ok';
let replacementIndex = -1;
let busy = false;
const invalidPreview = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="46"><rect width="100" height="46" fill="white"/><text x="7" y="30" font-size="18">1 2 3 | 5</text></svg>');
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
function make(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}
function showPanel(open, target = 'title') {
  $('agent').hidden = !open;
  $('workspace').classList.toggle('closed', !open);
  $('launcher').setAttribute('aria-expanded', String(open));
  $(open ? target : 'launcher').focus();
}
$('launcher').onclick = () => showPanel($('agent').hidden);
$('historyAnchor').onclick = () => showPanel(true, 'historyTitle');
$('close').onclick = () => showPanel(false);
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('agent').hidden && !$('review').contains(e.target)) showPanel(false);
});
function release(page) {
  if (page.local && page.src) URL.revokeObjectURL(page.src);
  page.src = '';
}
function clearBatch() {
  pages.forEach(release);
  pages.length = 0;
  phase = 'draft';
  $('feed').replaceChildren();
  $('notice').textContent = '';
  $('welcome').hidden = false;
}
function showReply(state, title, body) {
  const result = make('div');
  result.dataset.state = state;
  for (const line of [`**${title}**`, body]) {
    const paragraph = make('p');
    for (const token of line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)) {
      if (token.startsWith('**')) paragraph.append(make('strong', token.slice(2, -2)));
      else if (token.startsWith('`')) paragraph.append(make('code', token.slice(1, -1)));
      else paragraph.append(token);
    }
    result.append(paragraph);
  }
  $('feed').replaceChildren(result);
  return result;
}
function revealReply() { $('feed').scrollIntoView({block:'nearest'}); }
function badIndices() { return pages.flatMap((page, i) => page.invalid ? [i] : []); }
function render() {
  const issues = badIndices();
  const editable = phase === 'draft' && !busy;
  $('files').replaceChildren();
  pages.forEach((page, index) => {
    const row = make('li');
    row.dataset.page = index + 1;
    row.dataset.invalid = String(page.invalid);
    const thumbnail = make(page.src ? 'img' : 'span');
    if (page.src) { thumbnail.src = page.src; thumbnail.alt = ''; }
    const info = make('div');
    const label = page.invalid ? ' · 非六线谱' : phase === 'repair' ? ' · 有效' : '';
    info.append(make('b', `第 ${index + 1} 页${label}`), make('span', page.name));
    row.append(thumbnail, info);
    if (editable || (phase === 'repair' && page.invalid && !busy)) {
      const action = make('button', editable ? '移除' : '替换图片');
      action.setAttribute('aria-label', `${action.textContent}，第 ${index + 1} 页`);
      if (editable) action.onclick = () => {
        release(pages.splice(index, 1)[0]); $('notice').textContent = ''; render();
        ($('files').querySelector('button') || $('pick')).focus();
      };
      else action.onclick = () => { replacementIndex = index; $('replacement').click(); };
      row.append(action);
    }
    $('files').append(row);
  });
  $('count').textContent = `${pages.length} / 5`;
  $('pick').hidden = !editable;
  $('example').disabled = !editable;
  $('send').disabled = busy || !pages.length || !(editable || (phase === 'repair' && !issues.length));
  $('send').textContent = phase === 'repair' ? `重新提交完整 ${pages.length} 页` : pages.length ? `提交 ${pages.length} 页识谱` : '提交识谱';
  $('load').disabled = busy;
  $('scenario').disabled = busy;
  $('reviewPage').replaceChildren(...issues.map(i => new Option(`第 ${i + 1} 页`, i)));
  $('demoReplace').disabled = busy || !issues.length || phase !== 'repair';
  $('feed').setAttribute('aria-busy', String(busy));
}
function demoPage(index, invalid = false) {
  return {name:`${invalid ? '简谱' : '六线谱'}片段-${index + 1}.png`, src:invalid ? invalidPreview : 'tab.png', invalid:false};
}
function appendPages(incoming) {
  const remaining = 5 - pages.length;
  pages.push(...incoming.slice(0, remaining));
  incoming.slice(remaining).forEach(release);
  $('notice').textContent = incoming.length > remaining ? '最多 5 张，第 6 张及以后未添加。' : '';
  render();
}
$('example').onclick = () => appendPages([demoPage(pages.length)]);
$('pick').onclick = () => $('input').click();
function localPage(file) { return {name:file.name, src:URL.createObjectURL(file), local:true, invalid:false}; }
$('input').onchange = e => {
  const files = [...e.target.files]; e.target.value = '';
  if (phase !== 'draft' || busy) return;
  const images = files.filter(f => f.type.startsWith('image/'));
  appendPages(images.map(localPage));
  if (files.length !== images.length) $('notice').textContent += ' 已跳过非图片文件。';
};
// 场景仅驱动离线识别结果。实际文件名、图片内容不会用于猜测有效性。
function initialIssue(scenario, index) {
  return scenario === 'other' ? index === 0 : scenario === 'mixed' && (index === 1 || index === 3);
}
$('load').onclick = () => {
  clearBatch();
  const scenario = $('scenario').value;
  const count = {multi:3, mixed:5, limit:6}[scenario] || 1;
  appendPages(Array.from({length:count}, (_, i) => ({...demoPage(i, initialIssue(scenario, i)), presetIssue:initialIssue(scenario, i)})));
  showPanel(true);
};
function showIssues() {
  const indices = badIndices().map(i => `第 ${i + 1} 页`);
  if (indices.length) showReply('blocked', `${indices.join('、')}未识别为六线谱`, '请原位替换标记的谱页。其余页及提交顺序已保留。');
  else showReply('resubmit', '所有谱页均已就绪', `请按上方顺序重新提交完整 ${pages.length} 页，生成一份曲谱。`);
}
async function replacePage(index, replacement) {
  if (busy || phase !== 'repair' || !pages[index]?.invalid) { release(replacement); return; }
  busy = true;
  const invalid = $('replacementResult').value === 'invalid';
  release(pages[index]);
  pages[index] = replacement;
  pages[index].invalid = true;
  showReply('checking', `正在核对第 ${index + 1} 页`, replacement.name); render();
  await pause(550);
  pages[index].invalid = invalid;
  busy = false; showIssues(); render();
  const next = $('files').querySelector('[data-invalid="true"] button');
  (next || $('send')).focus();
}
$('demoReplace').onclick = () => {
  const index = Number($('reviewPage').value);
  const page = demoPage(index, $('replacementResult').value === 'invalid');
  page.name = '替换-' + page.name;
  replacePage(index, page);
};
$('replacement').onchange = e => {
  const file = e.target.files[0]; e.target.value = '';
  if (!file) return;
  if (!file.type.startsWith('image/')) { $('notice').textContent = '请选择图片文件。'; return; }
  $('notice').textContent = ''; replacePage(replacementIndex, localPage(file));
};
function startAgain() {
  clearBatch(); $('scenario').value = 'ok'; render(); $('pick').focus();
}
function nextBatch(result) {
  const next = make('button', '重新提交图片'); next.onclick = startAgain; result.append(next);
}
async function convert(retry = false) {
  busy = true; phase = 'converting';
  showReply('converting', '转换中…', `正在按顺序将 ${pages.length} 页写入同一份曲谱。`); render(); revealReply();
  await pause(850);
  busy = false; phase = 'done';
  // 转换阶段已经取得识别数据。结束后仅保留页序和文件名，失败重试无需保留原图。
  pages.forEach(release);
  if (mode === 'error' && !retry) {
    const result = showReply('failed', '转换失败', '可按原顺序重试整批转换。');
    const button = make('button', '重试转换'); button.className = 'retry';
    button.onclick = () => convert(true); result.append(button);
  } else if (mode === 'expired') {
    nextBatch(showReply('expired', '下载链接已过期', '请重新提交谱面图片，生成新的曲谱。'));
  } else {
    const result = showReply('ready', `${pages.length} 页已转换为一份曲谱`, '仅在本浏览器会话内短时可下载，请及时保存。');
    const link = make('a', '下载 .lxm 曲谱（模拟样件）'); link.href = sampleUrl; link.download = '合并曲谱-模拟样件.lxm'; result.append(link); nextBatch(result);
  }
  render(); revealReply();
  if (document.activeElement === document.body && !$('agent').hidden) resultFocus();
}
function resultFocus() { $('feed').querySelector('a,button')?.focus(); }
async function submit() {
  if ($('send').disabled) return;
  const corrected = phase === 'repair';
  if (!corrected) mode = $('scenario').value;
  busy = true; $('welcome').hidden = true; $('notice').textContent = '';
  showReply('recognizing', '识别中…', `按第 1 至 ${pages.length} 页的顺序核对六线谱。`); render(); revealReply();
  await pause(750);
  if (!corrected) pages.forEach((p, i) => { p.invalid = p.presetIssue ?? initialIssue(mode, i); });
  if (badIndices().length) { busy = false; phase = 'repair'; showIssues(); render(); revealReply(); }
  else await convert();
}
$('send').onclick = submit;
render();

// 内嵌仓库《跳转练习》v8 样本，file:// 离线下载与 sample.lxm 字节一致。
const sampleUrl = 'data:application/octet-stream;base64,ewogICJzY2hlbWEiOiAibHhtLXRhYi1zY29yZSIsCiAgInNjaGVtYVZlcnNpb24iOiA4LAogICJkb2N1bWVudFJldmlzaW9uIjogMSwKICAic2NvcmUiOiB7CiAgICAiaWQiOiAicmVxMTA1LXByYWN0aWNlIiwgInRpdGxlIjogIui3s+i9rOe7g+S5oCIsICJhcnJhbmdlciI6ICIiLCAia2V5U2lnbmF0dXJlIjogIkMiLCAibWV0YSI6IHt9LCAidGVtcG9CcG0iOiAxMjAsCiAgICAidHJhY2tzIjogW3sKICAgICAgImlkIjogInRyYWNrIiwgIm5hbWUiOiAi5ZCJ5LuWIiwgImluc3RydW1lbnQiOiAiZ3VpdGFyIiwgImNhcG8iOiAwLCAic3RhcnRCYXJsaW5lIjogIm5vbmUiLAogICAgICAidHVuaW5nIjogeyJzdHJpbmdzIjogWwogICAgICAgIHsiaW5kZXgiOiAxLCAicGl0Y2giOiAiRTQiLCAibWlkaSI6IDY0fSwgeyJpbmRleCI6IDIsICJwaXRjaCI6ICJCMyIsICJtaWRpIjogNTl9LAogICAgICAgIHsiaW5kZXgiOiAzLCAicGl0Y2giOiAiRzMiLCAibWlkaSI6IDU1fSwgeyJpbmRleCI6IDQsICJwaXRjaCI6ICJEMyIsICJtaWRpIjogNTB9LAogICAgICAgIHsiaW5kZXgiOiA1LCAicGl0Y2giOiAiQTIiLCAibWlkaSI6IDQ1fSwgeyJpbmRleCI6IDYsICJwaXRjaCI6ICJFMiIsICJtaWRpIjogNDB9CiAgICAgIF19LAogICAgICAidGVjaG5pcXVlcyI6IFtdLCAibnVtYmVyZWRNYXJrcyI6IFtdLAogICAgICAibWVhc3VyZXMiOiBbCiAgICAgICAgeyJpZCI6ICJtMSIsICJ0aW1lU2lnbmF0dXJlIjogeyJudW1lcmF0b3IiOiA0LCAiZGVub21pbmF0b3IiOiA0fSwgImJhcmxpbmUiOiAic2luZ2xlIiwgInR1cGxldHMiOiBbXSwgImNob3JkU3ltYm9scyI6IFtdLCAibnVtYmVyZWRWb2ljZSI6IHsiZXZlbnRzIjogW10sICJ0dXBsZXRzIjogW119LCAibHlyaWNzIjogW10sICJiZWF0cyI6IFt7ImlkIjogImIxIiwgInRpY2siOiAwLCAia2luZCI6ICJub3RlcyIsICJyaHl0aG0iOiB7ImJhc2UiOiAid2hvbGUiLCAiZG90cyI6IDB9LCAibm90ZXMiOiBbeyJpZCI6ICJuMSIsICJzdHJpbmciOiAxLCAiZnJldCI6IDB9XX1dfSwKICAgICAgICB7ImlkIjogIm0yIiwgInRpbWVTaWduYXR1cmUiOiB7Im51bWVyYXRvciI6IDQsICJkZW5vbWluYXRvciI6IDR9LCAiYmFybGluZSI6ICJzaW5nbGUiLCAidHVwbGV0cyI6IFtdLCAiY2hvcmRTeW1ib2xzIjogW10sICJudW1iZXJlZFZvaWNlIjogeyJldmVudHMiOiBbXSwgInR1cGxldHMiOiBbXX0sICJseXJpY3MiOiBbXSwgImJlYXRzIjogW3siaWQiOiAiYjIiLCAidGljayI6IDAsICJraW5kIjogIm5vdGVzIiwgInJoeXRobSI6IHsiYmFzZSI6ICJ3aG9sZSIsICJkb3RzIjogMH0sICJub3RlcyI6IFt7ImlkIjogIm4yIiwgInN0cmluZyI6IDEsICJmcmV0IjogMX1dfV0sICJqdW1wTWFya3MiOiBbeyJpZCI6ICJqbS1zZWdubyIsICJraW5kIjogInNlZ25vIn1dfSwKICAgICAgICB7ImlkIjogIm0zIiwgInRpbWVTaWduYXR1cmUiOiB7Im51bWVyYXRvciI6IDQsICJkZW5vbWluYXRvciI6IDR9LCAiYmFybGluZSI6ICJzaW5nbGUiLCAidHVwbGV0cyI6IFtdLCAiY2hvcmRTeW1ib2xzIjogW10sICJudW1iZXJlZFZvaWNlIjogeyJldmVudHMiOiBbXSwgInR1cGxldHMiOiBbXX0sICJseXJpY3MiOiBbXSwgImJlYXRzIjogW3siaWQiOiAiYjMiLCAidGljayI6IDAsICJraW5kIjogIm5vdGVzIiwgInJoeXRobSI6IHsiYmFzZSI6ICJ3aG9sZSIsICJkb3RzIjogMH0sICJub3RlcyI6IFt7ImlkIjogIm4zIiwgInN0cmluZyI6IDEsICJmcmV0IjogMn1dfV19LAogICAgICAgIHsiaWQiOiAibTQiLCAidGltZVNpZ25hdHVyZSI6IHsibnVtZXJhdG9yIjogNCwgImRlbm9taW5hdG9yIjogNH0sICJiYXJsaW5lIjogInNpbmdsZSIsICJ0dXBsZXRzIjogW10sICJjaG9yZFN5bWJvbHMiOiBbXSwgIm51bWJlcmVkVm9pY2UiOiB7ImV2ZW50cyI6IFtdLCAidHVwbGV0cyI6IFtdfSwgImx5cmljcyI6IFtdLCAiYmVhdHMiOiBbeyJpZCI6ICJiNCIsICJ0aWNrIjogMCwgImtpbmQiOiAibm90ZXMiLCAicmh5dGhtIjogeyJiYXNlIjogIndob2xlIiwgImRvdHMiOiAwfSwgIm5vdGVzIjogW3siaWQiOiAibjQiLCAic3RyaW5nIjogMSwgImZyZXQiOiAzfV19XSwgImp1bXBNYXJrcyI6IFt7ImlkIjogImptLWV4aXQiLCAia2luZCI6ICJ0b0NvZGEiLCAiY29kYUlkIjogImptLWNvZGEifV19LAogICAgICAgIHsiaWQiOiAibTUiLCAidGltZVNpZ25hdHVyZSI6IHsibnVtZXJhdG9yIjogNCwgImRlbm9taW5hdG9yIjogNH0sICJiYXJsaW5lIjogInNpbmdsZSIsICJ0dXBsZXRzIjogW10sICJjaG9yZFN5bWJvbHMiOiBbXSwgIm51bWJlcmVkVm9pY2UiOiB7ImV2ZW50cyI6IFtdLCAidHVwbGV0cyI6IFtdfSwgImx5cmljcyI6IFtdLCAiYmVhdHMiOiBbeyJpZCI6ICJiNSIsICJ0aWNrIjogMCwgImtpbmQiOiAibm90ZXMiLCAicmh5dGhtIjogeyJiYXNlIjogIndob2xlIiwgImRvdHMiOiAwfSwgIm5vdGVzIjogW3siaWQiOiAibjUiLCAic3RyaW5nIjogMSwgImZyZXQiOiA0fV19XX0sCiAgICAgICAgeyJpZCI6ICJtNiIsICJ0aW1lU2lnbmF0dXJlIjogeyJudW1lcmF0b3IiOiA0LCAiZGVub21pbmF0b3IiOiA0fSwgImJhcmxpbmUiOiAic2luZ2xlIiwgInR1cGxldHMiOiBbXSwgImNob3JkU3ltYm9scyI6IFtdLCAibnVtYmVyZWRWb2ljZSI6IHsiZXZlbnRzIjogW10sICJ0dXBsZXRzIjogW119LCAibHlyaWNzIjogW10sICJiZWF0cyI6IFt7ImlkIjogImI2IiwgInRpY2siOiAwLCAia2luZCI6ICJub3RlcyIsICJyaHl0aG0iOiB7ImJhc2UiOiAid2hvbGUiLCAiZG90cyI6IDB9LCAibm90ZXMiOiBbeyJpZCI6ICJuNiIsICJzdHJpbmciOiAxLCAiZnJldCI6IDV9XX1dLCAianVtcE1hcmtzIjogW3siaWQiOiAiam0tZHMiLCAia2luZCI6ICJkc0FsQ29kYSIsICJzZWdub0lkIjogImptLXNlZ25vIiwgInRvQ29kYUlkIjogImptLWV4aXQifV19LAogICAgICAgIHsiaWQiOiAibTciLCAidGltZVNpZ25hdHVyZSI6IHsibnVtZXJhdG9yIjogNCwgImRlbm9taW5hdG9yIjogNH0sICJiYXJsaW5lIjogInNpbmdsZSIsICJ0dXBsZXRzIjogW10sICJjaG9yZFN5bWJvbHMiOiBbXSwgIm51bWJlcmVkVm9pY2UiOiB7ImV2ZW50cyI6IFtdLCAidHVwbGV0cyI6IFtdfSwgImx5cmljcyI6IFtdLCAiYmVhdHMiOiBbeyJpZCI6ICJiNyIsICJ0aWNrIjogMCwgImtpbmQiOiAibm90ZXMiLCAicmh5dGhtIjogeyJiYXNlIjogIndob2xlIiwgImRvdHMiOiAwfSwgIm5vdGVzIjogW3siaWQiOiAibjciLCAic3RyaW5nIjogMSwgImZyZXQiOiA2fV19XX0sCiAgICAgICAgeyJpZCI6ICJtOCIsICJ0aW1lU2lnbmF0dXJlIjogeyJudW1lcmF0b3IiOiA0LCAiZGVub21pbmF0b3IiOiA0fSwgImJhcmxpbmUiOiAic2luZ2xlIiwgInR1cGxldHMiOiBbXSwgImNob3JkU3ltYm9scyI6IFtdLCAibnVtYmVyZWRWb2ljZSI6IHsiZXZlbnRzIjogW10sICJ0dXBsZXRzIjogW119LCAibHlyaWNzIjogW10sICJiZWF0cyI6IFt7ImlkIjogImI4IiwgInRpY2siOiAwLCAia2luZCI6ICJub3RlcyIsICJyaHl0aG0iOiB7ImJhc2UiOiAid2hvbGUiLCAiZG90cyI6IDB9LCAibm90ZXMiOiBbeyJpZCI6ICJuOCIsICJzdHJpbmciOiAxLCAiZnJldCI6IDd9XX1dLCAianVtcE1hcmtzIjogW3siaWQiOiAiam0tY29kYSIsICJraW5kIjogImNvZGEifV19CiAgICAgIF0KICAgIH1dCiAgfQp9Cg==';
