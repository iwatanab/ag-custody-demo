# Custody Lab: one Node process that serves the app and watches the network.
#
#   docker build -t custody-lab .
#   docker run --rm -p 10000:10000 \
#     -e PDS_URL=https://pds.example.com -e DEMO_PASSWORD=... -e ACCESS_CODE=... \
#     custody-lab
#
# Nothing secret is built into the image. Every setting is read from the
# environment when the container starts. See docs/architecture.md for the list.

# ---- build: install everything and compile the app
FROM node:22-bookworm-slim AS build
WORKDIR /app

# Dependencies first, so this layer is reused until package-lock.json changes.
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# Only what the build reads. The storyline and the custom Lexicons are compiled in.
COPY vite.config.ts tsconfig.json ./
COPY src ./src
COPY static ./static
COPY lexicons ./lexicons
COPY demo/demo-plan.txt ./demo/demo-plan.txt
RUN npm run build

# ---- deps: only the packages the built server imports at run time
FROM node:22-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force

# ---- run
FROM node:22-bookworm-slim AS run
WORKDIR /app

# Render sets PORT itself (10000 unless changed). This is the default elsewhere.
ENV NODE_ENV=production \
    PORT=10000

COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/build ./build
# The build is ES modules; Node learns that from package.json.
COPY --chown=node:node package.json ./

# The app writes nothing to disk, so it needs no more than an ordinary user.
USER node
EXPOSE 10000

# For running the image outside Render. Render uses its own health check path.
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 10000) + '/health').then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]

# Exec form, so the stop signal reaches Node and the server can close cleanly.
CMD ["node", "build"]
