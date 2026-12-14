#!/usr/bin/env bash
set -euo pipefail

# TODO: 正式使用独立部署前，将新版脚本同步至服务器 /opt/liuxianmao/deploy.sh。
# 旧脚本会忽略服务参数，同时更新官网和服务端。
# 兼容原来的 deploy.sh [分支]。单独发布可用 deploy.sh v2.0 website 或 deploy.sh v2.0 server。
usage() {
  echo '用法: deploy.sh [分支] [website|server|all]，默认 main all' >&2
  exit 2
}

(( $# <= 2 )) || usage
branch="${1-main}"
target="${2-all}"
# 只给出服务名时部署 main 的该服务，避免把服务名当作分支并意外全量发布。
if [[ $# == 1 && ( $branch == website || $branch == server || $branch == all ) ]]; then
  target="$branch"
  branch=main
fi
case "$target" in
  website) services=(web) ;;
  server) services=(server) ;;
  all) services=(web server) ;;
  *) usage ;;
esac
[[ -n $branch && $branch != -* ]] || usage

# 两个服务共用一份源码。持锁到构建及健康检查结束，避免另一次发布切换分支。
deploy_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
repo_dir="$deploy_dir/repo"
exec 9>"$deploy_dir/.deploy.lock"
flock -n 9 || { echo '已有部署正在执行，请稍后重试。' >&2; exit 1; }

if [[ -e "$repo_dir/.git" ]]; then
  echo "更新 $branch 分支"
  # 单分支克隆只跟踪上次的分支，先让 Git 拉取本次指定的分支。
  git -C "$repo_dir" remote set-branches origin "$branch"
  git -C "$repo_dir" fetch origin
  git -C "$repo_dir" switch "$branch"
  git -C "$repo_dir" merge --ff-only "refs/remotes/origin/$branch"
else
  echo "首次部署，克隆 $branch 分支"
  git clone --branch "$branch" --single-branch https://github.com/li-jingxuan/liuxianmao.git "$repo_dir"
fi

cd "$repo_dir"
# 明确列出要更新的服务。Compose 会自动启用被点名的 server 所属的 profile。
# --no-deps 限定构建、启动和健康检查的范围，另一服务继续使用之前的镜像和容器。
IMAGE_TAG="$(git rev-parse --short HEAD)"
export IMAGE_TAG
docker compose -f deploy/aliyun-v2/compose.yaml up -d --build --no-deps --wait --wait-timeout 90 "${services[@]}"
echo "部署成功，服务 ${services[*]}，分支 $branch，版本 $IMAGE_TAG"
