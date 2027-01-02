#!/usr/bin/env bash
set -euo pipefail
scripts="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

fail=0
expect() {
  if grep -qxF -- "$2" <<<"$3"; then echo "ok: $1"; else echo "FAIL: $1: want '$2', got: $3" >&2; fail=1; fi
}

mkdir "$tmp/bin"

export FAKE="$tmp/fake" FAKE_LOG="$tmp/docker.log"
cat >"$tmp/bin/docker" <<'SH'
#!/usr/bin/env bash
echo "$*" >>"$FAKE_LOG"
key() { local k="${1//\//_}"; echo "${k//:/_}"; }
resolve() { if [[ "$1" == sha256:* ]]; then echo "$1"; else cat "$FAKE/tags/$(key "$1")" 2>/dev/null; fi; }
have() { [[ -n "$1" && -f "$FAKE/local/$(key "$1")" ]]; }
case "$1" in
  tag)
    id="$(resolve "$2")"
    have "$id" || exit 1
    echo "$id" >"$FAKE/tags/$(key "$3")"
    ;;
  image)
    ref="${*: -1}"
    id="$(resolve "$ref")"
    have "$id" || exit 1
    [[ "$*" != *RootFS* ]] || echo "[\"layer-$id\"]"
    ;;
  build)
    n="$(($(cat "$FAKE/count" 2>/dev/null || echo 0) + 1))"
    echo "$n" >"$FAKE/count"
    while [[ $# -gt 0 && "$1" != -t ]]; do shift; done
    touch "$FAKE/local/$(key "sha256:built$n")"
    echo "sha256:built$n" >"$FAKE/tags/$(key "$2")"
    echo "sha256:built$n"
    ;;
  push) [[ -n "${FAKE_PUSH_LOST:-}" ]] || cp "$FAKE/tags/$(key "$2")" "$FAKE/registry/$(key "$2")" ;;
  pull)
    id="$(cat "$FAKE/registry/$(key "${*: -1}")")" || exit 1
    touch "$FAKE/local/$(key "$id")"
    echo "$id" >"$FAKE/tags/$(key "${*: -1}")"
    ;;
  manifest)
    if [[ -n "${FAKE_REGISTRY_DOWN:-}" ]]; then echo "failed to configure transport: error pinging v2 registry" >&2; exit 1; fi
    id="$(cat "$FAKE/registry/$(key "${*: -1}")" 2>/dev/null)" || { echo "no such manifest: ${*: -1}" >&2; exit 1; }
    printf '{"config":{"digest":"%s"}}\n' "$id"
    ;;
esac
SH
chmod +x "$tmp/bin/docker"
PATH="$tmp/bin:$PATH"

repo="$tmp/project"
mkdir -p "$repo/scripts"
cd "$repo"
git init -q .
git config user.name test
git config user.email test@example.invalid
cp "$scripts/push-lab-images.sh" "$scripts/ci-lab-runtime.sh" "$scripts/lib-lab-images.sh" scripts/
python3 - scripts/lib-lab-images.sh <<'PY'
import re, sys
path = sys.argv[1]
specs = ''.join('  "lab-images/%s/Dockerfile|mindforge/%s:1|lab-images/%s"\n' % (d, n, d)
                for d, n in (('v', 'verified'), ('u', 'unlisted'), ('d', 'lab-debug')))
text, found = re.subn(r'LAB_IMAGE_SPECS=\(\n.*?\n\)', lambda m: 'LAB_IMAGE_SPECS=(\n' + specs + ')', open(path).read(), flags=re.S)
assert found == 1
open(path, 'w').write(text)
PY
cat >scripts/import-lab-artifacts.sh <<'SH'
for cache; do [[ "$cache" == --assemble-only ]] && break; last="$cache"; done
[[ -f "$last/complete-$LAB_IMAGE" ]]
SH
write() {
  mkdir -p "$(dirname "$1")"
  printf '%s\n' "$2" >"$1"
}
write lab-images/v/Dockerfile 'FROM base'
write lab-images/u/Dockerfile $'FROM base AS build\nCOPY --from=build /out /out\nCOPY --chown=1:1 tool.sh /usr/bin/'
write lab-images/u/tool.sh v1
write lab-images/d/Dockerfile 'FROM base'
write content/bundles/x/a.md a
git add -A && git commit -qm base

export REGISTRY=registry.test LAB_IMAGE_STATE_DIR="$tmp/image-state"
record="$tmp/record"
key() { local k="${1//\//_}"; echo "${k//:/_}"; }
reset_docker() {
  rm -rf "$FAKE" "$LAB_IMAGE_STATE_DIR"
  mkdir -p "$FAKE/local" "$FAKE/tags" "$FAKE/registry"
  : >"$FAKE_LOG"
}
serve() { echo "$2" >"$FAKE/registry/$(key "registry.test/$1")"; }
served() { cat "$FAKE/registry/$(key "registry.test/$1")" 2>/dev/null || true; }
local_image() { touch "$FAKE/local/$(key "$1")"; }
is() { if [[ "$2" == "$3" ]]; then echo "ok: $1"; else echo "FAIL: $1: want '$2', got '$3'" >&2; fail=1; fi; }
push() { if bash scripts/push-lab-images.sh "$@" >"$tmp/push.log" 2>&1; then echo pushed; else echo refused; fi; }
vpush() { VERIFIED_IMAGES_FILE="$record" push; }
resolve_id() { bash -c 'set -euo pipefail; . scripts/lib-lab-images.sh; lab_image_resolve "$1"' _ "$1" 2>/dev/null; }
record_of() {
  {
    bash -c '. scripts/lib-lab-images.sh; lab_record_header'
    printf '%s %s\n' "$@"
  } >"$record"
}
builds() { grep -c '^build ' "$FAKE_LOG" || true; }

reset_docker
first="$(resolve_id mindforge/unlisted:1)"
is "resolve: unchanged inputs reuse the build" "$first 1" "$(resolve_id mindforge/unlisted:1) $(builds)"
write lab-images/u/unrelated x
is "resolve: a context file the image does not copy changes nothing" "$first" "$(resolve_id mindforge/unlisted:1)"
write lab-images/u/tool.sh v2
if [[ "$(resolve_id mindforge/unlisted:1)" != "$first" ]]; then echo "ok: resolve: a changed COPY source builds"; else
  echo "FAIL: resolve: a changed COPY source was not rebuilt" >&2
  fail=1
fi
git checkout -q lab-images/u/tool.sh && rm lab-images/u/unrelated

reset_docker
for default in "" localhost:5000 127.0.0.1:5000; do
  is "push: no record, registry '${default:-default}' is refused" "refused 0" "$(REGISTRY="$default" push) $(grep -c '^push ' "$FAKE_LOG" || true)"
done
serve mindforge/verified:1 sha256:live
is "bootstrap: succeeds" pushed "$(push --bootstrap)"
is "bootstrap: never overwrites a served tag" sha256:live "$(served mindforge/verified:1)"
if [[ -n "$(served mindforge/unlisted:1)" && -n "$(served mindforge/lab-debug:1)" ]]; then echo "ok: bootstrap: pushes the missing tags"; else
  echo "FAIL: bootstrap left a tag missing" >&2
  fail=1
fi
reset_docker
is "bootstrap: an unreadable registry is not an empty one" "refused 0" "$(FAKE_REGISTRY_DOWN=1 push --bootstrap) $(grep -c '^push ' "$FAKE_LOG" || true)"

reset_docker
local_image sha256:good
local_image sha256:debug
record_of mindforge/verified:1 sha256:good mindforge/lab-debug:1 sha256:debug
serve mindforge/unlisted:1 sha256:old
is "push: verified ids are pushed" pushed "$(vpush)"
is "push: the registry serves the recorded id" sha256:good "$(served mindforge/verified:1)"
is "push: a recorded image is never built" 0 "$(builds)"
is "unlisted: a tag served before tracking is kept" sha256:old "$(served mindforge/unlisted:1)"
is "unlisted: unchanged inputs keep it" "pushed sha256:old 0" "$(vpush) $(served mindforge/unlisted:1) $(builds)"
write lab-images/u/unrelated x
git add -A && git commit -qm unrelated
record_of mindforge/verified:1 sha256:good mindforge/lab-debug:1 sha256:debug
is "unlisted: an unrelated context file keeps it" "pushed sha256:old 0" "$(vpush) $(served mindforge/unlisted:1) $(builds)"
write lab-images/u/tool.sh v2
git commit -qam tool
record_of mindforge/verified:1 sha256:good mindforge/lab-debug:1 sha256:debug
is "unlisted: changed inputs rebuild and push it" "pushed sha256:built1" "$(vpush) $(served mindforge/unlisted:1)"

rm "$FAKE/local/$(key sha256:good)"
is "push: pruned local image is fine while the registry serves the id" pushed "$(vpush)"
rm "$FAKE/local/$(key sha256:good)"
serve mindforge/verified:1 sha256:other
is "push: pruned local image the registry lacks is refused" refused "$(vpush)"
local_image sha256:good
is "push: a registry that serves another id after the push is refused" refused "$(FAKE_PUSH_LOST=1 vpush)"
write content/bundles/x/a.md b
is "push: a record of other bundle content is refused" refused "$(vpush)"
write content/bundles/x/a.md a
record_of mindforge/verified:1 sha256:good
write lab-images/v/Dockerfile 'FROM other'
is "push: a record of another lab-images tree is refused" refused "$(vpush)"
is "push: a record plus a flag is refused" refused "$(VERIFIED_IMAGES_FILE="$record" push --unverified)"

reset_docker
runtime() { VERIFIED_IMAGES_FILE="$record" LAB_VERIFY_CACHE="$tmp/lab-cache" bash scripts/ci-lab-runtime.sh "$@" 2>/dev/null; }
rm -f "$record"
out="$(runtime)"
expect "lab runtime: no record forces bundle verify" bundles_stale=true "$out"
expect "lab runtime: an incomplete cache forces lab verify" labs_missing=true "$out"
debug="$(resolve_id mindforge/lab-debug:1)"
verified="$(resolve_id mindforge/verified:1)"
touch "$tmp/lab-cache/complete-$debug"
record_of mindforge/verified:1 "$verified" mindforge/lab-debug:1 "$debug"
out="$(runtime)"
expect "lab runtime: a current record needs no bundle verify" bundles_stale=false "$out"
expect "lab runtime: a complete cache needs no lab verify" labs_missing=false "$out"
is "lab runtime: recorded prints the lab-debug id" "$debug" "$(runtime recorded)"
record_of mindforge/verified:1 sha256:older mindforge/lab-debug:1 "$debug"
expect "lab runtime: a recorded id that is not the current build forces bundle verify" bundles_stale=true "$(runtime)"
is "lab runtime: recorded refuses an image nothing can push" refused "$(runtime recorded >/dev/null && echo accepted || echo refused)"
echo "# lab-images 0000 content 0000" >"$record"
is "lab runtime: recorded refuses a stale record" refused "$(runtime recorded >/dev/null && echo accepted || echo refused)"

mkdir -p "$tmp/importer/scripts" "$tmp/importer/backend" "$tmp/cache"
cp "$scripts/import-lab-artifacts.sh" "$tmp/importer/scripts/"
echo 'echo 0123456789abcdef' >"$tmp/importer/scripts/checker-id.sh"
printf '#!/usr/bin/env bash\necho "$*" >>"$FAKE_LOG"\n' >"$tmp/bin/go"
printf '#!/usr/bin/env bash\necho runtime-id\n' >"$tmp/bin/docker"
chmod +x "$tmp/bin/go"
assemble() {
  : >"$FAKE_LOG"
  LAB_IMAGE=img bash "$tmp/importer/scripts/import-lab-artifacts.sh" --target local --from-cache "$tmp/cache" "$@" "$tmp/labset" >/dev/null 2>&1 || true
  cat "$FAKE_LOG"
}
gate="$(assemble --assemble-only)"
is "import: assemble-only never prunes" "1 0" "$(grep -c -- --cached-only <<<"$gate") $(grep -c -- --prune <<<"$gate" || true)"
is "import: a real import prunes" 1 "$(assemble | grep -c -- --prune || true)"

mkdir -p "$tmp/cr/scripts" "$tmp/crbin" "$tmp/crstate"
cp "$scripts/content-release.sh" "$tmp/cr/scripts/"
printf '#!/usr/bin/env bash\ncase "$1" in describe) echo v1.0.0;; ls-remote) printf "%%s\\trefs/heads/master\\n" "$CR_HEAD";; esac\n' >"$tmp/crbin/git"
printf '#!/usr/bin/env bash\necho "{\\"data\\":{\\"version\\":\\"$CR_RUNNING\\"}}"\n' >"$tmp/crbin/curl"
printf '#!/usr/bin/env bash\necho "$1:${DRY_RUN:-0}" >>"$CR_LOG"\n' >"$tmp/crbin/hook"
chmod +x "$tmp/crbin/hook" "$tmp/crbin/git" "$tmp/crbin/curl"
echo key >"$tmp/cr.key"
crun() {
  : >"$tmp/cr.log"
  PATH="$tmp/crbin:$PATH" CR_LOG="$tmp/cr.log" CR_RUNNING="$1" CR_HEAD="$2" STATE_DIR="$tmp/crstate" LMS_CONTENT_KEY_FILE="$tmp/cr.key" KUBECTL=true \
    SYNC_CMD="$tmp/crbin/hook sync" PUBLISH_CMD="$tmp/crbin/hook publish" DRIFT_CMD="$tmp/crbin/hook drift" \
    bash "$tmp/cr/scripts/content-release.sh" >/dev/null 2>&1 || echo failed >>"$tmp/cr.log"
  tr '\n' ' ' <"$tmp/cr.log"
}
is "content-release: off until enabled" "" "$(crun v1.0.0 aaa)"
touch "$tmp/crstate/content-publish.enabled"
is "content-release: a release that is not running yet is skipped" "" "$(crun v0.9.0 aaa)"
is "content-release: rehearsal, then publish, then drift" "sync:0 publish:1 publish:0 drift:0 " "$(crun v1.0.0 aaa)"
is "content-release: already published is a no-op" "" "$(crun v1.0.0 aaa)"
is "content-release: new content head publishes again" "sync:0 publish:1 publish:0 drift:0 " "$(crun v1.0.0 bbb)"

mkdir -p "$tmp/cpubin" "$tmp/cg/kubepods.slice/kubepods-podaa_1.slice" "$tmp/cg/kubepods/podbb-2"
cat >"$tmp/cpubin/kubectl" <<'SH'
#!/usr/bin/env bash
case "$*" in *"get svc"*) echo 10.0.0.1 ;; *"-n mindforge get pods"*) printf 'backend-x aa-1\npostgres-0 bb-2\n' ;; esac
SH
cat >"$tmp/cpubin/curl" <<'SH'
#!/usr/bin/env bash
for d in kubepods.slice/kubepods-podaa_1.slice:20000 kubepods/podbb-2:5000; do
  f="$CGROUP_ROOT/${d%:*}/cpu.stat"
  echo "usage_usec $(($(awk '{print $2}' "$f") + ${d#*:}))" >"$f.new" && mv "$f.new" "$f"
done
for _ in $(seq "$REQUESTS"); do echo "$FAKE_CODE"; done
SH
cat >"$tmp/cpubin/perf" <<'SH'
#!/usr/bin/env bash
while [[ "$1" != -o ]]; do shift; done
printf '4000000,,instructions,kubepods/podbb-2,1,100.00,,\n2000000,,cycles,kubepods/podbb-2,1,100.00,,\n' >"$2"
shift 3
"$@"
SH
chmod +x "$tmp/cpubin/"*
echo "usage_usec 100" >"$tmp/cg/kubepods.slice/kubepods-podaa_1.slice/cpu.stat"
echo "usage_usec 100" >"$tmp/cg/kubepods/podbb-2/cpu.stat"
cpurun() { PATH="$tmp/cpubin:$PATH" CGROUP_ROOT="$tmp/cg" NAMESPACES=mindforge REQUESTS=10 PAUSE=0 FAKE_CODE="$1" bash "$scripts/cpu-per-request.sh" 2>&1 && echo "exit 0" || echo "exit 1"; }
out="$(cpurun 200)"
expect "cpu-per-request: systemd cgroup, no counters" "| mindforge/backend-x | 2.00 | n/a | n/a | n/a |" "$out"
expect "cpu-per-request: cgroupfs cgroup with counters" "| mindforge/postgres-0 | 0.50 | 400000 | 200000 | 2.00 |" "$out"
expect "cpu-per-request: endpoint heading" "## frontend /healthz" "$out"
expect "cpu-per-request: all requests answered" "exit 0" "$out"
expect "cpu-per-request: refused requests fail the run" "exit 1" "$(cpurun 429)"

mkdir "$tmp/ghbin"
cat >"$tmp/ghbin/gh" <<'SH'
#!/usr/bin/env bash
if [[ "$*" == *"--method DELETE"* ]]; then echo "${*: -1}" >>"$GH_LOG"; exit "${FAKE_DELETE_EXIT:-0}"; fi
printf '%s\t2026-01-%s\t%s\n' 1 01 "aaaa1111 v0.1.0" 2 02 bbbb2222 3 03 latest 4 04 "" 5 05 cccc3333 6 06 dddd4444 7 07 eeee5555
SH
chmod +x "$tmp/ghbin/gh"
export GH_LOG="$tmp/gh.log"
prune() { : >"$GH_LOG"; PATH="$tmp/ghbin:$PATH" PACKAGE_OWNER=me bash "$scripts/prune-ghcr.sh" "$@" 2>&1 && echo "exit 0" || echo "exit 1"; }
out="$(prune app)"
expect "prune-ghcr: lists the oldest sha image only" "would delete app:bbbb2222 exit 0" "$(tr '\n' ' ' <<<"$out" | sed 's/ $//')"
expect "prune-ghcr: a listing deletes nothing" "0" "$(wc -l <"$GH_LOG" | tr -d ' ')"
expect "prune-ghcr: --apply reports the image" "deleted app:bbbb2222" "$(prune --apply app)"
expect "prune-ghcr: --apply deletes that version only" "/users/me/packages/container/app/versions/2" "$(cat "$GH_LOG")"
expect "prune-ghcr: a refused delete fails the run" "exit 1" "$(FAKE_DELETE_EXIT=1 prune --apply app)"

mkdir "$tmp/k8sbin" "$tmp/dumps"
cat >"$tmp/k8sbin/kubectl" <<'SH'
#!/usr/bin/env bash
input=""
case "$*" in *"exec -i"*) input="$(cat)" ;; esac
echo "$*" >>"$KUBE_LOG"
case "$*" in
  *current_database*) [[ "$*" == *pg_size* ]] && echo "10 MB" || echo mindforge ;;
  *"config current-context"*) echo test ;;
  *--single-transaction*) [[ -n "${FAKE_LOAD_FAIL:-}" ]] && exit 1; [[ "$input" == *"SELECT 'loaded '"* ]] && echo "loaded true" ;;
  *jsonpath*) echo 2 ;;
  *pg_dump*) printf -- '-- PostgreSQL database dump complete\n' | gzip ;;
  *erased-ids*) printf '{"msg":"a log line"}\n00000000-0000-0000-0000-000000000001\n' ;;
  *reerase*) echo "reerased $input" >>"$KUBE_LOG" ;;
  *kept=*) echo "switched" >>"$KUBE_LOG" ;;
esac
exit 0
SH
chmod +x "$tmp/k8sbin/kubectl"
export KUBE_LOG="$tmp/kube.log"
printf -- 'CREATE TABLE t ();\n-- PostgreSQL database dump complete\n' | gzip >"$tmp/dumps/pg-20260101-000000.sql.gz"
printf -- 'CREATE TABLE t ();\n' | gzip >"$tmp/cut.sql.gz"
restore() {
  : >"$KUBE_LOG"
  PATH="$tmp/k8sbin:$PATH" BACKUP_DIR="$tmp/dumps" bash "$scripts/restore-k8s.sh" "$@" 2>&1 && echo "exit 0" || echo "exit 1"
}
steps() { grep -oE 'single-transaction|scale deployment/[a-z]+ --replicas=[0-9]|pg_dump|switched|reerased 00000000-0000-0000-0000-000000000001' "$KUBE_LOG" | sed 's/scale deployment.//; s/ --replicas=/:/' | uniq | tr '\n' ' '; }
expect "restore-k8s: needs a namespace and a dump" "exit 1" "$(restore latest <<<"")"
expect "restore-k8s: a wrong confirmation stops it" "[restore] not confirmed; nothing was changed." "$(restore mindforge latest <<<"yes")"
expect "restore-k8s: nothing ran without the confirmation" "" "$(restore mindforge latest <<<"yes" >/dev/null; steps)"
expect "restore-k8s: a cut-off dump is refused" "[restore] $tmp/cut.sql.gz is cut off: pg_dump's last line is missing." "$(restore mindforge "$tmp/cut.sql.gz" <<<"mindforge/mindforge")"
expect "restore-k8s: a dump that does not load stops nothing" "single-transaction " "$(FAKE_LOAD_FAIL=1 restore mindforge latest <<<"mindforge/mindforge" >/dev/null; steps)"
expect "restore-k8s: load, stop, dump, switch, erase again, start" \
  "single-transaction labproxy:0 frontend:0 backend:0 pg_dump switched backend:2 reerased 00000000-0000-0000-0000-000000000001 frontend:2 labproxy:2 " \
  "$(restore mindforge latest <<<"mindforge/mindforge" >/dev/null; steps)"
expect "restore-k8s: the restored dump is not pruned" "pg-20260101-000000.sql.gz" "$(ls "$tmp/dumps")"

exit "$fail"
