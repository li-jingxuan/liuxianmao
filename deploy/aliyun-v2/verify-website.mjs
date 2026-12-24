import assert from "node:assert/strict";

// 容器内通过 stdin 执行同一份脚本，本地则直接检查公网。拒绝重定向，避免被首页兜底掩盖路由错误。
const origin = process.argv[2] ?? "https://www.liuxianmao.com";
async function check(path, status = 200, method = "GET") {
  const response = await fetch(origin + path, {
    method,
    redirect: "manual",
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(
    response.status,
    status,
    `${path} 返回 ${response.status}，预期 ${status}`,
  );
  const data = await response.text();
  if (method === "GET" && status === 200)
    assert.ok(data.length, `${path} 内容为空`);
  return data;
}

const home = await check("/");
assert.ok(home.includes('href="/editor"'));
assert.ok(home.includes("六线猫编辑器中的《理想》"));
for (const ext of ["js", "css"]) {
  const asset = home.match(
    new RegExp(`(?:src|href)="(/_next/static/[^"?]+\\.${ext})"`),
  );
  assert.ok(asset, `首页缺少 ${ext}`);
  await check(asset[1]);
}
for (const path of [
  "/editor",
  "/guitar-advanced",
  "/docs",
  "/docs/help/getting-started",
  "/docs/api/core",
]) {
  await check(path);
}
const index = JSON.parse(await check("/docs/search-index"));
const sitemap = await check("/sitemap.xml");
assert.ok(index.some((entry) => entry.href === "/docs/api/core"));
for (const { href } of index)
  assert.ok(sitemap.includes(`${href}</loc>`), href);
await check("/technique-test", 404);
// 分别验证可导入的完整原谱与首小节播放计划，防止代理缓存忽略查询参数而混用两种响应。
const sample = JSON.parse(await check("/docs/ideal.lxm"));
assert.equal(sample.score.title, "理想");
assert.ok(sample.score.tracks[0].measures.length > 1);
const preview = JSON.parse(await check("/docs/ideal.lxm?preview=1"));
assert.equal(preview.visits.length, 1);
assert.ok(preview.sounds.length > 0);

// 真实请求触发 sharp 加载。仅检查首页时，macOS 构建缺失 Linux 动态库也会被判为健康。
await check(
  "/_next/image?url=%2Fassets%2Fmarketing%2Fideal%2Feditor-920.webp&w=384&q=75",
);
const manifest = JSON.parse(await check("/assets/chords/manifest.json"));
await check(new URL(manifest.catalogUrl, `${origin}/assets/chords/`).pathname);
await check("/assets/audio/meta-steel-guitar-v1/manifest.json");
const download = await check("/download");
assert.ok(download.includes("《理想》编辑器谱面"));
const links = [
  ...download.matchAll(/href="(\/downloads\/[^"?]+\.(?:dmg|exe))"/g),
];
assert.ok(
  [".dmg", ".exe"].every((ext) => links.some(([, path]) => path.endsWith(ext))),
);
// 安装包由宿主机 Nginx 提供，容器端口上没有下载路由。
if (origin.startsWith("https://")) {
  for (const [, path] of links) await check(path, 200, "HEAD");
}
console.log(
  `${origin} 官网、编辑器、进阶、${index.length} 条文档索引、静态资源和下载入口验证通过`,
);
