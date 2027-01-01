#!/bin/bash
# Runs in the background after every Write/Edit tool call ("async": true in settings.json).
# Checks file type and runs the appropriate validator so Claude can self-correct.
# One check runs at a time per checkout; edits made meanwhile are checked together in the next run.
# Prints one line of JSON (additionalContext): plain text from a background hook never reaches Claude.

# Line 1: who made the edit (session + subagent, so results go back to them). Line 2: the file.
{ read -r owner; read -r file; } < <(python3 -c "
import sys, json, re
try:
    d = json.loads(sys.stdin.buffer.read())
    owner = '%s-%s' % (d.get('session_id') or 'none', d.get('agent_id') or 'main')
    print(re.sub(r'[^A-Za-z0-9_-]', '_', owner))
    print(((d.get('tool_input') or {}).get('file_path') or '').replace(chr(92), '/'))
except Exception:
    pass
" 2>/dev/null | tr -d '\r')

if [[ -z "$file" ]]; then
  exit 0
fi

# Cap CPU use of local checks (override: MF_CPUS=8). Go honours GOMAXPROCS; bun/tsc are single-process.
export GOMAXPROCS="${MF_CPUS:-2}"

REPO_ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
# pwd -W gives the C:/ form on Git Bash so it matches the tool's Windows path.
WIN_ROOT="$(cd "$REPO_ROOT" && { pwd -W 2>/dev/null || pwd; })"
STATE="${TMPDIR:-/tmp}/post-edit-$(printf '%s' "$REPO_ROOT" | cksum | cut -d' ' -f1)"
QUEUE="$STATE/queue-$owner"
mkdir -p "$QUEUE" || exit 0

# Lock = a file created with O_EXCL that holds the owner's PID; a dead owner's lock is taken over.
# ponytail: two waiters taking over the same dead lock can briefly overlap; use flock if Git Bash ever ships it.
try_lock() {
  (set -C; echo "$$" > "$1") 2>/dev/null && return 0
  local pid
  pid=$(cat "$1" 2>/dev/null)
  [[ -n "$pid" ]] || { sleep 1; pid=$(cat "$1" 2>/dev/null); }
  if [[ -z "$pid" ]] || ! kill -0 "$pid" 2>/dev/null; then rm -f "$1"; fi
  (set -C; echo "$$" > "$1") 2>/dev/null
}
unlock() { [[ "$(cat "$1" 2>/dev/null)" == "$$" ]] && rm -f "$1"; }
queued() { compgen -G "$QUEUE/*.job" >/dev/null; }

# Collapses repeated identical lines (order-preserving) and caps total length —
# a tool that repeats the same warning per package/file shouldn't cost tokens
# once for every repetition.
condense() {
  awk '!seen[$0]++' | head -30
}

# Shows full diagnostics for the edited files only ($1: basenames, one per line); errors elsewhere
# (other WIP files) collapse into one count line so they don't repeat on every edit.
scoped() {
  local out other
  out=$(cat)
  printf '%s\n' "$out" | grep -F "$1" | condense
  other=$(printf '%s\n' "$out" | grep -E '\.(go|tsx?):[0-9]+|\.tsx?\([0-9]+,' | grep -vcF "$1")
  if [[ "$other" -gt 0 ]]; then echo "(+$other diagnostics in other files, not shown)"; fi
}

# Checks every file given as an argument, running each tool once for the whole batch.
check() {
  local f lint hits rc pkgs=() gofiles=() tsfiles=() index=0
  shopt -s nocasematch # Windows drive letters come in either case
  for f in "$@"; do
    case "$f" in
      "$WIN_ROOT"/backend/*.go)
        gofiles+=("${f##*/}"); f="$(dirname "$f")"; pkgs+=(".${f:$((${#WIN_ROOT} + 8))}") ;;
      "$WIN_ROOT"/frontend/*.ts | "$WIN_ROOT"/frontend/*.tsx) tsfiles+=("$f") ;;
    esac
  done
  shopt -u nocasematch
  for f in "$@"; do
    case "$f" in
      */backend/internal/*.go|*/backend/cmd/*.go|*/backend/db/migrations/*.sql|*/frontend/app/*|*/frontend/components/*|*/frontend/lib/*|*/frontend/hooks/*) index=1 ;;
    esac
  done

  if [[ ${#pkgs[@]} -gt 0 ]]; then
    # Vet only the edited packages, not the whole module.
    mapfile -t pkgs < <(printf '%s\n' "${pkgs[@]}" | sort -u)
    (cd "$REPO_ROOT/backend" && go vet -p "$GOMAXPROCS" "${pkgs[@]}" 2>&1) | scoped "$(printf '%s\n' "${gofiles[@]}")"
  fi
  if [[ ${#tsfiles[@]} -gt 0 ]]; then
    (cd "$REPO_ROOT/frontend" && bun x tsc --noEmit 2>&1) | scoped "$(printf '%s\n' "${tsfiles[@]##*/}")"
    # Keep only lines about the edited files (the linter also prints repo-wide config notices),
    # but show everything if it failed without naming one, so a broken linter is not silent.
    lint=$(cd "$REPO_ROOT/frontend" && bun x vp lint --format=unix "${tsfiles[@]}" 2>&1); rc=$?
    hits=$(printf '%s\n' "$lint" | grep -F "$(printf '%s\n' "${tsfiles[@]##*/}")")
    if [[ -n "$hits" ]]; then printf '%s\n' "$hits" | condense
    elif [[ $rc -ne 0 ]]; then printf 'lint failed to run:\n%s\n' "$lint" | condense; fi
  fi
  # Keep docs/index/ (the code map agents read first) in step with routes, files and exports; CI checks it too.
  if [[ $index == 1 ]]; then
    python3 "$REPO_ROOT/scripts/gen-code-index.py" >/dev/null 2>&1 || echo "code index: regeneration failed; run make code-index"
  fi
}

# Queue this edit. Rename last, so a runner never reads a half-written job.
job=$(mktemp "$QUEUE/XXXXXXXX") && printf '%s\n' "$file" > "$job" && mv "$job" "$job.job" || exit 0

trap 'unlock "$STATE/run.lock"; unlock "$QUEUE.lock"' EXIT
all=""
# Re-test after unlocking: an edit queued just before the unlock has no other runner.
while queued && try_lock "$QUEUE.lock"; do
  until try_lock "$STATE/run.lock"; do sleep 1; done
  files=()
  for job in "$QUEUE"/*.job; do
    [[ -f "$job" ]] && files+=("$(cat "$job")") && rm -f "$job"
  done
  if [[ ${#files[@]} -gt 0 ]]; then
    mapfile -t files < <(printf '%s\n' "${files[@]}" | sort -u)
    results=$(check "${files[@]}")
    [[ -n "$results" ]] && all+="Checked: ${files[*]##*/}"$'\n'"$results"$'\n'
  fi
  unlock "$STATE/run.lock"
  unlock "$QUEUE.lock"
done

if [[ -n "$all" ]]; then
  printf '%s' "$all" | python3 -c "
import sys, json
text = sys.stdin.buffer.read().decode('utf-8', 'replace').replace('\r', '')
print(json.dumps({'hookSpecificOutput': {'hookEventName': 'PostToolUse', 'additionalContext':
    'Background post-edit check (may predate your newest edits):\n' + text}}))"
fi
exit 0
