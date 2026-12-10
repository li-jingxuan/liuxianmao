#!/usr/bin/env bash
set -euo pipefail

# 把脚本放在服务器的部署目录，源码保存在旁边的 repo 子目录。
deploy_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
repo_dir="$deploy_dir/repo"
branch="${1:-main}"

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
# 从仓库根目录执行，让 Compose 读取此处的 .env，且仅向 server 注入指定变量。
# 用本次提交号标记镜像；官网首页和识谱服务的就绪检查都通过后才报告成功。
IMAGE_TAG="$(git rev-parse --short HEAD)"
export IMAGE_TAG
docker compose -f deploy/aliyun-v2/compose.yaml --profile server up -d --build --wait --wait-timeout 90
echo "website 和识谱服务部署成功，分支 ${branch}，版本 $IMAGE_TAG"
