#!/usr/bin/env bash
set -euo pipefail
repo=nayanjaiswal1/sadhaklab
dir="${DEPLOY_DIR:-$HOME/mindforge-deploy}"
exec 9>"$dir.lock"; flock -n 9 || exit 0
api() { curl -fsS --max-time 20 "https://api.github.com/repos/$repo/$1"; }
tag=$(api releases/latest | python3 -c 'import json,sys;print(json.load(sys.stdin)["tag_name"])')
running=$(curl -fsS --max-time 20 "https://${PUBLIC_HOST:-sadhaklab.in}/api/version" | python3 -c 'import json,sys;print(json.load(sys.stdin)["data"]["version"])' || true)
[[ "$tag" != "$running" ]] || exit 0
sha=$(api "commits/$tag" | python3 -c 'import json,sys;print(json.load(sys.stdin)["sha"])')
api "actions/workflows/deploy.yml/runs?head_sha=$sha&status=success" | python3 -c 'import json,sys;sys.exit(0 if json.load(sys.stdin)["total_count"] else 1)' \
  || { echo "release $tag: images not built yet"; exit 0; }
[[ -d "$dir/.git" ]] || git clone -q "https://github.com/$repo.git" "$dir"
git -C "$dir" fetch -q --tags --force && git -C "$dir" checkout -q -f "$tag"
cd "$dir"
bash scripts/check-images.sh "${sha:0:8}" >&2 || { echo "release $tag: images not pullable by k3s (check the ghcr credential in /etc/rancher/k3s/registries.yaml), skipping"; exit 0; }
bash scripts/deploy-ideapad.sh "$tag"
bash scripts/content-release.sh || echo "release $tag: content publish failed, retried by mindforge-content-release.timer"
