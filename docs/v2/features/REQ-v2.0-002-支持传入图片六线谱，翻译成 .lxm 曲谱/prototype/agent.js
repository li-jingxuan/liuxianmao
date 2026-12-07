"use strict";
const $ = (id) => document.getElementById(id);
const pages = [];
let phase = "draft";
let mode = "ok";
let replacementIndex = -1;
let busy = false;
let batchVersion = 0;
const invalidPreview =
  "data:image/svg+xml," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="46"><rect width="100" height="46" fill="white"/><text x="7" y="30" font-size="18">1 2 3 | 5</text></svg>',
  );
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
function make(tag, text) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  return node;
}
function showPanel(open, view = "agent") {
  $("agent").hidden = !open || view !== "agent";
  $("history").hidden = !open || view !== "history";
  $("workspace").classList.toggle("closed", !open);
  $("launcher").setAttribute("aria-expanded", String(!$("agent").hidden));
  $("historyAnchor").setAttribute(
    "aria-expanded",
    String(!$("history").hidden),
  );
  const target =
    view === "history"
      ? ["historyTitle", "historyAnchor"]
      : ["title", "launcher"];
  $(target[open ? 0 : 1]).focus();
}
$("launcher").onclick = () => showPanel($("agent").hidden);
$("historyAnchor").setAttribute("aria-controls", "history");
$("historyAnchor").setAttribute("aria-expanded", "false");
$("historyAnchor").onclick = () => showPanel($("history").hidden, "history");
$("historyClose").onclick = () => showPanel(false, "history");
$("close").onclick = () => showPanel(false);
document.addEventListener("keydown", (e) => {
  if (
    e.key === "Escape" &&
    !$("preview").open &&
    !$("workspace").classList.contains("closed") &&
    !$("review").contains(e.target)
  )
    showPanel(false, $("history").hidden ? "agent" : "history");
});
function release(page) {
  if (page.local && page.src) URL.revokeObjectURL(page.src);
  page.src = "";
}
function clearBatch() {
  batchVersion++;
  busy = false;
  replacementIndex = dragIndex = -1;
  $("input").value = $("replacement").value = "";
  pages.forEach(release);
  pages.length = 0;
  phase = "draft";
  $("feed").replaceChildren();
  $("notice").textContent = "";
}
function showReply(state, title, body) {
  const result = make("div");
  result.dataset.state = state;
  for (const line of [`**${title}**`, body].filter(Boolean)) {
    const paragraph = make("p");
    for (const token of line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g)) {
      if (token.startsWith("**"))
        paragraph.append(make("strong", token.slice(2, -2)));
      else if (token.startsWith("`"))
        paragraph.append(make("code", token.slice(1, -1)));
      else paragraph.append(token);
    }
    result.append(paragraph);
  }
  $("feed").replaceChildren(result);
  return result;
}
function revealReply() {
  $("feed").scrollIntoView({ block: "nearest" });
}
function badIndices() {
  return pages.flatMap((page, i) => (page.invalid ? [i] : []));
}
let dragIndex = -1;
function movePage(from, to) {
  if (
    phase !== "draft" ||
    busy ||
    from < 0 ||
    to < 0 ||
    to >= pages.length ||
    from === to
  )
    return;
  const [page] = pages.splice(from, 1);
  pages.splice(to, 0, page);
  render();
  $("notice").textContent = `${page.name} 已移至第 ${to + 1} 页。`;
  $("files").children[to].querySelector(".grip").focus();
}
function addSorting(row, index) {
  row.draggable = true;
  row.ondragstart = (e) => {
    dragIndex = index;
    e.dataTransfer.setData("text/plain", String(index));
    e.dataTransfer.effectAllowed = "move";
  };
  row.ondragover = (e) => {
    if (dragIndex >= 0) {
      e.preventDefault();
      row.classList.add("over");
    }
  };
  row.ondragleave = () => row.classList.remove("over");
  row.ondragend = () => {
    dragIndex = -1;
    $("files")
      .querySelectorAll(".over")
      .forEach((el) => el.classList.remove("over"));
  };
  row.ondrop = (e) => {
    e.preventDefault();
    row.classList.remove("over");
    movePage(dragIndex, index);
    dragIndex = -1;
  };
  const grip = make("button", "⠿");
  grip.className = "grip";
  grip.setAttribute("aria-label", `调整第 ${index + 1} 页顺序`);
  grip.setAttribute("aria-describedby", "sortHint");
  const moves = make("div");
  moves.className = "moves";
  moves.hidden = true;
  grip.setAttribute("aria-expanded", "false");
  grip.onclick = () => {
    moves.hidden = !moves.hidden;
    grip.setAttribute("aria-expanded", String(!moves.hidden));
  };
  grip.onkeydown = (e) => {
    if (["ArrowUp", "ArrowDown"].includes(e.key)) {
      e.preventDefault();
      movePage(index, index + (e.key === "ArrowUp" ? -1 : 1));
    }
  };
  for (const [name, step] of [
    ["上移", -1],
    ["下移", 1],
  ]) {
    const b = make("button", name);
    b.disabled = !pages[index + step];
    b.onclick = () => movePage(index, index + step);
    moves.append(b);
  }
  row.prepend(grip);
  row.append(moves);
}
function downloadLink(text) {
  const link = make("a", text);
  link.href = sampleUrl;
  link.download = "合并曲谱-模拟样件.lxm";
  return link;
}
function failureAction(row, page, index) {
  const button = make("button", "!");
  button.className = "issue";
  const reason = make("p", page.reason);
  reason.className = "reason";
  reason.id = `reason-${index}`;
  reason.hidden = true;
  button.setAttribute("aria-label", `查看第 ${index + 1} 页失败原因`);
  button.setAttribute("aria-describedby", reason.id);
  let pinned = false;
  const show = (visible) => {
    reason.hidden = !visible;
    button.setAttribute("aria-expanded", String(visible));
  };
  show(false);
  button.onmouseenter = button.onfocus = () => show(true);
  button.onmouseleave = () => show(pinned || document.activeElement === button);
  button.onblur = () => {
    pinned = false;
    show(false);
  };
  button.onclick = () => {
    pinned = !pinned;
    show(pinned);
  };
  button.onkeydown = (e) => {
    if (e.key === "Escape" && !reason.hidden) {
      e.stopPropagation();
      pinned = false;
      show(false);
    }
  };
  row.append(button, reason);
}
function render() {
  const issues = badIndices();
  const editable = phase === "draft" && !busy;
  $("files").replaceChildren();
  pages.forEach((page, index) => {
    const row = make("li");
    row.dataset.page = index + 1;
    row.dataset.invalid = String(page.invalid);
    const thumbnail = make(page.src ? "img" : "span");
    if (page.src) {
      thumbnail.src = page.src;
      thumbnail.alt = "";
      thumbnail.draggable = false;
    }
    const info = make("div");
    const meta = make("div");
    meta.className = "meta";
    meta.append(make("b", `第 ${index + 1} 页`));
    if (page.status) {
      const state = make("small", page.status);
      state.className = "state";
      meta.append(state);
    }
    row.dataset.state = page.status || "";
    info.append(meta, make("span", page.name));
    row.append(thumbnail, info);
    if (page.reason && !busy) failureAction(row, page, index);
    if (phase === "done") {
      const link = downloadLink("下载");
      link.className = "textAction";
      link.title =
        link.ariaLabel = `下载，第 ${index + 1} 页入口，保存 ${pages.length} 页合并曲谱`;
      row.append(link);
    }
    if (
      editable ||
      (["repair", "failed"].includes(phase) && page.invalid && !busy)
    ) {
      const action = make("button", editable ? "移除" : "替换图片");
      action.setAttribute(
        "aria-label",
        `${action.textContent}，第 ${index + 1} 页`,
      );
      if (editable)
        action.onclick = () => {
          release(pages.splice(index, 1)[0]);
          $("notice").textContent = "";
          render();
          ($("files").querySelector("button") || $("pick")).focus();
        };
      else {
        action.className = "replace";
        action.onclick = () => {
          replacementIndex = index;
          $("replacement").click();
        };
      }
      row.append(action);
    }
    if (editable && pages.length > 1) addSorting(row, index);
    $("files").append(row);
  });
  $("count").textContent = `${pages.length} / 5`;
  $("pick").hidden = !editable;
  $("sortHint").hidden = !editable || pages.length < 2;
  $("send").disabled =
    busy ||
    !pages.length ||
    !(editable || phase === "done" || (phase === "repair" && !issues.length));
  const labels = {
    converting: `正在处理 ${pages.length} 页`,
    repair: `重新提交完整 ${pages.length} 页`,
    done: "＋ 新转换任务",
    failed: "整批转换失败",
    expired: "下载已过期",
  };
  $("send").textContent =
    labels[phase] ||
    (pages.length ? `提交 ${pages.length} 页识谱` : "提交识谱");
  $("load").disabled = busy;
  $("scenario").disabled = busy;
  $("reviewPage").replaceChildren(
    ...issues.map((i) => new Option(`第 ${i + 1} 页`, i)),
  );
  $("demoReplace").disabled =
    busy || !issues.length || !["repair", "failed"].includes(phase);
}
function demoPage(index, invalid = false) {
  return {
    name: `${invalid ? "简谱" : "六线谱"}片段-${index + 1}.png`,
    src: invalid ? invalidPreview : "tab.png",
    invalid: false,
  };
}
function appendPages(incoming) {
  const remaining = 5 - pages.length;
  pages.push(...incoming.slice(0, remaining));
  incoming.slice(remaining).forEach(release);
  $("notice").textContent =
    incoming.length > remaining ? "最多 5 张，第 6 张及以后未添加。" : "";
  render();
}
$("pick").onclick = () => $("input").click();
function localPage(file) {
  return {
    name: file.name,
    src: URL.createObjectURL(file),
    local: true,
    invalid: false,
  };
}
$("input").onchange = (e) => {
  const files = [...e.target.files];
  e.target.value = "";
  if (phase !== "draft" || busy) return;
  const images = files.filter((f) => f.type.startsWith("image/"));
  appendPages(images.map(localPage));
  if (files.length !== images.length)
    $("notice").textContent += " 已跳过非图片文件。";
};
// 场景仅驱动离线识别结果。实际文件名、图片内容不会用于猜测有效性。
function initialIssue(scenario, index) {
  if (
    (scenario === "other" && index === 0) ||
    (scenario === "mixed" && index === 1)
  )
    return "这张图片是简谱，请换成同一曲目的六线谱。";
  if (scenario === "mixed" && index === 3)
    return "图片裁去了部分谱线，无法辨认完整六线谱。请换成完整谱页。";
  return "";
}
$("load").onclick = () => {
  clearBatch();
  const scenario = $("scenario").value;
  const count = { multi: 3, mixed: 5, limit: 6 }[scenario] || 1;
  appendPages(
    Array.from({ length: count }, (_, i) => {
      const cropped = scenario === "mixed" && i === 3;
      const reason = initialIssue(scenario, i);
      const page = demoPage(i, Boolean(reason) && !cropped);
      if (cropped) {
        page.name = "谱线裁切-4.png";
        page.src =
          "data:image/svg+xml," +
          encodeURIComponent(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 40"><rect width="60" height="40" fill="white"/><path d="M0 20h60m-60 6h60m-60 6h60m-60 6h60" stroke="#59616c" fill="none"/><text x="23" y="29" font-size="9">3</text></svg>',
          );
      }
      page.presetIssue = reason;
      return page;
    }),
  );
  showPanel(true);
};
function showIssues() {
  const indices = badIndices().map((i) => `第 ${i + 1} 页`);
  if (indices.length)
    showReply(
      "blocked",
      `${indices.join("、")}未识别为六线谱`,
      "请原位替换标记的谱页。其余页及提交顺序已保留。",
    );
  else
    showReply(
      "resubmit",
      "所有谱页均已就绪",
      `请按上方顺序重新提交完整 ${pages.length} 页，生成一份曲谱。`,
    );
}
async function replacePage(index, replacement) {
  if (busy || !["repair", "failed"].includes(phase) || !pages[index]?.invalid) {
    release(replacement);
    return;
  }
  busy = true;
  phase = "repair";
  const invalid = $("replacementResult").value === "invalid";
  release(pages[index]);
  pages[index] = replacement;
  pages[index].invalid = true;
  replacement.status = "核对中";
  showReply("checking", `正在核对第 ${index + 1} 页`, replacement.name);
  render();
  const version = batchVersion;
  await pause(550);
  if (version !== batchVersion) return;
  pages[index].invalid = invalid;
  replacement.reason = invalid
    ? "替换图仍未识别到六线谱，请重新选择谱页。"
    : "";
  replacement.status = invalid ? "转换失败" : "待重提";
  busy = false;
  showIssues();
  render();
  const next = $("files").querySelector('[data-invalid="true"] button');
  (next || $("send")).focus();
}
$("demoReplace").onclick = () => {
  const index = Number($("reviewPage").value);
  const page = demoPage(index, $("replacementResult").value === "invalid");
  page.name = "替换-" + page.name;
  replacePage(index, page);
};
$("replacement").onchange = (e) => {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;
  if (!file.type.startsWith("image/")) {
    $("notice").textContent = "请选择图片文件。";
    return;
  }
  $("notice").textContent = "";
  replacePage(replacementIndex, localPage(file));
};
function startAgain() {
  clearBatch();
  $("scenario").value = "ok";
  render();
  $("pick").focus();
}
function nextBatch(result) {
  const next = make("button", "重新提交图片");
  next.onclick = startAgain;
  result.append(next);
}
async function convert(corrected = false, retry = false) {
  const version = batchVersion;
  busy = true;
  phase = "converting";
  for (const page of pages) {
    page.status = "等待中";
    page.reason = "";
    page.invalid = false;
  }
  showReply(
    "converting",
    "正在逐页识谱",
    `按当前顺序处理 ${pages.length} 页，全部通过后合成整谱。`,
  );
  render();
  for (const [index, page] of pages.entries()) {
    page.status = "转换中";
    render();
    await pause(950);
    if (version !== batchVersion) return;
    page.reason = corrected
      ? ""
      : (page.presetIssue ?? initialIssue(mode, index));
    if (mode === "error" && !retry && !corrected && index === 0)
      page.reason = "本页转换超时，请重试整批转换，或更换图片后重新提交。";
    page.invalid = Boolean(page.reason);
    page.status = page.reason ? "转换失败" : "转换成功";
  }
  busy = false;
  if (mode === "error" && !retry && !corrected && pages[0].invalid) {
    phase = "failed";
    const result = showReply("failed", "转换失败", "可按原顺序重试整批转换。");
    const button = make("button", "重试转换");
    button.className = "retry";
    button.onclick = () => convert(false, true);
    result.append(button);
  } else if (badIndices().length) {
    phase = "repair";
    showIssues();
  } else if (mode === "expired") {
    phase = "expired";
    nextBatch(
      showReply(
        "expired",
        "下载链接已过期",
        "请重新提交谱面图片，生成新的曲谱。",
      ),
    );
  } else {
    phase = "done";
    const result = showReply("ready", `${pages.length} 页已合成一份曲谱`);
    const actions = make("div");
    actions.className = "resultActions";
    const archive = make("a", "下载全部");
    archive.className = "textAction";
    archive.download = "合并曲谱-模拟样件.zip";
    archive.href = archive.download;
    archive.title = "ZIP 压缩包内含本批合并后的整谱 .lxm 一份";
    archive.setAttribute("aria-description", archive.title);
    const open = make("button", "添加到编辑器");
    open.className = "textAction";
    open.setAttribute("aria-haspopup", "dialog");
    open.onclick = previewScore;
    actions.append(archive, open);
    result.append(actions);
  }
  render();
  revealReply();
  if (document.activeElement === document.body && !$("agent").hidden)
    resultFocus();
}
function resultFocus() {
  const target =
    $("feed").querySelector("a,button") || $("files").querySelector(".issue");
  target?.focus();
}
// 使用行下载的同一份 UTF-8 文件驱动预览和会话画面。预览仅填充对话框，
// 取消或 Esc 由原生 dialog 回焦，不会触碰当前谱面、识谱批次或文件。
function previewScore() {
  if (phase !== "done") return;
  const bytes = Uint8Array.from(atob(sampleUrl.split(",")[1]), (c) =>
    c.charCodeAt(0),
  );
  const { score, schemaVersion } = JSON.parse(new TextDecoder().decode(bytes));
  const track = score.tracks[0];
  const meter = track.measures[0].timeSignature;
  const meta = `${track.name} · ${track.measures.length} 小节 · ${score.keySignature} 调 · ${meter.numerator}/${meter.denominator} · ${score.tempoBpm} BPM`;
  $("previewTitle").textContent = score.title;
  $("previewMeta").textContent = `${meta} · .lxm v${schemaVersion}`;
  const current = $("sessionTitle").textContent || "风吹过山谷";
  $("replaceHint").textContent =
    `确认后将在当前会话打开整谱，替换《${current}》。`;
  const version = batchVersion;
  $("confirmOpen").onclick = () => {
    $("preview").close();
    if (phase !== "done" || version !== batchVersion) return;
    // 固定样件每小节仅有一弦上的一个全音符；按实际小节、品位和跳转标记绘制只读缩略谱。
    const sheet = make("article");
    sheet.className = "sampleSheet";
    const heading = make("h2", score.title);
    heading.tabIndex = -1;
    const bars = make("div");
    bars.className = "sampleBars";
    const marks = {
      segno: "Segno",
      toCoda: "To Coda",
      dsAlCoda: "D.S. al Coda",
      coda: "Coda",
    };
    track.measures.forEach((bar, i) => {
      const cell = make("div");
      const jump = (bar.jumpMarks || [])
        .map((mark) => marks[mark.kind])
        .join(" ");
      cell.append(make("small", `${i + 1}　${jump}`));
      const staff = make("div");
      staff.className = "sampleStaff";
      staff.append(make("b", bar.beats[0].notes[0].fret));
      cell.append(staff);
      bars.append(cell);
    });
    sheet.append(
      heading,
      make("p", meta),
      bars,
      make("small", "离线会话预览 · 只读谱面"),
    );
    $("canvas").replaceChildren(sheet);
    $("canvas").setAttribute("aria-label", score.title + "六线谱");
    $("sessionTitle").textContent = score.title;
    $("sessionTitle").hidden = false;
    heading.focus();
  };
  $("preview").showModal();
}
async function submit() {
  if ($("send").disabled) return;
  if (phase === "done") return startAgain();
  const corrected = phase === "repair";
  if (!corrected) mode = $("scenario").value;
  $("notice").textContent = "";
  await convert(corrected);
}
$("send").onclick = submit;
render();

// 内嵌仓库《跳转练习》v8 样本，file:// 离线下载与 sample.lxm 字节一致。
const sampleUrl =
  "data:application/octet-stream;base64,ewogICJzY2hlbWEiOiAibHhtLXRhYi1zY29yZSIsCiAgInNjaGVtYVZlcnNpb24iOiA4LAogICJkb2N1bWVudFJldmlzaW9uIjogMSwKICAic2NvcmUiOiB7CiAgICAiaWQiOiAicmVxMTA1LXByYWN0aWNlIiwgInRpdGxlIjogIui3s+i9rOe7g+S5oCIsICJhcnJhbmdlciI6ICIiLCAia2V5U2lnbmF0dXJlIjogIkMiLCAibWV0YSI6IHt9LCAidGVtcG9CcG0iOiAxMjAsCiAgICAidHJhY2tzIjogW3sKICAgICAgImlkIjogInRyYWNrIiwgIm5hbWUiOiAi5ZCJ5LuWIiwgImluc3RydW1lbnQiOiAiZ3VpdGFyIiwgImNhcG8iOiAwLCAic3RhcnRCYXJsaW5lIjogIm5vbmUiLAogICAgICAidHVuaW5nIjogeyJzdHJpbmdzIjogWwogICAgICAgIHsiaW5kZXgiOiAxLCAicGl0Y2giOiAiRTQiLCAibWlkaSI6IDY0fSwgeyJpbmRleCI6IDIsICJwaXRjaCI6ICJCMyIsICJtaWRpIjogNTl9LAogICAgICAgIHsiaW5kZXgiOiAzLCAicGl0Y2giOiAiRzMiLCAibWlkaSI6IDU1fSwgeyJpbmRleCI6IDQsICJwaXRjaCI6ICJEMyIsICJtaWRpIjogNTB9LAogICAgICAgIHsiaW5kZXgiOiA1LCAicGl0Y2giOiAiQTIiLCAibWlkaSI6IDQ1fSwgeyJpbmRleCI6IDYsICJwaXRjaCI6ICJFMiIsICJtaWRpIjogNDB9CiAgICAgIF19LAogICAgICAidGVjaG5pcXVlcyI6IFtdLCAibnVtYmVyZWRNYXJrcyI6IFtdLAogICAgICAibWVhc3VyZXMiOiBbCiAgICAgICAgeyJpZCI6ICJtMSIsICJ0aW1lU2lnbmF0dXJlIjogeyJudW1lcmF0b3IiOiA0LCAiZGVub21pbmF0b3IiOiA0fSwgImJhcmxpbmUiOiAic2luZ2xlIiwgInR1cGxldHMiOiBbXSwgImNob3JkU3ltYm9scyI6IFtdLCAibnVtYmVyZWRWb2ljZSI6IHsiZXZlbnRzIjogW10sICJ0dXBsZXRzIjogW119LCAibHlyaWNzIjogW10sICJiZWF0cyI6IFt7ImlkIjogImIxIiwgInRpY2siOiAwLCAia2luZCI6ICJub3RlcyIsICJyaHl0aG0iOiB7ImJhc2UiOiAid2hvbGUiLCAiZG90cyI6IDB9LCAibm90ZXMiOiBbeyJpZCI6ICJuMSIsICJzdHJpbmciOiAxLCAiZnJldCI6IDB9XX1dfSwKICAgICAgICB7ImlkIjogIm0yIiwgInRpbWVTaWduYXR1cmUiOiB7Im51bWVyYXRvciI6IDQsICJkZW5vbWluYXRvciI6IDR9LCAiYmFybGluZSI6ICJzaW5nbGUiLCAidHVwbGV0cyI6IFtdLCAiY2hvcmRTeW1ib2xzIjogW10sICJudW1iZXJlZFZvaWNlIjogeyJldmVudHMiOiBbXSwgInR1cGxldHMiOiBbXX0sICJseXJpY3MiOiBbXSwgImJlYXRzIjogW3siaWQiOiAiYjIiLCAidGljayI6IDAsICJraW5kIjogIm5vdGVzIiwgInJoeXRobSI6IHsiYmFzZSI6ICJ3aG9sZSIsICJkb3RzIjogMH0sICJub3RlcyI6IFt7ImlkIjogIm4yIiwgInN0cmluZyI6IDEsICJmcmV0IjogMX1dfV0sICJqdW1wTWFya3MiOiBbeyJpZCI6ICJqbS1zZWdubyIsICJraW5kIjogInNlZ25vIn1dfSwKICAgICAgICB7ImlkIjogIm0zIiwgInRpbWVTaWduYXR1cmUiOiB7Im51bWVyYXRvciI6IDQsICJkZW5vbWluYXRvciI6IDR9LCAiYmFybGluZSI6ICJzaW5nbGUiLCAidHVwbGV0cyI6IFtdLCAiY2hvcmRTeW1ib2xzIjogW10sICJudW1iZXJlZFZvaWNlIjogeyJldmVudHMiOiBbXSwgInR1cGxldHMiOiBbXX0sICJseXJpY3MiOiBbXSwgImJlYXRzIjogW3siaWQiOiAiYjMiLCAidGljayI6IDAsICJraW5kIjogIm5vdGVzIiwgInJoeXRobSI6IHsiYmFzZSI6ICJ3aG9sZSIsICJkb3RzIjogMH0sICJub3RlcyI6IFt7ImlkIjogIm4zIiwgInN0cmluZyI6IDEsICJmcmV0IjogMn1dfV19LAogICAgICAgIHsiaWQiOiAibTQiLCAidGltZVNpZ25hdHVyZSI6IHsibnVtZXJhdG9yIjogNCwgImRlbm9taW5hdG9yIjogNH0sICJiYXJsaW5lIjogInNpbmdsZSIsICJ0dXBsZXRzIjogW10sICJjaG9yZFN5bWJvbHMiOiBbXSwgIm51bWJlcmVkVm9pY2UiOiB7ImV2ZW50cyI6IFtdLCAidHVwbGV0cyI6IFtdfSwgImx5cmljcyI6IFtdLCAiYmVhdHMiOiBbeyJpZCI6ICJiNCIsICJ0aWNrIjogMCwgImtpbmQiOiAibm90ZXMiLCAicmh5dGhtIjogeyJiYXNlIjogIndob2xlIiwgImRvdHMiOiAwfSwgIm5vdGVzIjogW3siaWQiOiAibjQiLCAic3RyaW5nIjogMSwgImZyZXQiOiAzfV19XSwgImp1bXBNYXJrcyI6IFt7ImlkIjogImptLWV4aXQiLCAia2luZCI6ICJ0b0NvZGEiLCAiY29kYUlkIjogImptLWNvZGEifV19LAogICAgICAgIHsiaWQiOiAibTUiLCAidGltZVNpZ25hdHVyZSI6IHsibnVtZXJhdG9yIjogNCwgImRlbm9taW5hdG9yIjogNH0sICJiYXJsaW5lIjogInNpbmdsZSIsICJ0dXBsZXRzIjogW10sICJjaG9yZFN5bWJvbHMiOiBbXSwgIm51bWJlcmVkVm9pY2UiOiB7ImV2ZW50cyI6IFtdLCAidHVwbGV0cyI6IFtdfSwgImx5cmljcyI6IFtdLCAiYmVhdHMiOiBbeyJpZCI6ICJiNSIsICJ0aWNrIjogMCwgImtpbmQiOiAibm90ZXMiLCAicmh5dGhtIjogeyJiYXNlIjogIndob2xlIiwgImRvdHMiOiAwfSwgIm5vdGVzIjogW3siaWQiOiAibjUiLCAic3RyaW5nIjogMSwgImZyZXQiOiA0fV19XX0sCiAgICAgICAgeyJpZCI6ICJtNiIsICJ0aW1lU2lnbmF0dXJlIjogeyJudW1lcmF0b3IiOiA0LCAiZGVub21pbmF0b3IiOiA0fSwgImJhcmxpbmUiOiAic2luZ2xlIiwgInR1cGxldHMiOiBbXSwgImNob3JkU3ltYm9scyI6IFtdLCAibnVtYmVyZWRWb2ljZSI6IHsiZXZlbnRzIjogW10sICJ0dXBsZXRzIjogW119LCAibHlyaWNzIjogW10sICJiZWF0cyI6IFt7ImlkIjogImI2IiwgInRpY2siOiAwLCAia2luZCI6ICJub3RlcyIsICJyaHl0aG0iOiB7ImJhc2UiOiAid2hvbGUiLCAiZG90cyI6IDB9LCAibm90ZXMiOiBbeyJpZCI6ICJuNiIsICJzdHJpbmciOiAxLCAiZnJldCI6IDV9XX1dLCAianVtcE1hcmtzIjogW3siaWQiOiAiam0tZHMiLCAia2luZCI6ICJkc0FsQ29kYSIsICJzZWdub0lkIjogImptLXNlZ25vIiwgInRvQ29kYUlkIjogImptLWV4aXQifV19LAogICAgICAgIHsiaWQiOiAibTciLCAidGltZVNpZ25hdHVyZSI6IHsibnVtZXJhdG9yIjogNCwgImRlbm9taW5hdG9yIjogNH0sICJiYXJsaW5lIjogInNpbmdsZSIsICJ0dXBsZXRzIjogW10sICJjaG9yZFN5bWJvbHMiOiBbXSwgIm51bWJlcmVkVm9pY2UiOiB7ImV2ZW50cyI6IFtdLCAidHVwbGV0cyI6IFtdfSwgImx5cmljcyI6IFtdLCAiYmVhdHMiOiBbeyJpZCI6ICJiNyIsICJ0aWNrIjogMCwgImtpbmQiOiAibm90ZXMiLCAicmh5dGhtIjogeyJiYXNlIjogIndob2xlIiwgImRvdHMiOiAwfSwgIm5vdGVzIjogW3siaWQiOiAibjciLCAic3RyaW5nIjogMSwgImZyZXQiOiA2fV19XX0sCiAgICAgICAgeyJpZCI6ICJtOCIsICJ0aW1lU2lnbmF0dXJlIjogeyJudW1lcmF0b3IiOiA0LCAiZGVub21pbmF0b3IiOiA0fSwgImJhcmxpbmUiOiAic2luZ2xlIiwgInR1cGxldHMiOiBbXSwgImNob3JkU3ltYm9scyI6IFtdLCAibnVtYmVyZWRWb2ljZSI6IHsiZXZlbnRzIjogW10sICJ0dXBsZXRzIjogW119LCAibHlyaWNzIjogW10sICJiZWF0cyI6IFt7ImlkIjogImI4IiwgInRpY2siOiAwLCAia2luZCI6ICJub3RlcyIsICJyaHl0aG0iOiB7ImJhc2UiOiAid2hvbGUiLCAiZG90cyI6IDB9LCAibm90ZXMiOiBbeyJpZCI6ICJuOCIsICJzdHJpbmciOiAxLCAiZnJldCI6IDd9XX1dLCAianVtcE1hcmtzIjogW3siaWQiOiAiam0tY29kYSIsICJraW5kIjogImNvZGEifV19CiAgICAgIF0KICAgIH1dCiAgfQp9Cg==";
