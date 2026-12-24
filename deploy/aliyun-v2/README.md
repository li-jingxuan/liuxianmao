# 阿里云官网和服务端部署

## 选择发布目标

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
