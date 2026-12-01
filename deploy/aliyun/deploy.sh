#!/usr/bin/env bash
set -euo pipefail

if [[ $# != 2 || ! $1 =~ ^[0-9a-f]{40}$ ]]; then
    echo "用法：$0 <完整 Git SHA> <该 SHA 的 git archive 源码包.tar.gz>" >&2
    exit 2
fi
sha=$1
archive=$2
[[ -f $archive && -r $archive ]] || { echo "无法读取源码包：$archive" >&2; exit 2; }

root=/opt/liuxianmao
release="$root/releases/$sha"
image="liuxianmao-web:sha-$sha"
mkdir -p "$release"

# 不同 SHA 共用一个正式服务，同时发布时让后来的命令退出。
exec 9>"$root/.deploy.lock"
flock -n 9 || { echo '已有发布正在执行。' >&2; exit 1; }

# 从同一提交的源码包取 Compose 和 Docker 构建上下文；官网从根路径提供服务。
template=$(tar -xOzf "$archive" deploy/aliyun/compose.yaml)
if [[ $template != *liuxianmao-web:sha-REPLACE_WITH_GIT_SHA* ]]; then
    echo '源码包的 Compose 缺少 SHA 镜像标签占位符。' >&2
    exit 1
fi
if ! docker image inspect "$image" >/dev/null 2>&1; then
    [[ $(tar -xOzf "$archive" Dockerfile) == *'ARG ALIYUN_BUILD=0'* ]] || { echo '源码包缺少阿里云分步构建配方。' >&2; exit 1; }
    awk '/^MemAvailable:/{m=$2} /^SwapFree:/{s=$2} END{exit !(m>=1120*1024 && s>=810*1024)}' /proc/meminfo ||
        { echo '首次构建需要至少 1120 MiB 可用内存及 810 MiB 空闲 swap。' >&2; exit 1; }

    # 云主机使用 cgroup v1。复用专用父组约束实际构建进程，使用宿主机已有的 swap。
    group=liuxianmao-aliyun-build
    mem=/sys/fs/cgroup/memory/$group cpu=/sys/fs/cgroup/cpu/$group
    mkdir -p "$mem" "$cpu"
    echo $((875*1024*1024)) > "$mem/memory.limit_in_bytes"
    echo $((1580*1024*1024)) > "$mem/memory.memsw.limit_in_bytes"
    echo 85 > "$mem/memory.swappiness"
    echo 100000 > "$cpu/cpu.cfs_period_us"
    echo 85000 > "$cpu/cpu.cfs_quota_us"
    echo 256 > "$cpu/cpu.shares"
    ionice -c 2 -n 7 nice -n 12 docker buildx build --builder default --platform linux/amd64 --load \
        --cgroup-parent="/$group" --build-arg ALIYUN_BUILD=1 --build-arg NEXT_PUBLIC_BASE_PATH= \
        --build-arg NODE_IMAGE=public.ecr.aws/docker/library/node:22-bookworm-slim@sha256:d20a7b8b4184bf74fe77499b5460a3d69e582bc733d50287e40c3fe791764851 \
        --tag "$image" - < "$archive"
fi

# 每个 SHA 保留独立配置。完整写入后再替换文件，旧版配置和镜像可直接用于回滚。
printf '%s\n' "${template//REPLACE_WITH_GIT_SHA/$sha}" > "$release/compose.yaml.tmp"
mv "$release/compose.yaml.tmp" "$release/compose.yaml"
docker compose -p liuxianmao-aliyun -f "$release/compose.yaml" \
    up -d --wait --wait-timeout 90
echo "已通过容器健康检查：$sha"
