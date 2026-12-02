# 阿里云 website 部署

服务器需要 Git、Docker 和支持 `up --wait` 的 Compose v2。先将本目录合入要部署的分支，再把 `deploy.sh` 单独复制到服务器的 `/opt/liuxianmao/deploy.sh`。部署用户需要能写入该目录并运行 Docker。

在服务器执行脚本，默认部署 `main`，也可以用第一个参数指定分支：

```bash
# 部署 main
bash /opt/liuxianmao/deploy.sh

# 部署 v1.0
bash /opt/liuxianmao/deploy.sh v1.0
```

首次执行会将指定分支克隆到 `/opt/liuxianmao/repo`，以后执行会切换到本次指定的分支并更新。Compose 使用本目录的 `Dockerfile`，以仓库根目录作为构建上下文。镜像使用 Node 24 构建和运行 website，脚本在容器首页健康检查通过后报告成功。

已有官网 Nginx 入口可以继续使用。首次配置入口时，参考同目录的 `nginx.conf` 配置宿主机站点，将证书路径换成服务器实际路径，证书须覆盖裸域和 `www`。然后执行 `sudo nginx -t && sudo systemctl reload nginx`。
