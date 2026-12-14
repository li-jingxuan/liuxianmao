#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
revision=$(git rev-parse HEAD)
case "${1:-}" in
  '') bash package-website.sh ;;
  --upload) ;; # 分步发布时复用本地已经检查过的同一提交产物，并立即切换生产版本。
  *) echo '用法：deploy-website.sh [--upload]' >&2; exit 2 ;;
esac
archive="../../artifacts/aliyun-v2/website-$revision.tar.gz"
[[ $(tar -xOzf "$archive" website/REVISION) == "$revision" ]] || {
  echo '未找到当前提交对应的官网包，请重新打包' >&2
  exit 1
}
digest() { shasum -a 256 "$1" | cut -d ' ' -f 1; }
checksum=$(digest "$archive")
tag="${revision:0:7}-${checksum:0:12}"
directory="/opt/liuxianmao/aliyun-v2/local-web-$tag"

# 固定使用已配置的轻量实例。核对两个域名，防止选错同地域的另一台服务器。
instance=b3a7d9e4749c43799c40501ab2221c6e
client=(workbench --profile workbench-oauth --region cn-beijing)
target=(--product swas --instance-id "$instance")
remote() { "${client[@]}" exec "${target[@]}" --timeout 480 --command "$1"; }
"${client[@]}" list swas --output json | node --input-type=module -e '
  import {readFileSync} from "node:fs";
  import {resolve4} from "node:dns/promises";
  const server = JSON.parse(readFileSync(0)).instances.find(s => s.instance_id === process.argv[1]);
  if (server?.status !== "Running" || server.region_id !== "cn-beijing") throw Error("目标实例不可用");
  for (const host of ["www.liuxianmao.com", "liuxianmao.com"]) {
    if (!(await resolve4(host)).includes(server.public_ip)) throw Error(`${host} 与目标实例不匹配`);
  }
' "$instance"

# 每次只向全新目录上传，保留原发布记录。先验证控制脚本，再由脚本验证体积较大的官网包。
tools=$(mktemp "${TMPDIR:-/tmp}/website-tools.XXXXXXXX")
trap 'rm -f -- "$tools"' EXIT
COPYFILE_DISABLE=1 tar --no-xattrs -czf "$tools" activate-website.sh verify-website.mjs Dockerfile.runtime compose.yaml
tools_checksum=$(digest "$tools")
echo "发布目录 $directory"
remote "mkdir -m 700 '$directory' && cd '$directory' && test ! -e website.tar.gz && test ! -e tools.tar.gz"
"${client[@]}" upload "$archive" "$directory/website.tar.gz" "${target[@]}"
"${client[@]}" upload "$tools" "$directory/tools.tar.gz" "${target[@]}"
remote "cd '$directory' && echo '$tools_checksum  tools.tar.gz' | sha256sum -c - &&
  tar -xzf tools.tar.gz && bash activate-website.sh '$revision' '$checksum'"
# 外部连通性单独报告，避免本地断网触发远端回滚。
node verify-website.mjs
