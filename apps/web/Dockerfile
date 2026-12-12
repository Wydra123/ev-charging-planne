# Build from the repository root (the web app needs the workspace lockfile and packages/shared):
#   docker build -f apps/web/Dockerfile --build-arg VITE_API_ORIGIN=https://api.example.com -t ev-web .

# ---- build: install, compile shared + web into static files ----
FROM node:26-alpine AS build
# Node 26 ships without corepack, so install the pnpm version pinned in package.json (D-100).
RUN npm install --global pnpm@12.28.0
WORKDIR /repo

# Vite inlines the API origin into the bundle, so it is a build argument, not a runtime variable (D-111).
ARG VITE_API_ORIGIN
RUN test -n "$VITE_API_ORIGIN" || { echo "Build argument VITE_API_ORIGIN is required" >&2; exit 1; }

COPY . .
# Only the web app and its workspace dependencies; the API is not needed here.
RUN pnpm install --frozen-lockfile --filter @ev/web...
RUN pnpm --filter @ev/web... build

# ---- runtime: static files served by nginx, without root ----
FROM nginxinc/nginx-unprivileged:alpine AS runtime
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
# The unprivileged image listens on 8080 instead of 80.
EXPOSE 8080
