# syntax=docker/dockerfile:1

# The result contains no code specific to an architecture, apart from the binaries that better-sqlite3
# ships for all of them: it is built once, without emulation, whatever the target.
FROM --platform=$BUILDPLATFORM node:26-alpine AS build
WORKDIR /repo
ENV CI=true
# Install the pnpm version declared in package.json.
COPY package.json ./
RUN npm install --global "$(node -p "require('./package.json').packageManager")"
# Dependencies are downloaded again only when the lockfile changes.
COPY pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch
COPY . .
RUN pnpm install --offline --frozen-lockfile
RUN pnpm --filter "@smi/api..." --filter @smi/web build
# Self-contained copy of the API with its production dependencies only.
RUN pnpm --filter @smi/api deploy --legacy --prod /out
RUN mkdir /empty

FROM node:26-alpine
WORKDIR /app
ENV NODE_ENV=production \
    HOST=0.0.0.0 \
    PORT=3000 \
    DATA_DIR=/data \
    WEB_DIR=/app/web
COPY --from=build /out ./
COPY --from=build /repo/LICENSE ./
COPY --from=build /repo/apps/web/dist ./web
# A new volume inherits the owner and the mode of this folder. No RUN in this stage: it would need
# emulation for the other architectures.
COPY --from=build --chown=node:node --chmod=700 /empty /data
VOLUME /data
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --start-interval=1s \
  CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT}/api/health`).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "dist/main.js"]
