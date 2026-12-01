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
# 用本次提交号标记镜像；首页健康检查通过后才报告部署成功。
IMAGE_TAG="$(git rev-parse --short HEAD)"
export IMAGE_TAG
docker compose -f deploy/aliyun-v2/compose.yaml up -d --build --wait --wait-timeout 90
echo "website 部署成功，分支 ${branch}，版本 $IMAGE_TAG"
