FROM node:24-bookworm-slim AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --no-audit --no-fund

FROM deps AS builder
ENV NEXT_TELEMETRY_DISABLED=1 NEXT_PUBLIC_HOSTED=1
COPY apps/web apps/web
COPY packages packages
RUN npm run build

FROM deps AS runtime
RUN npm prune --omit=dev --no-audit --no-fund
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
COPY packages packages
USER node

FROM runtime AS web
ARG RG_TAG
LABEL org.opencontainers.image.version=$RG_TAG
COPY --from=builder --chown=node:node /app/apps/web apps/web
CMD ["node","node_modules/next/dist/bin/next","start","apps/web","-H","0.0.0.0"]

FROM python:3.14-slim-bookworm AS forecast
WORKDIR /app
COPY services/ai/forecast.txt ./
RUN python -m venv .venv && .venv/bin/pip install --only-binary=:all: --no-cache-dir -r forecast.txt

FROM runtime AS api
ARG RG_TAG
LABEL org.opencontainers.image.version=$RG_TAG
COPY --from=forecast /usr/local/ /usr/local/
COPY --from=forecast /app/.venv .venv
COPY services services
COPY apps/api apps/api
COPY database database
COPY scripts scripts
ENV RG_DEPLOYMENT=production OPENBLAS_NUM_THREADS=1
RUN .venv/bin/python -B -c "import sklearn" && node --version
CMD ["node","apps/api/index.js"]
