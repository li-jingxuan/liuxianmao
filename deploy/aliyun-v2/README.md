# 阿里云 website 部署

## 日常发布（本地构建）

适用于北京轻量服务器上已运行的 `liuxianmao-aliyun-web-1`。本地使用 Node 24、pnpm 9.15.9、Git 和已登录的 Workbench `workbench-oauth` 配置，不需要本地 Docker。在仓库根目录运行以下命令会直接更新生产官网。

```bash
bash deploy/aliyun-v2/deploy-website.sh
```

也可以分步执行。构建从当前 `HEAD` 提取官网和依赖包，**未提交的网站修改不会发布**。本目录的发布脚本与 Compose 配置取自当前工作区。

```bash
# 仅本地打包，输出到 artifacts/aliyun-v2/website-<完整提交号>.tar.gz
bash deploy/aliyun-v2/package-website.sh

# 复用当前提交的包，上传、切换生产版本并验收
bash deploy/aliyun-v2/deploy-website.sh --upload

# 单独检查公网，不触发部署
node deploy/aliyun-v2/verify-website.mjs
```

本地使用锁文件编译 Next.js standalone，补齐静态资源、文档和 Linux x64 的图片处理依赖。脚本核对两个域名和实例 IP 后，通过 Workbench 上传到 `/opt/liuxianmao/aliyun-v2/local-web-<短提交号>-<包摘要前12位>/`，不覆盖已有目录。服务器需有 `flock`、`curl`、`sha256sum`、可通过 `sudo -n` 使用的 Docker 和 Compose v2，以及已缓存的 `node:24-bookworm-slim`（linux/amd64）。

服务器校验 SHA-256 后用 `Dockerfile.runtime` 封装运行镜像。先用一次性容器验证页面、资源和访问开关，再通过同一 Compose 项目的 `web` 服务更新正式容器。切换可能短暂中断访问。现有 Nginx、证书和 `/opt/liuxianmao/downloads/` 保持不变。

## 失败处理与回滚

切换前失败不会替换正式容器。切换期间的容器或本机 Nginx 检查失败会尝试回滚。公网检查在本地单独执行，失败时应先确认生产状态，避免因本地网络问题重复发布。同一包重复上传会停止，重新打包可生成新版本。

每次发布的 `previous.txt` 记录原镜像标签、镜像 ID 和健康状态。手动恢复前，通过 Workbench 进入对应的发布目录，确认线上仍是本次发布的版本，且没有其他部署在进行。保留当前及上一健康镜像。

```bash
set -eu
exec 9>../.local-website-deploy.lock
flock -n 9
read -r image id health < previous.txt
test "$(sudo -n docker image inspect -f '{{.Id}}' "$image")" = "$id"
sudo -n env IMAGE_TAG="${image#*:}" docker compose -f compose.yaml up -d --no-build --pull never --wait --wait-timeout 90 web
sudo -n docker inspect -f '{{.Config.Image}} {{.Image}} {{.State.Health.Status}}' liuxianmao-aliyun-web-1
```

## 备用方案（服务器拉取源码构建）

服务器需要 Git、Docker 和支持 `up --wait` 的 Compose v2。先将本目录合入要部署的分支，再把 `deploy.sh` 单独复制到服务器的部署目录，例如 `/opt/liuxianmao/deploy.sh`。部署用户需要能写入该目录并运行 Docker。不要和本地打包发布同时执行。

在服务器执行脚本，默认部署 `main`，也可以用第一个参数指定分支：

```bash
# 部署 main
bash /opt/liuxianmao/deploy.sh

# 部署 v1.0
bash /opt/liuxianmao/deploy.sh v1.0
```

首次执行会将指定分支克隆到 `/opt/liuxianmao/repo`，以后执行会切换到本次指定的分支并更新。Compose 使用本目录的 `Dockerfile`，以仓库根目录作为构建上下文。镜像使用 Node 24 构建和运行 website，脚本在容器首页健康检查通过后报告成功。

已有官网 Nginx 入口可以继续使用。首次配置入口时，参考同目录的 `nginx.conf` 配置宿主机站点，将证书路径换成服务器实际路径，证书须覆盖裸域和 `www`。然后执行 `sudo nginx -t && sudo systemctl reload nginx`。
