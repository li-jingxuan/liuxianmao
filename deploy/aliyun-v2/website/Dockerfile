# 使用基于 Debian Bookworm 的 Node.js 24 精简镜像构建和运行网站。
FROM node:24-bookworm-slim
# 将 /home/node 设为工作目录，后续构建命令和网站启动命令都在这里执行。
WORKDIR /home/node
# 让 Next.js 监听容器的所有 IPv4 网卡，并关闭匿名遥测。
ENV HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
# 全局安装项目指定的 pnpm 版本，供后续安装依赖和构建使用。
RUN npm install --global pnpm@9.15.9

# 仅复制官网、共享编辑器与工作区配置，服务端和桌面端源码变化不影响官网镜像缓存。
COPY --chown=node:node package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc turbo.json ./
COPY --chown=node:node apps/website/ apps/website/
COPY --chown=node:node packages/ packages/
# 切换到普通用户 node，由它执行后续构建命令并启动网站。
USER node
# 按锁文件为仓库根包、website 及其依赖的工作区包安装依赖。
RUN pnpm --filter . --filter @liuxianmao/website... install --frozen-lockfile
# 调用根目录的 build 脚本，由 Turbo 先构建依赖包，再构建 website。
RUN pnpm run build --filter=@liuxianmao/website

# 入口从自身所在目录读取 .next 和 public，把它放回网站目录即可复用原有资源。
RUN cp apps/website/.next/standalone/apps/website/server.js apps/website/server.js
# 声明网站使用容器内的 3000 端口，宿主机的端口映射由 Compose 配置。
EXPOSE 3000
# 容器启动时，用 Node.js 执行网站的生产服务入口。
CMD ["node", "apps/website/server.js"]
