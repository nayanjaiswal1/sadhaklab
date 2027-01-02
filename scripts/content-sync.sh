#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

paths=(content lab-images backend/db/fixtures/lab-blocks.generated.sql scripts/cheats)

src="${LMS_CONTENT_LOCAL:-}"
if [[ -z "$src" ]]; then
  tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
  src="$tmp/lms-content"
  if [[ -n "${LMS_CONTENT_KEY_FILE:-}" ]]; then
    url="git@github.com:nayanjaiswal1/lms-content.git"
    export GIT_SSH_COMMAND="ssh -i $LMS_CONTENT_KEY_FILE -o IdentitiesOnly=yes -o UserKnownHostsFile=$PWD/scripts/github_known_hosts"
  else
    url="https://github.com/nayanjaiswal1/lms-content.git"
  fi
  git clone -q --depth 1 --branch "${LMS_CONTENT_REF:-master}" "$url" "$src"
fi

for p in "${paths[@]}"; do
  [[ -e "$src/$p" ]] || { echo "content-sync: $p is missing from the content repo" >&2; exit 1; }
  rm -rf "$p"
  mkdir -p "$(dirname "$p")"
  cp -a "$src/$p" "$p"
done
echo "content-sync: ${paths[*]} from ${LMS_CONTENT_LOCAL:-lms-content@${LMS_CONTENT_REF:-master}}"
