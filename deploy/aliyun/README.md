# 六线猫 Web · 阿里云发布

目标云主机使用 Docker Engine 28+、支持 `up --wait` 的 Compose v2、Bash、GNU tar 和 `flock`。工作站通过 Workbench 传包，云主机使用仓库 Dockerfile 构建 `linux/amd64` 镜像，服务沿用 `127.0.0.1:3000`。服务器无需 Git 凭证。[阿里云 Docker 安装说明](https://help.aliyun.com/zh/ecs/use-cases/install-and-use-docker)

## 首次上传脚本

在已配置 Workbench 的工作站，从仓库根目录执行。脚本有更新时，重复上传和安装两步。

```bash
lxm_workbench() {
  workbench "$@" --product swas --region cn-beijing \
    --instance-id b3a7d9e4749c43799c40501ab2221c6e --user-name admin
}
lxm_workbench exec --command 'install -d -m 0700 /home/admin/liuxianmao-upload'
lxm_workbench upload --force deploy/aliyun/deploy.sh /home/admin/liuxianmao-upload/
lxm_workbench exec --command 'sudo install -D -m 0755 /home/admin/liuxianmao-upload/deploy.sh /opt/liuxianmao/deploy.sh'
```

## 每次发布

在工作站选择提交并传包。`HEAD` 可换成指定提交或标签。始终用同一个 `sha` 打包和发布，脚本使用传入的完整 SHA 命名镜像。

```bash
set -euo pipefail
sha=$(git rev-parse --verify 'HEAD^{commit}')
archive="$(mktemp -d)/$sha.tar.gz"
git archive --format=tar.gz --output="$archive" "$sha"
lxm_workbench upload --force "$archive" /home/admin/liuxianmao-upload/
echo "$sha"
```

在**目标云主机**执行一条命令，将 `SHA` 的值替换为上一步输出的完整提交号。

```bash
SHA=替换为40位提交号; sudo /opt/liuxianmao/deploy.sh "$SHA" "/home/admin/liuxianmao-upload/$SHA.tar.gz"
```

已有该 SHA 的镜像时直接复用。脚本将该提交的 `compose.yaml` 写入独立发布目录，以固定项目名 `liuxianmao-aliyun` 启动服务并等待容器健康。构建或健康检查失败时命令返回非零。

缺少镜像时，源码包的 Dockerfile 须包含 `ALIYUN_BUILD` 分步构建选项。云主机使用 Buildx 的默认 `docker` 驱动、cgroup v1 的 CPU 和内存及 swap 计数。开始构建需要至少 1120 MiB 可用内存和 810 MiB 空闲 swap。构建进程限用 875 MiB 内存、1580 MiB 内存与 swap 合计、0.85 核 CPU，复用宿主机已有的 swap。

## 回滚

保留旧版的镜像与发布目录。需要恢复时，在目标云主机指定上一健康版本的完整 SHA 执行：

```bash
SHA=替换为旧版40位提交号; sudo docker compose -p liuxianmao-aliyun -f "/opt/liuxianmao/releases/$SHA/compose.yaml" up -d --wait --wait-timeout 90
```

## 公网 HTTPS 入口

ICP 备案已通过。发布目标为阿里云轻量服务器 `b3a7d9e4749c43799c40501ab2221c6e`，公网 IP 为 `182.92.99.144`。官网入口为 `https://www.liuxianmao.com`，宿主机 Nginx 将 HTTPS 请求代理到 `http://127.0.0.1:3000`。

裸域 `liuxianmao.com` 以 HTTP 301 跳转至 `https://www.liuxianmao.com`，保留原请求的路径和查询参数。公网验收使用官网域名，检查首页、`/editor` 刷新、备案号展示和裸域跳转。
