# Build from the repository root (the API needs the workspace lockfile and packages/shared):
#   docker build -f apps/api/Dockerfile -t ev-api .
# Render builds it the same way (render.yaml: dockerContext ".", D-168).

# ---- build: install, compile shared + api, assemble a self-contained production package ----
FROM node:26-alpine AS build
# Node 26 ships without corepack, so install the pnpm version pinned in package.json (D-100).
RUN npm install --global pnpm@12.28.0
WORKDIR /repo

COPY . .
# Only the API and its workspace dependencies; the web app is not needed here.
RUN pnpm install --frozen-lockfile --filter @ev/api...
RUN pnpm --filter @ev/api... build
# Copies apps/api ("files" in its package.json) with production node_modules only;
# @ev/shared is copied in as a regular dependency.
RUN pnpm deploy --filter @ev/api --prod /prod/api

# ---- runtime: production dependencies and compiled code only ----
FROM node:26-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /prod/api .
USER node
# The port comes from $PORT; 3000 is the default from src/common/config (render.yaml sets it too).
EXPOSE 3000
# Liveness only (D-130): a database outage must not mark the container unhealthy. Used by a local
# `docker run` and Docker-based platforms; Render runs its own check on the same path.
# busybox wget ships with alpine, so nothing extra is installed.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -q -O /dev/null "http://127.0.0.1:${PORT:-3000}/api/health/live" || exit 1
# Pending migrations first (D-142): if they fail, the container exits before the server starts and
# the platform keeps the previous one (Render: the deploy fails, the old instance keeps serving).
# On Render's free plan this is the only place for them: it has no pre-deploy command.
# `exec` makes node PID 1, so it receives SIGTERM on stop.
CMD ["sh", "-c", "node --enable-source-maps dist/database/migrate.js && exec node --enable-source-maps dist/main.js"]
