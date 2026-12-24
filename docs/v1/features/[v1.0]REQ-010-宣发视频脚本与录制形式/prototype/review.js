// 本地双击即可审片。两个文件共用音画时间轴，切比例时只允许一个播放器出声。
const el = (id) => document.getElementById(id);
const fps = 30,
  total = 90 * fps;
const pad = (n) => String(n).padStart(2, "0");
const tc = (f) =>
  [Math.floor(f / 1800), Math.floor(f / 30) % 60, f % 30].map(pad).join(":");
let video = el("landscape"),
  active = -1,
  stopFrame = null;
const frame = () =>
  Math.min(total, Math.floor(video.currentTime * fps + 0.0001));
const end = (i) => shots[i + 1]?.[0] ?? total;

function seek(f) {
  stopFrame = null;
  video.currentTime = Math.max(0, Math.min(total, f)) / fps;
  draw();
}
function play() {
  video.play().catch((error) => {
    // 快速切镜或切换画幅时 pause 会主动中断上一次 play 请求。
    if (error.name !== "AbortError") el("error").hidden = false;
  });
}
function toggle() {
  stopFrame = null;
  if (!video.paused) return video.pause();
  if (frame() === total) seek(0);
  play();
}
function switchTo(target) {
  if (video === target) return;
  const resume = !video.paused,
    time = video.currentTime;
  video.pause();
  video.hidden = true;
  target.muted = video.muted;
  video = target;
  video.hidden = false;
  video.currentTime = time;
  el("error").hidden = !video.error;
  el("wide").setAttribute("aria-pressed", video === el("landscape"));
  el("tall").setAttribute("aria-pressed", video === el("portrait"));
  if (resume) play();
  draw();
}

// 三段短试听和原速连播都按帧定位。连续播放、拖动、暂停选帧共用同一个更新入口。
function draw() {
  const f = frame();
  if (stopFrame !== null && f >= stopFrame) {
    video.pause();
    return seek(stopFrame);
  }
  el("play").textContent = video.paused ? "▶ 播放" : "Ⅱ 暂停";
  el("clock").textContent = tc(f);
  el("seek").value = f;
  el("head").style.left = `${(f / total) * 100}%`;
  el("seam").textContent = stopFrame === null ? "回看接缝" : "继续连播";
  const index = shots.findLastIndex(([start]) => start <= f);
  if (active === index) return;
  active = index;
  const [start, title, batch, action, cut, voice] = shots[index];
  el("meta").textContent =
    `镜 ${pad(index + 1)} / ${shots.length}　${batch}　${tc(start)} – ${tc(end(index))}`;
  for (const [key, value] of Object.entries({ title, action, cut, voice }))
    el(key).textContent = value;
  el("prev").disabled = index === 0;
  el("next").disabled = index === shots.length - 1;
  for (const id of ["list", "blocks"]) {
    const box = el(id);
    box.querySelector("[aria-current]")?.removeAttribute("aria-current");
    box.children[index].setAttribute("aria-current", "true");
  }
  const list = el("list"),
    row = list.children[index];
  const y = row.getBoundingClientRect().top - list.getBoundingClientRect().top;
  if (y < 0 || y + row.offsetHeight > list.clientHeight)
    list.scrollTop += y - list.clientHeight / 2 + row.offsetHeight / 2;
}
shots.forEach(([start, title], i) => {
  const button = document.createElement("button");
  button.innerHTML = `<span>${pad(i + 1)}</span>${title}<span>${tc(start)}</span>`;
  button.onclick = () => seek(start);
  el("list").append(button);
  const block = document.createElement("div");
  block.style.flex = `${end(i) - start} 0 0`;
  if ([0, 1, 14, 16, 17, 18, 31].includes(i)) block.className = "music";
  if (end(i) - start >= 55) block.textContent = pad(i + 1);
  el("blocks").append(block);
});
for (const [start, length, title] of [
  [0, 10, "听两遍"],
  [10, 23, "拆拍与补音"],
  [33, 16, "试听"],
  [49, 20, "指法、歌词与导出"],
  [69, 15, "平台与开源"],
  [84, 6, "片尾"],
]) {
  const button = document.createElement("button");
  button.textContent = title;
  button.style.width = `${(length / 90) * 100}%`;
  button.onclick = () => seek(start * fps);
  el("chapters").append(button);
}
el("wide").onclick = () => switchTo(el("landscape"));
el("tall").onclick = () => switchTo(el("portrait"));
el("play").onclick = toggle;
el("prev").onclick = () => seek(shots[active - 1][0]);
el("next").onclick = () => seek(shots[active + 1][0]);
el("seek").oninput = (e) => seek(+e.target.value);
el("mute").onclick = () => {
  video.muted = !video.muted;
  el("mute").textContent = video.muted ? "开声" : "静音";
};
el("full").onclick = () => video.requestFullscreen();
el("seam").onclick = () => {
  // 第一镜没有前镜，改看 A/B 接缝。锁定原目标，避免回退 45 帧后按新镜号重新计算终点。
  if (stopFrame !== null) {
    stopFrame = null;
    return draw();
  }
  const cut = shots[active || 1][0];
  seek(cut - 45);
  stopFrame = cut + 45;
  play();
};
for (const player of document.querySelectorAll("video")) {
  player.onclick = toggle;
  player.onerror = () => {
    if (player === video) el("error").hidden = false;
  };
  for (const name of ["pause", "play", "seeked", "ended", "timeupdate"])
    player.addEventListener(name, draw);
}
document.addEventListener("keydown", (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === " ") toggle();
  else if (e.key === "ArrowLeft") el("prev").click();
  else if (e.key === "ArrowRight") el("next").click();
  else if (e.key === "," || e.key === ".") {
    video.pause();
    seek(frame() + (e.key === "," ? -1 : 1));
  } else return;
  e.preventDefault();
});
function tick() {
  if (!video.paused) draw();
  requestAnimationFrame(tick);
}
draw();
tick();
