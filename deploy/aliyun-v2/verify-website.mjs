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
for (const path of [
  "/technique-test",
  "/docs/ideal.lxm",
  "/docs/ideal.lxm?preview=1",
]) {
  await check(path, 404);
}

// 真实请求触发 sharp 加载。仅检查首页时，macOS 构建缺失 Linux 动态库也会被判为健康。
await check(
  "/_next/image?url=%2Fassets%2Fmarketing%2Feditor-920.webp&w=384&q=75",
);
const manifest = JSON.parse(await check("/assets/chords/manifest.json"));
await check(new URL(manifest.catalogUrl, `${origin}/assets/chords/`).pathname);
await check("/assets/audio/meta-steel-guitar-v1/manifest.json");
const download = await check("/download");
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
