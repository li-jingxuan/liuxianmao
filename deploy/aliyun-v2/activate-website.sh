#!/usr/bin/env bash
set -euo pipefail

# 由 deploy-website.sh 在服务器的独立发布目录调用。沿用线上互斥锁，禁止两个版本交错切换。
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
exec 9>../.local-website-deploy.lock
flock -n 9 || { echo '已有发布正在进行' >&2; exit 1; }
revision=$1
checksum=$2
[[ $revision =~ ^[0-9a-f]{40}$ && $checksum =~ ^[0-9a-f]{64}$ ]]
printf '%s  website.tar.gz\n' "$checksum" | sha256sum -c -
tag="${revision:0:7}-${checksum:0:12}"
image="liuxianmao-web:$tag"
live=liuxianmao-aliyun-web-1
preview="liuxianmao-preview-$tag"

engine() { sudo -n docker "$@"; }
compose() {
  local version=$1
  shift
  sudo -n env "IMAGE_TAG=$version" docker compose -f compose.yaml "$@"
}
activate() { compose "$1" up -d --no-build --pull never --wait --wait-timeout 90 web; }
current() { engine inspect -f '{{.Config.Image}} {{.Image}} {{.State.Health.Status}}' "$live"; }
image_id() { engine image inspect -f '{{.Id}}' "$1"; }
verify() { engine exec -i "$1" node --input-type=module - http://127.0.0.1:3000 < verify-website.mjs; }

# 只接管已有健康站点，旧标签必须仍指向实际运行的镜像。保留记录供网络中断后手动恢复。
previous=$(current)
read -r old_image old_id health <<< "$previous"
[[ $health == healthy && $old_image == liuxianmao-web:* && $(image_id "$old_image") == "$old_id" ]]
printf '%s\n' "$previous" > previous.txt
[[ $(engine image inspect -f '{{.Os}}/{{.Architecture}}' node:24-bookworm-slim) == linux/amd64 ]]
if engine image inspect "$image" >/dev/null 2>&1; then
  echo "镜像 $image 已存在，停止以保留原版本" >&2
  exit 1
fi
engine build --pull=false --network none --label "org.opencontainers.image.revision=$revision" \
  -f Dockerfile.runtime -t "$image" .
candidate_id=$(image_id "$image")

switching=0
running=0
finish() {
  local code=$?
  if (( switching )); then
    echo "新版未通过验收，尝试恢复 $old_image" >&2
    if [[ $(image_id "$old_image") == "$old_id" ]] && activate "${old_image#*:}" && [[ $(current) == "$previous" ]]; then
      echo '已恢复上一健康版本' >&2
    else
      echo '自动恢复失败，请按 previous.txt 核对镜像与服务状态' >&2
    fi
  fi
  if (( running )); then engine stop "$preview" >/dev/null || true; fi
  exit "$code"
}
trap finish EXIT
trap 'exit 1' HUP INT TERM

# 一次性容器继承正式服务的环境变量，不映射宿主机端口。先实测 Linux 产物，再释放内存进行正式切换。
compose "$tag" run -d --rm --no-deps --pull never --name "$preview" web
running=1
for attempt in {1..30}; do
  if [[ $(engine inspect -f '{{.State.Health.Status}}' "$preview") == healthy ]]; then break; fi
  sleep 1
done
[[ $(engine exec "$preview" cat REVISION) == "$revision" ]]
verify "$preview"
engine stop "$preview" >/dev/null
running=0
[[ $(current) == "$previous" && $(image_id "$image") == "$candidate_id" ]]
switching=1
activate "$tag"
verify "$live"
# 强制访问本机 Nginx，避免公共 DNS 或 CDN 缓存让旧站的结果通过验收。
curl -fsS --resolve www.liuxianmao.com:443:127.0.0.1 --max-time 15 \
  https://www.liuxianmao.com/docs/search-index -o /dev/null
[[ $(current) == "$image $candidate_id healthy" ]]
switching=0
echo "已发布 ${image}，上一版本 $old_image"
