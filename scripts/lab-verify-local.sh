#!/usr/bin/env bash
set -uo pipefail
root="$(git rev-parse --show-toplevel)"
out="${LAB_VERIFY_OUT:-/tmp/lab-verify-out}"
log="$out/verify.log"
rm -rf "$out"; mkdir -p "$out"

recipes=()
for r in "$@"; do recipes+=("$(realpath "$r")"); done
if [ ${#recipes[@]} -eq 0 ]; then
  mapfile -t recipes < <(ls "$root"/content/bundles/*/labs/*/recipe.yaml)
fi

(cd "$root/backend" && go run ./cmd/coursegen blocks verify --parallel "${LAB_VERIFY_PARALLEL:-2}" \
  --out "$out/render" "${recipes[@]}") 2>&1 | sed "s/\x1b\[[0-9;]*m//g" | tee "$log" | grep -E "^== |=> "

echo; echo "=== failures ==="
awk "/^== /{r=\$2} /FAIL|stderr|should/{print r \": \" \$0}" "$log" | grep -v "=> PASS" | sort -u
grep -q "=> PASS" "$log" || { echo "no recipe was verified: see $log"; exit 1; }
grep -q "=> FAIL" "$log" && { echo "rendered variants: $out/render  full log: $log"; exit 1; }
echo "all recipes verified"
