#!/usr/bin/env bash
set -euo pipefail

cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.."
version="$(node -p 'require("./apps/desktop/package.json").version')"
dmg="liuxianmao-$version-mac-arm64.dmg"
exe="liuxianmao-$version-win-x64.exe"
installers=apps/desktop/installers

# 保留已有安装包。大小写不敏感的文件系统上，旧的大写文件名也视为冲突。
for name in "$dmg" "$exe"; do
  if [[ -e "$installers/$name" || -L "$installers/$name" ]]; then
    printf '已有安装包，请先移走再打包：%s/%s\n' "$installers" "$name" >&2
    exit 1
  fi
done

# 共用桌面构建流程。打包中间文件留在临时目录，两包成功后才写入 installers。
pnpm --filter '@liuxianmao/desktop...' -r run build
output="$(mktemp -d "${TMPDIR:-/tmp}/desktop-test.XXXXXXXX")"
trap 'rm -rf -- "$output"' EXIT

# macOS 测试包的应用采用 ad hoc 签名，DMG 容器不签名。
# 若 DMG 工具自动下载或解压失败，可用 CUSTOM_DMGBUILD_PATH 指向校验后解包的 dmgbuild。
CSC_IDENTITY_AUTO_DISCOVERY=false env -u CSC_LINK pnpm --filter @liuxianmao/desktop run dist:mac \
  --config.directories.output="$output" --config.artifactName="$dmg" \
  --config.forceCodeSigning=false --config.mac.identity=- \
  --config.mac.hardenedRuntime=false --config.dmg.sign=false

# 在 Apple Silicon 上用原生 NSIS 工具生成 Windows x64 未签名测试包。
env -u CSC_LINK -u WIN_CSC_LINK pnpm --filter @liuxianmao/desktop run dist:win \
  --config.directories.output="$output" --config.artifactName="$exe" \
  --config.forceCodeSigning=false --config.win.signExecutable=false \
  --config.toolsets.nsis=1.2.1 --config.toolsets.winCodeSign=1.1.0

# 只取本次生成的两个测试包。即使构建期间有同名文件写入，也保留先写入的文件。
[[ -s "$output/$dmg" && -s "$output/$exe" ]]
mkdir -p "$installers"
for name in "$dmg" "$exe"; do
  mv -n -- "$output/$name" "$installers/"
  if [[ -e "$output/$name" ]]; then
    printf '已有安装包，已保留：%s/%s\n' "$installers" "$name" >&2
    exit 1
  fi
done
printf '测试包已生成：\n%s/%s\n%s/%s\n' "$installers" "$dmg" "$installers" "$exe"

# Agent 上传提示词（仅在收到明确上传授权后执行）：
# 读取 AGENTS.md 并加载 alibabacloud-workbench-cli 技能，用阿里云实例清单核对实例 ID、地域及 www 域名的 IP。
# 当前实例实测为 cn-beijing，使用已有的 workbench-oauth profile，避免记录凭证。
# workbench --profile workbench-oauth --region cn-beijing exec --product swas --instance-id "<实例 ID>" --command "<核对域名和版本目录的命令>"
# 从 apps/desktop/installers/ 选取本次确认的两份小写文件名的安装包，签名方式以当前测试打包配置为准。
# workbench --profile workbench-oauth --region cn-beijing upload "<本地安装包>" "<全新的远端暂存文件>" --product swas --instance-id "<实例 ID>"
# 在下载路由之外暂存，核对两包的字节数、SHA-256 和 Nginx 读权限后，以同文件系统的 mv -T -n 将目录整体改名至 /opt/liuxianmao/downloads/<版本>/，并验证改名确实发生。
# 版本目录已存在时，仅核验并报告相同制品。有差异时停止，等待确认。
# 从公网 HTTPS 完整下载两份文件，确认 HTTP 200、字节数和 SHA-256 后返回直链。
# 测试包公网 URL：
# https://www.liuxianmao.com/downloads/<版本>/liuxianmao-<版本>-mac-arm64.dmg
# https://www.liuxianmao.com/downloads/<版本>/liuxianmao-<版本>-win-x64.exe
