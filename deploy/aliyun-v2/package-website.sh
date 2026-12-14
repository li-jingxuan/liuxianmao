#!/usr/bin/env bash
set -euo pipefail

# 从同一提交提取依赖和网站，避免本地开发目录中的 .env、旧 .next 或未提交内容混入生产包。
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.."
[[ $(node -p 'process.versions.node.split(".")[0]') == 24 && $(pnpm -v) == 9.15.9 ]] || {
  echo '请使用 Node 24 和 pnpm 9.15.9' >&2
  exit 1
}
revision=$(git rev-parse HEAD)
mkdir -p artifacts/aliyun-v2
output="$PWD/artifacts/aliyun-v2"
workspace=$(mktemp -d "$output/build.XXXXXXXX")
trap 'rm -rf -- "$workspace"' EXIT
git archive "$revision" package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc apps/website packages |
  tar -xf - -C "$workspace"
cd "$workspace"

# 临时工作区同时安装本机构建工具和 Linux x64 glibc 依赖。Next 图片处理需要目标平台的 sharp 和 libvips。
node --input-type=module <<'JS'
import fs from 'node:fs';
const pkg = JSON.parse(fs.readFileSync('package.json'));
pkg.pnpm = { ...pkg.pnpm, supportedArchitectures: {
  os: ['current', 'linux'], cpu: ['current', 'x64'], libc: ['current', 'glibc']
} };
fs.writeFileSync('package.json', JSON.stringify(pkg));
JS
export NEXT_PUBLIC_BASE_PATH='' NEXT_TELEMETRY_DISABLED=1
pnpm --filter . --filter '@liuxianmao/website...' install --frozen-lockfile
pnpm --filter '@liuxianmao/website...' -r run build | grep -v 'dist/_lxm-editor-resource_'

# standalone 保留 monorepo 层级和 pnpm 相对链接。Next 不自动复制 public、静态分块或所有动态读取的 Markdown。
mv apps/website/.next/standalone website
app=website/apps/website
mkdir -p "$app/data"
cp -R apps/website/data/docs "$app/data/"
cp -R apps/website/public "$app/"
cp -R apps/website/.next/static "$app/.next/"
test -s "$app/server.js"
test -s "$app/.next/BUILD_ID"
test -s website/node_modules/.pnpm/sharp@*/node_modules/@img/sharp-linux-x64/lib/sharp-linux-x64.node
test -s website/node_modules/.pnpm/sharp@*/node_modules/@img/sharp-libvips-linux-x64/lib/libvips-cpp.so.*
echo "$revision" > website/REVISION
archive="$output/website-$revision.tar.gz"
# pnpm 的多平台配置还会安装其他 CPU 和 libc 组合。连同它们的软链接一起排除，缩小上传包。
# 禁止写入 macOS 扩展属性，Linux BuildKit 解包软链接时无法恢复 com.apple.provenance。
COPYFILE_DISABLE=1 tar --no-xattrs --exclude='*sharp*darwin-*' --exclude='*sharp*linuxmusl-*' \
  --exclude='*sharp*linux-arm64*' -czf website.tar.gz website
mv website.tar.gz "$archive"
shasum -a 256 "$archive"
