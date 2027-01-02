# Labs

A lab gives a learner a private sandbox (a container or Pod with a terminal, files and a preview) and grades tasks in it.
Broken-app labs, their builder and the clean-room content pipeline are in [debug-labs.md](debug-labs.md).

## Where it lives

| Part | Path |
|---|---|
| Sessions, runtimes, grading, hints, warm pool, metering, sharing | `backend/internal/labs` |
| Lab kinds (grading plugins) | `backend/internal/labkinds` |
| The platform image list | `backend/internal/labimages`, must equal `scripts/lib-lab-images.sh` (a test checks) |
| Terminal and preview proxy | `backend/cmd/labproxy` |
| Remote Docker host agent | `backend/cmd/labagent`, `backend/internal/labagent`, `labs/agent_client.go`, `labs/agent_proto.go` |
| Jobs | `lab.*` in `backend/cmd/server/main.go` |
| Workspace UI | `frontend/components/labs`, `frontend/lib/labs*`, `frontend/hooks/use-lab-*.ts` |
| Pages | `/labs/[labId]`, `/labs/sessions/[sessionId]`, `/labs/catalog`, `/labs/recordings`, `/mentoring/labs`, `/admin/labs/*` |
| Kubernetes rules | `templates/networkpolicy-labs.yaml`, `namespaces.yaml`, `runtimeclass-sysbox.yaml`, `labproxy.yaml`, `piston.yaml` |
| Image sources | `lab-images/`, fetched by `scripts/content-sync.sh`, not in this repo |

Organization limits (`allowed_images`, `max_concurrent_sessions`, `max_session_duration`, `debug_ui`) are the `labs` JSON in
`org_settings`.

## Lab Types

| `lab_type` | Sandbox | Workspace and grading |
|---|---|---|
| `terminal`, `guided` | container | Task list, one Check per task |
| `playground` | container | IDE shell, no tasks, no Run or Submit |
| `sandbox` | container | IDE-style workspace. Run executes `run_script` (30 s, 3 s cooldown). Submit grades every open task (10 s cooldown, 5 min) |
| `code` | none | Piston runs the learner's code followed by `verification_script` as one program. Exit 0 passes |
| `debug` | container | A lab kind, graded in a clean room. See [debug-labs.md](debug-labs.md) |

- `code` labs accept the languages in the `lab_definitions.language` CHECK. The Piston install list in the chart must cover
  `pistonLabLanguages`, or those labs fail at run time.
- `run_script`, `verification_script` and hint ladders never go to the browser. Build learner responses only with
  `newLabStudentResponse` and `newStudentTaskView`.

## Rules

### Sessions
- A session pins one published task version and one content release. Everything a running session uses (tasks, setup script,
  limits, kind build) comes from the pinned version through `GetLabForSession`, so a republish never changes a running lab.
- `expires_at` is set at start and never moves. Pause, resume and reset do not add time.
- Session length is the smallest of the lab's `max_duration`, the organization limit (default 120 min) and 240 min.
- One active session per user and lab (unique index `lab_sessions_one_active`). Starting again returns the open one.
- The organization cap (default 20) counts provisioning, running and paused sessions under a per-organization advisory lock.
  Keep count and insert in that one transaction, or two starts can both pass.
- Individual accounts are limited by the plan quotas `lab_sessions_concurrent` and monthly `lab_hours`. Free accounts also share
  `LABS_FREE_POOL_MAX_CONCURRENT` (30, 0 = off). Refusals are stored in `lab_capacity_rejections`.
- Test sessions (`is_test`) skip the caps and the provisioning breaker.
- Every learner request passes `requireSessionLive`, which records activity and closes a session that is past its deadline.
- Lab start and read go through `requireLabAccess`: access to the lab, then the course's sequential unlock.
- `container_id` in the row is what operations act on. Name prefixes are only for the orphan sweep.

### Isolation
- Every ordinary sandbox drops all capabilities, forbids new privileges and runs learner commands as `labuser`.
  Docker adds CPU, memory, pids, open-file and disk limits. Kubernetes adds `RuntimeDefault` seccomp, no service-account token and
  non-root, in a namespace that enforces the `baseline` Pod Security level.
- On Docker, `LABS_NETWORK_PER_SESSION` (default true) gives each session its own network holding only the lab and labproxy. It
  needs `LABS_PROXY_CONTAINER`, else starts fail. Set to false, all labs share one bridge and can reach each other.
- `LABS_NETWORK_INTERNAL` (default false) also removes the route out.
- On a Docker lab host run `scripts/labhost-egress.sh` as root, with `LAB_POOL` set to the address pool in `daemon.json`. It blocks
  private ranges, cloud metadata, Tailscale, other lab networks and the host. Run it again after every Docker restart:
  Docker recreates the `DOCKER-USER` chain and the rules are lost.
- `LABS_STORAGE_QUOTA_ENABLED` (default true) needs overlay2 on XFS with `pquota`. labagent refuses to start without it.
- The Kubernetes Pod spec sets no pids limit. The default disk limit there comes from `labs.defaultDiskLimit`.
- Tenants may not use any `mindforge/lab-docker*` image, and tenant releases may start only platform images.
- Image allowlist: an empty `allowed_images` allows every image except those whose profile has `RequiresOrgAllowlist`.
  Those always need an entry.

### Credentials
- `LAB_TOKEN_SECRET` (at least 32 bytes) must differ from `JWT_SECRET`. labproxy never receives `JWT_SECRET` or the
  application's database login; its `labproxy` role has narrow grants.
- Terminal tokens travel in the WebSocket subprotocol (`mf-lab, <token>`), never in a URL, because URLs get logged. They last
  5 minutes and work once. Preview tokens last 5 minutes and can be reused. If Redis fails, tokens are refused.
- Container credentials: see [Proxy ↔ Container Channel Security](#proxy--container-channel-security).

### Images
- Operators map images to resource profiles with `LABS_IMAGE_PROFILES` (`image:profile`, split at the last colon). An unknown
  profile stops the server. Profiles are in `profile_catalog.go`. Elevation follows `Elevated`, not the profile name.
- An entrypoint must wait for the credential file before it starts ttyd. If the image's default user is root, it must also `chown`
  that file to `labuser`, because `ExecSetup` writes it as the image's default user.
- `/home/labuser` must be mode 755 and `/home/labuser/work` must exist and be writable. With all capabilities dropped even
  root cannot bypass file permissions.
- `/usr/local/bin/lab-ready` exits 0 when the image is usable. An image without it counts as ready at once.
- On Kubernetes `setup_script` runs as the image's default user, which is `labuser` in normal images, not root.
- `LABS_IMAGE_REGISTRY` makes Pods always pull, because tags are rebuilt in place.

### Files, Run and snippets
- File paths are relative to `/home/labuser/work`. `resolveWorkdirPath` refuses absolute paths and `..`. Content goes through
  stdin, never into a shell string.
- Cluster validation and the resources tab work only for images whose name contains `k8s`.
- Lesson snippets (`/api/labs/run`): one per 2 s per user, 64 KB, `LABS_SNIPPET_DAILY_LIMIT` (200) a day.

## Flow

### Start
1. `StartSession` checks access, publication, the image allowlist, the breaker, caps and quotas, then inserts the row.
   An `Idempotency-Key` is remembered for 10 minutes. `code` labs are running at once.
2. `provisionContainer` runs in the background under a Redis lease (30 s, renewed every 10 s), so one process does it. After a
   backend restart `lab.resume_provisioning` takes over; at most 2 attempts.
3. It claims a warm sandbox or starts a cold one, writes credentials, waits for readiness, seeds files and runs
   `setup_script` (120 s). Only then does the row become `running`. A failed repository clone does not fail the session.
4. The browser waits on the events stream, which also reads the database every 2 s because pub/sub can drop a message.

Three failed starts of a lab within 10 minutes open a breaker (`lab_provisioning_unstable`) and notify admins.
`no_capacity` does not count: the lab is not at fault when the cluster is full.

### Session stuck in provisioning
The start limit is 180 s. `lab.expire_sessions` fails rows older than 240 s. It kills the container before it closes the row, so
a failed kill is tried again on the next run.

### Pause, resume and end
- Docker: 15 idle minutes pause the container, 30 more close the session. Kubernetes cannot pause, so an idle Pod is killed at
  the same total of 45 minutes.
- **Verify on a paused container** works: verify, file calls and minting a terminal token resume it first
  (`ensureContainerResumed`). labproxy itself never resumes.
- `paused_seconds` is only subtracted from billed usage.
- Ending records `completed` when every required task passed or there are none, otherwise `expired`. At the deadline a session
  with `required_passed_at` set is `completed`, otherwise `expired`.
- Reset starts and prepares the new container before it swaps and kills the old one. If that fails the old one stays. A reset
  deletes all task results and sets the score to 0. A course module already credited stays credited.
- Close kind labs through `SandboxCloser`: it saves the learner's diff and IDE activity before the kill.

### Task Verification
- Check allows one run per task every 3 s. The limit is the task's `verify_timeout_seconds` (default 10, maximum 120).
- `finalizeTaskPass` marks the task, locks the session and counts required tasks in one transaction, so two parallel passes
  cannot both miss or both trigger completion. It then records usage and credits the course module.
- Labs complete when the required tasks pass. `debug` labs instead record `required_passed_at`, credit the module once and stay
  open until Finish or the deadline.
- Score: each task gives `points - hints_used * points * hint_penalty_pct / 100`, never below 0. Failed attempts cost nothing.

### Required lab blocks section unlock
`course_modules.lab_is_required` decides whether a lab holds back the next module. `lab_definitions.is_required` and `module_id`
are old defaults. A session stores the `module_id` it was started from, and that module gets the credit. See
[courses.md](../learning/courses.md), "Sequential unlock".

### Debug labs / pluggable lab kinds
- `labkinds.Get(lab_type)` supplies tasks, grade modes and hint context. The variant is picked by a hash of user and lab and stored on
  the session. Bundles are in the private bucket under their SHA-256, which is checked again after download.
- A Check never runs in the learner's container. Only editable files are copied out (16 MB cap, no symlinks, no protected paths)
  into a fresh `mindforge-validate-grade-*` sandbox, where the grader arrives over stdin. So hidden tests never exist where
  the learner can read them.
- Limits: `LABS_GRADE_TIMEOUT` (4m) in total, 90 s per mode, `LABS_CLEANROOM_MAX_CONCURRENT` (4) per backend process, 30 s
  cooldown. An infrastructure error gives the cooldown back.

## Runtimes

`LABS_RUNTIME` is `docker` (default) or `kubernetes`. Docker with `LABS_AGENT_URL` uses a remote lab host.

- **Lab agent.** The backend never holds that host's Docker socket. labagent needs a client certificate (TLS 1.3), starts only
  images in `LABAGENT_ALLOWED_IMAGES`, acts only on containers with the three platform name prefixes, and limits time and size.
  Every image in `LABS_IMAGE_PROFILES` must also be in its allowlist.
- **Kubernetes.** One Pod per session in `LABS_K8S_NAMESPACE`. Session memory is always fully reserved. CPU requests may be lowered with
  `LABS_SESSION_CPU_REQUEST_PCT`; validation Pods have their own percentages. `LABS_SESSION_UNSCHEDULABLE_GRACE` (off by
  default) and `LABS_POD_UNSCHEDULABLE_GRACE` end the wait for a full cluster with `no_capacity`.
- CPU-abuse detection needs container statistics, so it does not run on Kubernetes.

### Jobs

| Job | When | Note |
|---|---|---|
| `lab.expire_sessions` | every minute | Flushes activity from Redis, fails stuck starts, ends and pauses sessions |
| `lab.monitor_resources` | every minute | At least 90% CPU while idle, 5 times in a row: kill, `terminated_abuse`, `lab_abuse_flags` |
| `lab.share_sweep` | every minute | Ends attachments, stores and deletes recordings |
| `lab.resume_provisioning`, `lab.warm_pool_reconcile` | every minute | See Start and Warm pool |
| `lab.cleanup_containers` | every 10 min | Kills orphans. If the database read fails it kills nothing of that prefix |
| `lab.bundle_gc`, `lab.build_gc`, `lab.recipe_*` | see debug-labs.md | |

### Warm pool
- Warm sandboxes belong to an image, not to a lab. Credentials, files and setup arrive at the claim, so an unclaimed one holds
  nothing secret and has no open terminal.
- `WarmPoolPlanner` sizes the pool from recent starts, the same hour in past weeks and scheduled cohorts. It goes to 0 when nobody
  has been active for 15 minutes. Limits: 5 per image and `LABS_WARM_POOL_GLOBAL_MAX` (20).
- Only the operator changes it: `LABS_WARM_POOL_OVERRIDES` (`image=auto|fixed:N|off`). There is no organization endpoint, because
  the cost falls on the platform. Decisions are kept 14 days in `lab_warm_pool_decisions`; platform staff see `/admin/labs/warm-pools`.

### Where the start time goes

Measured on the live box in December 2026:

| Part | Time |
|---|---|
| Pulling the image | 96.8 s of a 97.6 s Pod start for `lab-debug` (1.8 GB unpacked); the next Pod took 1.3 s |
| Services inside the image | 6 to 10 s for `lab-debug`, 12 to 15 s for `lab-k8s` |
| The lab's own setup | brings debug labs to 18 to 29 s |
| Scheduling, credentials, polling | under 2 s |

The pull repeated because the disk sits above the kubelet's 75% image GC line, which removes every image no container uses
([disk-pressure.md](../ops/runbooks/disk-pressure.md)). Settings in `values-ideapad.yaml`:

| Setting | Live value | Effect and cost |
|---|---|---|
| `labs.prepullImages` | `lab-debug`, `lab-k8s`, `lab-linux` | GC cannot remove them. About 3.6 GB of disk |
| `LABS_IMAGE_PROFILES` | `cpu-burst` for `lab-debug`, `lab-k8s` | 2 CPUs instead of 1. A busy lab can use half the node |
| `LABS_SESSION_CPU_REQUEST_PCT`, `LABS_VALIDATION_CPU_REQUEST_PCT` | `12` | As many labs fit as before, with less guaranteed CPU |
| `LABS_WARM_POOL_GLOBAL_MAX` | `2` | At most 2 idle sandboxes, up to 1 GiB |

- `debug-ide` reserves 2 GB per open lab, so about two fit on the live node. Use it only on a bigger one.
- Add an image to `labs.prepullImages` only if the disk stays below the 85% soft eviction line.
- On the k3s node, run `bash scripts/lab-start-report.sh 30` before and after a change. It reads starts from the database and
  steps from the `labs: sandbox started` log lines, which Loki keeps for 7 days. A `pod` step over a few seconds is a pull.

### Nested Docker labs (Docker-in-Docker)

Labs that teach Docker need a Docker daemon inside the sandbox, which the normal isolation forbids. This is a narrow exception.

- **Residual risk.** Treat such a container as host root. Never enable it on a lab host or node pool that also runs Postgres,
  Redis, MinIO or the backend.
- **Two switches, both off by default.** The operator maps the image to `nested-docker` in `LABS_IMAGE_PROFILES`, and the
  organization lists it in `allowed_images`.
- **Two images that cannot be swapped.** `LABS_NESTED_DOCKER_RUNTIME` picks the mechanism for every nested image on the host.

| Image | `LABS_NESTED_DOCKER_RUNTIME` | What it gets |
|---|---|---|
| `mindforge/lab-docker:27` (rootless) | empty | `SYS_ADMIN`, `SETUID`, `SETGID`, `NET_ADMIN`, `/dev/fuse`, `/dev/net/tun`, no seccomp or AppArmor profile |
| `mindforge/lab-docker-sysbox:27` | `sysbox-runc` | no added capabilities |

- Why each grant is needed: `SETUID` and `SETGID` for `newuidmap` and `newgidmap`, `/dev/net/tun` for rootlesskit's network, and
  `NET_ADMIN` for the containers the learner then starts. The rootless image fails under sysbox, because rootlesskit cannot nest there.
- **Never fall back to `--privileged`** (audit H-11). If the scoped grant fails, the start fails.
- **Docker Desktop cannot run sysbox** and drops the scoped grant. Test on a real Docker Engine, for example `docker-ce` with
  `sysbox-ce` in your own WSL2 distribution.
- On WSL2 kernels the rootless image cannot start bridge-networked containers (`failed to disable IPv6 on container's
  interface eth0`). No capability or sysctl fixes it. The sysbox image does not have the problem.
- **Kubernetes runtime has no --cap-add equivalent.** Nested images need `LABS_NESTED_DOCKER_RUNTIME_CLASS`, or the start fails
  before a Pod exists.
- The `sysbox-runc` RuntimeClass only schedules on nodes labelled `mindforge.io/sysbox=true`. In production use a separate node
  pool tainted `mindforge.io/sysbox-only=true:NoSchedule`, so learner containers share a kernel with nothing else.
- On Docker these containers use their own network, `mindforge-labs-dind`, apart from ordinary labs.
- They are never warmed: an idle elevated container is only risk.
- They have no internet, so base images must be preloaded into the image, and registry exercises use `localhost:5000`.
- If Pods stay in ContainerCreating with `ip_unprivileged_port_start: permission denied`, set `enable_unprivileged_ports = false` in
  `config.toml.tmpl` of containerd, restart k3s and run the smoke test in `scripts/setup-sysbox-local.sh`.

## Network and proxy

### Egress Control

On Kubernetes a lab cannot reach the internet: `templates/networkpolicy-labs.yaml` allows name lookups and nothing else. Everything
a lab needs is in its image.

`ImageProfile.K8sInternetEgress` puts the label `mindforge.io/egress=internet` on the Pod. **No profile sets it today.**
A labelled Pod may open:

| Destination | Ports |
|---|---|
| public addresses | TCP 443 and TCP 80 (Ubuntu and Debian mirrors) |
| private ranges, link-local (cloud metadata), Tailscale | none |

Mail, SSH, outside DNS servers and all UDP stay closed, so a lab cannot send spam or join a flood. Git must use `https://`.

**What this does not do.** A labelled lab can reach any website, because k3s filters by address and port, not by name. Limiting
names needs a proxy that all lab traffic goes through. We decided against one while no lab uses the internet. Build it together
with the first profile that sets the switch. Name lookups can also carry a little data out; closing that needs the same work.

The org setting `egress_proxy_enabled` was designed for such a proxy. Nothing enforces it.

On Docker the default network does have a route out; use `LABS_NETWORK_INTERNAL` and `scripts/labhost-egress.sh`.

### Proxy ↔ Container Channel Security

- ttyd and the IDE each have their own password: `HMAC-SHA256(LAB_TOKEN_SECRET, domain + session_id)`, with a different domain
  for each. Without it, a neighbouring container that reached port 7681 would get a shell.
- It is never stored in the database or sent to the browser. The backend writes it into the container over stdin at a cold
  start, a warm claim and a reset. labproxy computes it again when it connects.
- `deriveContainerCredential` in labproxy is a deliberate copy of `labs/credential.go`, because labproxy is deployed separately.
  **Change both together and deploy both**, or every terminal fails.
- Lab images start ttyd only after the credential file exists, so no terminal is ever open without a password.

### labproxy
- `LABPROXY_PREVIEW_DOMAIN` and `LABPROXY_ALLOWED_ORIGINS` are required. A terminal needs a running session owned by the token's user, an
  allowed Origin (a missing Origin header is accepted) and fewer than 5 open connections for that user, mentors included.
- Close codes are 4000 plus the HTTP status. The browser retries after 1, 2, 4 and 8 s with a new token each time, and stops at
  once on 403, 404 and 429 (`lib/labs/terminal-retry.ts`).
- On SIGTERM labproxy keeps open terminals for up to 90 s. Containers outlive it.
- **Preview.** Each port and session has its own origin, `p<port>-<session>.<LABPROXY_PREVIEW_DOMAIN>`, so lab pages cannot read the
  application's cookies or each other. The token sits in an HttpOnly `__Host-` cookie and must match the host's session.
  Port 7681 is never previewed, `next` must be a local path, and the app's `Set-Cookie` Domain is removed.
- The IDE token is added only on the variant's `ide_port` and removed from redirects, so the browser never sees it.
- `LABPROXY_IDE_PATH_MODE` serves only the IDE under `/ide/<session>/<port>/`, for installs without wildcard preview DNS.

### Terminal history source
labproxy keeps the last 200 KB of terminal output per session in Redis for 2 hours and masks common secret shapes (best effort).
The last 4 KB go into hint prompts as untrusted text.

### Piston sandbox

Piston runs the code of code labs, lesson snippets and quiz questions. Each run is jailed by Isolate, which needs rights an
ordinary container lacks. `piston.sandbox` in the chart says where they come from:

| `piston.sandbox` | How | If code escapes the jail |
|---|---|---|
| `privileged` (default) | a privileged Pod | it is root on the server |
| `sysbox` (live site) | `runtimeClassName: sysbox-runc`, `hostUsers: false` | it is an unprivileged user, with the Pod's limits |

- In privileged mode Isolate moves into the **host's** cgroup tree, so the Pod's limits do not apply to learner code. The chart
  limits each run to 512 MB and each compile to 1 GB, but many runs together can still pass 2 GB. Only `sysbox` closes that.
- Single capabilities, or a user namespace with the normal runtime, do not work: the cgroup tree is read-only and Isolate
  refuses to start.
- With `sysbox` the namespace enforces `baseline` Pod Security, so a privileged Pod there is refused.
- Only the backend may call Piston. Piston itself may reach public TCP 443, for its language downloads.
- The live image is our own build in `k8s/images/piston`, because upstream's base gets no security updates.

After a change to the Piston image, sysbox or k3s, run the checks on a staging copy. This is safe beside the live Piston only
under `sysbox`:

```bash
export KUBECONFIG=$HOME/.kube/config
bash scripts/staging.sh up --set piston.enabled=true --set piston.sandbox=sysbox \
  --set piston.image=localhost:5000/mindforge/piston:debian12-1
python3 scripts/piston-check.py mindforge-stage-piston    # first run waits for the language downloads
kubectl -n mindforge-stage-piston rollout restart deploy/piston    # it must also survive a restart
kubectl -n mindforge-stage-piston rollout status deploy/piston --timeout=5m
python3 scripts/piston-check.py mindforge-stage-piston
bash scripts/staging.sh down
```

To ship a new image, raise its tag in `values-ideapad.yaml` and use that tag above. The downloads can take over ten minutes. To go
back, set `piston.sandbox: privileged` and deploy; installed languages stay.

If it fails, read `kubectl -n mindforge-stage-piston logs deploy/piston -c piston`. `Cannot find /sys/fs/cgroup` or `Read-only
file system` is the cgroup tree; `Cannot mount` or `Cannot re-mount proc` is a sysbox mount rule.

## Mentor attach and recording

A mentor can watch a learner's running terminal, with consent each time. A learner can record a session and replay it.

- **Who may ask.** The permission `labs.attach` is not enough. Both people must be active members of the session's organization, and
  `watchableBy` must find one link: an open mentorship conversation assigned to the caller, the learner in a group the caller
  mentors (or one below it), or a course the caller created with the learner enrolled. Admins get no exception.
- **Consent.** A request lasts 5 minutes. After a decline the same person waits 5 minutes. Accepting allows watching only; typing
  is a second grant. Attach tokens work once, for 1 minute.
- **Enforcement.** labproxy reads the attachment row again for every input frame and drops the frame if the row does not allow
  typing or the read fails. Viewers also check their row every 2 s, so a lost Redis message cannot keep a viewer connected.
- **Audit.** Every step, and every replay by someone other than the learner, writes an `audit_logs` row. Terminal content never
  goes there.
- **Recording** is off until the learner turns it on. It holds output and size changes, never key presses. Secrets are masked best
  effort, and one split across two pieces can pass. The live view is not masked.
- It stops at 5 MB. It is stored as `lab-recordings/<id>.jsonl` in the private bucket and deleted 30 days after creation. Replay is
  refused in a view-as session.
- **Deletion.** Every way a recording row goes fires a trigger into `lab_recording_tombstones`, and `lab.share_sweep` deletes the
  object, retrying until it works. Delete rows, never objects directly.

## AI Integration

Hints and write-up reviews send learner code and terminal text to the AI provider and count against `LLM_USER_MAX_PER_HOUR` and
`LLM_USER_MAX_PER_DAY`.

### Hint System
- Three levels per task, in order; the client cannot choose. The counter moves only after the text exists, so a failed call
  costs nothing. The cache key is session, task and level; if two requests race, the loser reads the winner's row.
- For lab kinds level 1 is the authored hint. Levels 2 and 3 are AI with the learner's diff and the last grader output. A hint that
  leaks a line of the fix is retried once, then replaced by the authored one.
- Write-up review: 3 fresh reviews per session, 32 KB, pass at 60% of the key points. Learner text is marked as untrusted.

### Runaway AI retry storms
Three AI failures within 60 s open a breaker in Redis for 2 minutes, shared by hints and reviews. If Redis cannot be read the
breaker counts as closed.

## Metering

- `container_seconds` is written once per session (partial unique index), so closing twice cannot bill twice. It is the time from
  start to close minus `paused_seconds`, and also adds to the account's `lab_hours`.
- `validation_seconds` is written for every clean-room grade, also a failed one.
- `/admin/labs/usage` needs `admin.manage_org`. `/platform/lab-economics` uses `LABS_HOST_MONTHLY_COST_PAISE`.

## Data

- `lab_ai_interactions` holds prompts that can contain typed secrets. `RETENTION_LAB_AI_DAYS` (180) deletes the rows; account
  erasure deletes them at once.
- Task versions are immutable snapshots. Never change one that a session uses.

## Limits and open problems

- labproxy finds the IDE port through the lab's current `build_id`, not the session's pinned build (`cmd/labproxy/preview.go`). After a
  republish with a new build, the IDE of an open session can lose its token.
- The hint reply shows `hint_penalty_pct` from the current lab (`labs/hint.go`), not the session's pinned version.
- The lab agent accepts requests up to 8 MB, but clean-room grading may send a 16 MB workspace. Large ones fail there.
- Ending a lab that has no required tasks marks the session completed but does not credit its course module.
- Two resets of one session at the same moment are not locked against each other.
- `ai_tokens` usage is read by the economics page but nothing writes it, so it shows 0.

## Not built

- Creating labs by chat. What exists is an AI draft of a terminal lab (`internal/aidraft`, permission `labauthor.compose`), downloaded as
  `lab.zip`, and ticket drafts in the lab builder. Labs are published by the content pipeline or the builder.
- An AI explanation after a pass and an AI diagnosis after failures. Their interaction types exist but are unused.
- An egress proxy, container checkpoints and restore, and labs in more than one region.
