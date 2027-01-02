# syntax=docker/dockerfile:1
FROM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS deps

COPY --from=oven/bun:1.3.14-alpine /usr/local/bin/bun /usr/local/bin/bun

WORKDIR /app

RUN apk add --no-cache git openssh-client

COPY package.json bun.lock ./

RUN --mount=type=cache,id=bun-cache,target=/root/.bun/install/cache \
    --mount=type=secret,id=kit_deploy_key,required=true \
    echo 'github.com ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl' > /tmp/github_known_hosts && \
    GIT_SSH_COMMAND="ssh -i /run/secrets/kit_deploy_key -o IdentitiesOnly=yes -o UserKnownHostsFile=/tmp/github_known_hosts" \
    bun install --frozen-lockfile

FROM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS builder

COPY --from=oven/bun:1.3.14-alpine /usr/local/bin/bun /usr/local/bin/bun

WORKDIR /app

COPY --from=deps /app/node_modules ./node_modules
COPY . .

ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_APP_URL
ARG NEXT_PUBLIC_MEDIA_URL
ARG NEXT_PUBLIC_LAB_PROXY_URL
ARG NEXT_PUBLIC_LAB_IDE_PATH_MODE
ARG NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED
ARG NEXT_PUBLIC_GITHUB_OAUTH_ENABLED
ARG NEXT_PUBLIC_LINKEDIN_OAUTH_ENABLED
ARG NEXT_PUBLIC_APP_VERSION
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL \
    NEXT_PUBLIC_MEDIA_URL=$NEXT_PUBLIC_MEDIA_URL \
    NEXT_PUBLIC_LAB_PROXY_URL=$NEXT_PUBLIC_LAB_PROXY_URL \
    NEXT_PUBLIC_LAB_IDE_PATH_MODE=$NEXT_PUBLIC_LAB_IDE_PATH_MODE \
    NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED=$NEXT_PUBLIC_GOOGLE_OAUTH_ENABLED \
    NEXT_PUBLIC_GITHUB_OAUTH_ENABLED=$NEXT_PUBLIC_GITHUB_OAUTH_ENABLED \
    NEXT_PUBLIC_LINKEDIN_OAUTH_ENABLED=$NEXT_PUBLIC_LINKEDIN_OAUTH_ENABLED \
    NEXT_PUBLIC_APP_VERSION=$NEXT_PUBLIC_APP_VERSION

ENV NEXT_TELEMETRY_DISABLED=1
RUN --mount=type=cache,id=next-cache-v2,target=/app/.next/cache \
    bun run build || { echo "bun run build failed; retrying once (font downloads are network-bound)" >&2; sleep 10; bun run build; }

FROM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1

RUN apk upgrade --no-cache libcrypto3 libssl3 busybox && \
    addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs && \
    rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx

COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/public ./public

USER nextjs

EXPOSE 3000

ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

CMD ["node", "server.js"]
