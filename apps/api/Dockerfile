FROM node:26-alpine AS build
RUN npm install --global pnpm@12.28.0
WORKDIR /repo

COPY . .
RUN pnpm install --frozen-lockfile --filter @ev/api...
RUN pnpm --filter @ev/api... build
RUN pnpm deploy --filter @ev/api --prod /prod/api

FROM node:26-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build --chown=node:node /prod/api .
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -q -O /dev/null "http://127.0.0.1:${PORT:-3000}/api/health/live" || exit 1
CMD ["sh", "-c", "node --enable-source-maps dist/database/migrate.js && exec node --enable-source-maps dist/main.js"]
