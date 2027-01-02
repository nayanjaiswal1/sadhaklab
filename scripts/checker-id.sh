#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../backend"

list="$(GOOS=linux GOARCH=amd64 CGO_ENABLED=0 go list -deps \
  -f '{{$p := .ImportPath}}{{range .GoFiles}}{{$p}}/{{.}}{{"\n"}}{{end}}{{range .EmbedFiles}}{{$p}}/{{.}}{{"\n"}}{{end}}' \
  ./internal/contentpipeline/verify)"
files="$(tr -d '\r' <<<"$list" | sed -n 's#^github\.com/mindforge/backend/##p' |
  grep -E '^internal/(contentpipeline/verify|labs|labkinds|labbuild|labauthor|labblock)/' | LC_ALL=C sort)" ||
  { echo "checker-id: no verifier sources found" >&2; exit 1; }
mapfile -t sources <<<"$files"
sources+=(cmd/coursegen/blocks.go cmd/coursegen/blocks_verify.go go.mod go.sum)
if [[ "${1:-}" == --list ]]; then
  printf '%s\n' "${sources[@]}"
  exit 0
fi
sums="$(sha256sum "${sources[@]}")"
sha256sum <<<"${sums// \*/  }" | cut -c1-16
