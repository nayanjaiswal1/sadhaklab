#!/usr/bin/env bash
set -euo pipefail

FROM="${1:-}"; TO="${2:-}"
[[ -n "${IMAGE_REGISTRY:-}" && -n "$FROM" && -n "$TO" ]] || { echo "usage: IMAGE_REGISTRY=... $0 <from-tag> <to-tag>" >&2; exit 1; }
[[ "$TO" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "release tag must look like v1.2.3, got '$TO'" >&2; exit 1; }

for img in mindforge-backend mindforge-labproxy mindforge-frontend; do
  docker pull "${IMAGE_REGISTRY}/${img}:${FROM}"
  docker tag "${IMAGE_REGISTRY}/${img}:${FROM}" "${IMAGE_REGISTRY}/${img}:${TO}"
  docker push "${IMAGE_REGISTRY}/${img}:${TO}"
done
echo "Tagged ${FROM} -> ${TO}"
