ARG NODE_IMAGE=node:22-bookworm-slim
FROM ${NODE_IMAGE} AS build
WORKDIR /workspace
ENV NEXT_TELEMETRY_DISABLED=1
ARG NPM_CONFIG_REGISTRY=https://registry.npmjs.org
RUN npm install --global pnpm@9.15.9
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./
COPY apps/website/package.json apps/website/package.json
COPY packages/docs/package.json packages/docs/package.json
COPY packages/eslint-config/package.json packages/eslint-config/package.json
COPY packages/lxm-editor/package.json packages/lxm-editor/package.json
COPY packages/lxm-editor-react/package.json packages/lxm-editor-react/package.json
COPY packages/tsconfig/package.json packages/tsconfig/package.json
RUN pnpm install --frozen-lockfile
COPY apps/website apps/website
COPY packages packages
# Next.js 在构建时把路径前缀写入页面和静态资源链接。飞牛构建默认使用网关前缀，
# 阿里云构建显式传入 --build-arg NEXT_PUBLIC_BASE_PATH=，以便从域名根路径访问。
ARG NEXT_PUBLIC_BASE_PATH=/app/liuxianmao
ENV NEXT_PUBLIC_BASE_PATH=${NEXT_PUBLIC_BASE_PATH}
# 飞牛继续走完整的 pnpm 构建。阿里云先单独编译依赖，让 pnpm 在 Next 启动前退出以释放内存。
ARG ALIYUN_BUILD=0
RUN if [ "$ALIYUN_BUILD" = 1 ]; then \
      CIRCLE_NODE_TOTAL=2 NODE_OPTIONS=--max-old-space-size=1024 pnpm --filter @liuxianmao/website^... build; \
    else pnpm --filter @liuxianmao/website... build; fi
# 直接调用 Next 会跳过 pnpm 的 prebuild，须先运行同一和弦目录生成脚本。
RUN if [ "$ALIYUN_BUILD" = 1 ]; then cd apps/website && node ../../packages/lxm-editor/scripts/generate-chord-catalog.mjs; fi
RUN if [ "$ALIYUN_BUILD" = 1 ]; then cd apps/website && \
      CIRCLE_NODE_TOTAL=2 UV_THREADPOOL_SIZE=2 RAYON_NUM_THREADS=1 NODE_OPTIONS=--max-old-space-size=1056 \
      exec node node_modules/next/dist/bin/next build --webpack; fi

FROM ${NODE_IMAGE} AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /workspace/apps/website/.next/standalone/ ./
COPY --from=build --chown=node:node /workspace/apps/website/.next/static/ ./apps/website/.next/static/
COPY --from=build --chown=node:node /workspace/apps/website/public/ ./apps/website/public/
USER node
CMD ["node", "apps/website/server.js"]
