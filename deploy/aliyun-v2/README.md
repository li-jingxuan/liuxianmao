# 阿里云官网和服务端部署

## 仅发布官网（本地构建）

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

## 选择发布目标（服务器拉取源码构建）

请勿与本地打包发布同时执行。首次使用前请先按下方说明更新服务器上的部署脚本。

在服务器运行 `bash /opt/liuxianmao/deploy.sh [分支] [website|server|all]`。省略分支时使用 `main`，省略目标时沿用原有的联合发布行为。

```bash
# 仅更新官网，保留正在运行的服务端
bash /opt/liuxianmao/deploy.sh v2.0 website

# 仅更新服务端，保留正在运行的官网
bash /opt/liuxianmao/deploy.sh v2.0 server

# 一起更新，也可省略 all
bash /opt/liuxianmao/deploy.sh v2.0 all
```

只传 `website` 或 `server` 可单独发布 `main` 上的对应服务。脚本按提交号标记镜像，仅构建、启动并等待所选服务健康。两个服务共用一份源码，同一时间仅允许执行一次发布。先后发布不同版本时，需确保两个版本的接口兼容。

## 首次部署或更换脚本

服务器需要 Bash、Git、`flock`、Docker 和支持 `up --wait` 的 Compose v2。部署用户需要能写入 `/opt/liuxianmao` 并运行 Docker。将本目录合入目标分支，把新版 [deploy.sh](./deploy.sh) 单独复制到 `/opt/liuxianmao/deploy.sh`。**升级前先替换服务器上的旧脚本**，旧版会忽略第二个参数并同时发布两个服务。

脚本首次执行会克隆指定分支到 `/opt/liuxianmao/repo`，以后会切换并快进更新该分支。[Compose](./compose.yaml) 以仓库根目录为构建上下文，共用 [.dockerignore](../../.dockerignore)。

- [官网镜像](./website/Dockerfile) 对应 Compose 服务 `web`，保留原有容器名和回环端口 `3000`。页面和资源从域名根路径提供。单独发布官网无需服务端配置，登录与识谱功能依赖可用的服务端。
- [服务端镜像](./server/Dockerfile) 对应 Compose 服务 `server`，宿主机回环端口为 `3100`，健康检查使用 `/readyz`。首次部署服务端前，按[运行配置](../../docs/v2/features/REQ-v2.0-004-轻量服务器基础框架/README.md)准备进程环境或仓库根目录 `.env`，并预建 `DATA_DIR`（默认 `/var/lib/liuxianmao`），确保容器用户（UID/GID 1000）可写。首次克隆前可通过进程环境提供配置。

## AI 图片识谱配置

识谱模型的基础地址默认是 `https://api2.yoshub.com/v1`。如需切换，在部署仓库根目录 `.env` 或进程环境中设置 `API_BASE_URL`（不含 `/responses`），确认 `API_KEY` 与地址匹配后重新部署 `server`。

启用识谱时，除模型的 `API_KEY` 外，需在服务端环境设置独立的 `RECOGNITION_FINGERPRINT_KEY`。可用 `openssl rand -hex 32` 生成一次并跨重启复用，日内更换会改变当日浏览器指纹摘要。密钥缺失时已登录用户查额、上传返回 503，原有有效链接仍可下载。配置项见[服务端示例](../../apps/server/.env.example)。

首次发布此版本时同步更新官网、服务端和宿主机 [Nginx 配置](./nginx.conf)，确认 `/api/score-recognition/quota` 转发到服务端，查询和上传均保留 Cookie 与 `X-Recognition-Fingerprint`。服务启动自动执行 `0002_recognition_requests` 迁移。验收步骤见 [REQ-v2.0-011](../../docs/v2/features/REQ-v2.0-011-AI图片识谱登录与每日额度/README.md)。

## 官网 API 地址（可选）

[client.ts](../../apps/website/lib/http/client.ts) 生产构建默认走同源的 `/api/...`。如需直连独立 API 域名，在官网构建环境中设置 `NEXT_PUBLIC_API_BASE_URL` 为完整地址（例如 `https://api.liuxianmao.com`），不要追加 `/api`。修改后重新构建官网，页面和静态资源路径保持不变。

跨域时，API 网关需将 OPTIONS 预检和实际请求转给 Koa，保留来源和返回的 CORS 响应头。服务端允许 `https://www.liuxianmao.com` 携带 Cookie 访问。当前登录 Cookie 使用 `Secure` 和 `SameSite=Lax`，请使用与官网同站的 HTTPS 子域。

## 反向代理

已有官网 Nginx 入口可以继续使用。首次配置入口时，参考同目录的 `nginx.conf` 配置宿主机站点，将证书路径换成服务器实际路径，证书须覆盖裸域和 `www`。然后执行 `sudo nginx -t && sudo systemctl reload nginx`。
