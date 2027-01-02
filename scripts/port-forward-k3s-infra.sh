#!/usr/bin/env bash
set -euo pipefail

kubectl port-forward -n mindforge svc/redis 6379:6379 &
kubectl port-forward -n mindforge svc/minio 9000:9000 &
kubectl port-forward -n mindforge svc/labproxy 18081:8081 &
kubectl port-forward -n mindforge-labs svc/piston 2000:2000 &

trap 'kill $(jobs -p)' EXIT
echo "Port-forwarding redis:6379 minio:9000 labproxy(18081->8081) piston:2000 — Ctrl+C to stop."
wait
