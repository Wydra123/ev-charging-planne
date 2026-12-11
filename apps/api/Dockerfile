# Build from the repository root (the API needs the workspace lockfile and packages/shared):
#   docker build -f apps/api/Dockerfile -t ev-api .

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
# The port comes from $PORT (Render sets it); 3000 is the default from src/common/config.
EXPOSE 3000
CMD ["node", "--enable-source-maps", "dist/main.js"]
