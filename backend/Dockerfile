# syntax=docker/dockerfile:1
FROM golang:1.27.5-alpine@sha256:8a75a689dd0c842764e6df05ff6d8a06fd2c2824f3668352f747bef28e6b39fa AS builder

RUN apk add --no-cache ca-certificates tzdata git openssh-client

WORKDIR /build

COPY go.mod go.sum ./
ENV GOPRIVATE=github.com/nayanjaiswal1/*
RUN --mount=type=secret,id=kit_deploy_key,required=true \
    echo 'github.com ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl' > /tmp/github_known_hosts && \
    GIT_SSH_COMMAND="ssh -i /run/secrets/kit_deploy_key -o IdentitiesOnly=yes -o UserKnownHostsFile=/tmp/github_known_hosts" \
    GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=url.ssh://git@github.com/nayanjaiswal1/kit.insteadOf \
    GIT_CONFIG_VALUE_0=https://github.com/nayanjaiswal1/kit \
    go mod download

COPY . .
RUN --mount=type=cache,id=gobuild,target=/root/.cache/go-build \
    CGO_ENABLED=0 GOOS=linux GOARCH=amd64 \
    go build -trimpath -ldflags="-s -w" -o /bin/server ./cmd/server \
    && CGO_ENABLED=0 GOOS=linux GOARCH=amd64 \
    go build -trimpath -ldflags="-s -w" -o /bin/coursegen ./cmd/coursegen \
    && CGO_ENABLED=0 GOOS=linux GOARCH=amd64 \
    go build -trimpath -ldflags="-s -w" -o /bin/mf ./cmd/mf

FROM alpine:3.25@sha256:deacde40308b959536d03736c06b3d40e090189155a25fe244ec5c606cf9dc2e

RUN apk add --no-cache ca-certificates tzdata docker-cli poppler-utils && \
    apk upgrade --no-cache libcrypto3 libssl3 busybox sqlite-libs

WORKDIR /app

COPY --from=builder /bin/server /app/server
COPY --from=builder /bin/coursegen /app/coursegen
COPY --from=builder /bin/mf /app/mf

RUN adduser -S -D -H -u 10001 app
USER 10001

EXPOSE 8080

ENTRYPOINT ["/app/server"]
