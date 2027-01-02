# backend/internal/labs

Lab images (entrypoints, IDE extensions, `mf-build`) are not in this repo; notes about them are contracts with the
image.

## activity_capture.go

### `parseIDEActivityLog`
`/var/log/mindforge-lab/activity.jsonl` is written by the image's IDE extension but student-writable, so it is read
bounded and validated like a browser batch.

### `SandboxCloser.captureIDEActivity`
Best-effort: a failure is logged and never blocks closing the session.

## agent_client.go, agent_proto.go

### `AgentClient`
The app host never holds a Docker socket; it calls `internal/labagent` on the lab host over mTLS. The wire contract
carries no Docker flags: the agent derives every security option itself, so a compromised API server can only ask to
start an allowed image. `Classify` resolves locally because both sides share the profile config.

## codes.go

### `const CodeSessionExpired, ...`
Mirrored in `frontend/lib/labs.ts` (`LAB_ERROR_CODES`); keep the two in sync.

## container.go

### `DockerContainerService.Classify`
The operator's `LABS_IMAGE_PROFILES` mapping is the ONLY thing that grants elevated container config, never the image
string or an instructor-authored field. Unmapped image = standard profile. Same rule on Kubernetes.

### `DockerContainerService.buildRunArgs`
`--privileged` is never emitted, and a start the scoped capability set cannot satisfy fails (no retry with more).
`--memory-swap` equals `--memory` to disable swap. Rootfs is deliberately not read-only: labs write freely.
`--storage-opt size` needs overlay2 on XFS with pquota, hence `ProbeStorageQuota` at startup.

rootless-dind needs more than SYS_ADMIN + /dev/fuse (verified by hand): SETUID/SETGID for newuidmap/newgidmap,
/dev/net/tun for rootlesskit's vpnkit, and NET_ADMIN for the containers the nested dockerd creates. It is potentially
host-root; see docs/labs/labs.md "Nested Docker labs". Nested labs do not work through Docker Desktop's proxied socket.

### `NetworkPolicy`
Docker's inter-container-connectivity switch cannot be used because labproxy is a container on the shared bridge, so
isolation is one network per session with labproxy joined to it.

### `NoEgressNetwork`
Nested-runtime images refuse to boot without a default route, which Docker's `none` network lacks; this is a bridge
with masquerading off. Offline content verification uses `StartIsolatedValidation` (`none`) so a lab cannot pass
because the internet happened to be reachable.

### `DockerContainerService.start`
Validate the container ID `docker run` prints before slicing: it runs in a fire-and-forget goroutine, so a panic there
kills the API process.

### `boundedBuffer`
Truncates instead of erroring: a Write error aborts the output copy and leaves the child blocked on a full pipe until
its timeout kills it.

### `dockerPSCreatedAtLayouts`, `DockerContainerService.List`
`docker ps` CreatedAt is not RFC3339; parsing it as such silently gave zero times and disabled the young-container
guard in orphan cleanup. An unparseable time is treated as now() (fail toward "do not remove yet").

## credential.go

### `DeriveContainerCredential`
Without a per-session ttyd credential, any container on a shared network can open another session's ttyd on :7681 and
bypass labproxy's session checks. HMAC of session ID with `LAB_TOKEN_SECRET`; never stored or sent to the browser.
The domain prefix is required (the secret also signs JWTs, and the student can read their own credential) and must
match `cmd/labproxy/proxy.go`, pinned by the same test vector in both packages.

### `ttydCredentialFile`, `writeTTYDCredential`
Lives in labuser's home (mode 600), not the world-writable workdir. The image entrypoint does not start ttyd until the
file exists, so write it at every point a container becomes bound to a session (warm claim, cold start, reset),
before waiting for readiness. A failed write spoils the container. Content goes over stdin, never in the script.

### `DeriveIDECredential`
Distinct HMAC domain from the ttyd one so neither leaks or replays as the other. Written as a bare token
(`--connection-token-file`); labproxy injects it only on `ide_port`.

## errors.go

### `ErrImageNotAllowed`
Images with `RequiresOrgAllowlist` (nested Docker) need an explicit `allowed_images` entry. For ordinary images an
empty list means unrestricted; that must not extend to elevated ones.

### `ErrSessionCompletedAtDeadline`
A CompleteOnFinish session whose required tasks passed closes as `completed` at the deadline; clients route to the
result page instead of showing "expired".

## handler.go

### `writeDomainError`
A concurrent duplicate pass still answers 200 with an explicit body: the task is passed.

## handler_admin_warmpool.go

### `Handler.HandleListWarmPools`
Read-only and platform-staff only by design: the pool is keyed by image and shared by all tenants, so no per-org write
could be correct. Operator override is `LABS_WARM_POOL_OVERRIDES`.

## handler_files.go

### `Handler.HandleWriteFile`
The request body is capped before decoding; `WriteFile`'s own size check runs only after the body is buffered.

## handler_platform_economics.go

### `Repo.PlatformEconomics`
Cross-org, so gated on the platform role. Peak-concurrency sweep orders an end before a start at the same instant.

## handler_session.go

### `newLabStudentResponse`, `studentTaskView`
Student payloads are explicit allowlists: never verification scripts, hint/explanation context, run_script body or
the environment image string (`student_response_test.go` enforces it). Only derived booleans such as `has_cluster`.

### `Handler.HandleGetLab`
Uses `GetLabForPlacement` so platform labs owned by another org load; `CanAccessLab` still gates the read. Session
pages ask for the session's pinned task version so a republish does not orphan completions.

### `Handler.HandleStartSession`
`Idempotency-Key` is only passed through. Never synthesize a default (such as userID-labID): it resurrected a dead
session on any repeat start within the cache window.

### `Handler.HandleVerifyTask`
Code labs run under the lab's own `language` column, never a client value.

## hint.go, hint_context.go

### `aiCircuitOpen`
Redis-backed so all replicas share one breaker. Fails open on a Redis error. Only consecutive failures trip it.

### `Service.RequestHint`
Order matters: a replayed Idempotency-Key returns the stored result before the rate limit (never a 429); the rate
limit is what makes the read-then-increment safe without a row lock; `hints_used` advances only after content exists,
so a provider failure never costs the student a hint level. Lab-kind level 1 is the authored hint with no AI call.

### `Service.generateHint`
"AI called once": cache key is (session, task, level), insert is `ON CONFLICT DO NOTHING` against the partial unique
index, then re-read so concurrent callers converge on one text. Output reproducing a reference-fix line is
regenerated once, then replaced by the authored fallback.

### `TerminalHistoryKeyPrefix`, `Service.terminalTail`
Redis list written by `cmd/labproxy/termhistory.go` (newest first); the two must match. Terminal output is untrusted
student content.

## mission.go, mission_ide.go

### `DebugUIOld`, `DebugUINew`
`org_settings.labs.debug_ui` defaults to old for anything unrecognised. "new" applies only to composed (kind) labs;
gate everything mission-specific through `missionOn` so old-UI sessions are unchanged.

### `missionIDESettings`
Goes into the workspace `.vscode/settings.json` because the web IDE ignores server-side user settings; only
window/resource-scoped keys apply. The evidence path pattern must match `mf-build`'s. Minimum contrast ratio is 7
because dim text is held to half the ratio.

## models.go

### `const ProvisionTimeoutSeconds, ProvisionReapGraceSeconds, ...`
The in-process goroutine timeout is the normal failure path; the reaper is a backstop for a lost goroutine, so its
grace must not race it. Web images boot a dev server before the readiness probe passes, so do not shrink the timeout.

### `const ProvisionFailureCircuitBreakerThreshold, ...`
Stops a broken image or setup_script burning a container on every student retry.

### `const IdleTimeoutMinutes, IdleReapMinutes`
Idle sessions are paused (work kept), then closed later; `expires_at` caps both.

### `const NestedLabNetwork, NestedContainerCPU, NestedContainerDiskGB, ...`
Elevated containers get their own bridge, away from unelevated ones; compose files must attach labproxy to it.
A nested dockerd plus a student `docker build` OOMs silently in the default 512 MB. The disk bound stops one session
filling the node.

### `const MaxExecOutputBytes, MaxWriteFileBytes`
Exec output is student-controlled (they can cat any file), so unbounded capture would OOM the API.

### `const WarmContainerNamePrefix, ValidationContainerNamePrefix, ...`
Names decide who cleans up: `mindforge-warm-` is owned by the pool reconciler and kept out of the
`mindforge-lab-` orphan scan; `mindforge-validate-` is swept by `LabCleanupHandler`.

### `LabSession.ModuleID`
Completion credits the placement the session was launched from, not `lab_definitions.module_id`, so a lab placed in
two courses completes the right one.

## profile.go

### `ImageProfile`
`Elevated`, not a non-empty `Name`, gates privilege, org allowlist and the Kubernetes RuntimeClass requirement;
resource-only profiles need none of them. Adding a profile means one catalog entry in `profile_catalog.go` (shared by
the API and the lab agent) plus a `LABS_IMAGE_PROFILES` mapping. `SkipPreWarm`: an idle elevated container is pure
risk.

## repo.go

### `Repo.GetLab`, `Repo.GetLabForPlacement`
`GetLab` is own-org only (authoring and admin paths). `GetLabForPlacement` also returns
`library_visibility='platform'` labs of other orgs.

### `Repo.GetLabByModuleID`
Resolves through `course_modules.lab_id`, never `lab_definitions.module_id`, and `IsRequired` comes from the
placement.

### `Repo.WithVersionConfig`, `Repo.GetLabForSession`
`lab_definitions` holds only the current copy, which a later release overwrites, so every path acting for a session
reads config from its pinned task version. Same visibility as StartSession, so platform labs stay usable.

### `Repo.GetPublishedVersion`
An empty task list is valid (playground labs). Returning ErrNotFound made playground sessions impossible to end.

### `NonTerminalStatusSQL`
Every terminal transition appends this guard so the first closer wins and later ones (user end, verify, reapers,
provision failure) are no-ops. Multi-step transitions also take `LockSessionStatus` first and re-check.

### `Repo.LockSessionStatus`
Lock order is session row, then child reads. finalizeTaskPass and the reset tx write `lab_task_completions` before
the session, which is safe only because `EndSession` just reads completions.

### `Repo.UpdateSessionRunning`, `Repo.SwapSessionContainer`
Guarded on status; on `ErrSessionTerminal` the caller must kill the new container instead of reviving the session.

### `Repo.UpdateSessionCompleted`
Never write score from the in-memory session: `MarkTaskPassed` already added it atomically, and overwriting lost
points from concurrent verifies.

### `Repo.CanAccessLab`
A standalone lab is never open to everyone: it needs an author permission, enrollment in a course placing it, a
subscribed path or a project assignment. Course-placed labs need enrollment, a free preview or `courses.edit`.

## repo_usage.go

### `Repo.RecordSessionContainerUsage`
Billed time excludes `paused_seconds`. Safe to repeat (partial unique index on container_seconds per session), so a
retried reaper batch cannot double-bill; the monthly `usage_counters` accrual is chained to that insert for the same
reason. The batch form aggregates per user first because one `ON CONFLICT DO UPDATE` cannot touch a row twice.

## repo_warm.go

### `Repo.ClaimWarmContainer`
Keyed by image only, never lab or task version: a warm sandbox pre-pays image boot, and lab files and setup_script are
applied at claim. `FOR UPDATE SKIP LOCKED` keeps claims race-free across replicas.

### `Repo.DeleteReadyWarmContainer`
Deletes only if still `ready`. `deleted=false` means a session claimed it: do NOT kill the container.

### `Repo.ListWarmPoolImages`
Cross-org by design (shared infrastructure); expose only through the platform-staff route.

## routes.go

### `Handler.RegisterRoutes`
Start needs `practice.use` or `courses.edit` (tenant_admin holds no learner codes but must QA labs). The caller
applies RequireAuth and RequireCSRF; each handler enforces session ownership.

## runtime.go

### `ContainerRuntime`
- `Start` does not wait for readiness or run setup; the caller does both, which keeps warm and cold sandboxes equal.
- `Exec` output must be bounded. `ExecStdin` exists so student content never enters a command string.
- `ExecCapture` is trusted-only: never pass it a student-supplied script.
- `ExecSetup` has exactly one caller (`Service.prepareLabEnvironment`) and runs as the image's default user on both
  runtimes, so images must not need root for setup.

### `IsolatedStarter`, `QuotaReporter`
Offline verification fails closed on a runtime without isolation; untrusted tenant content is verified only where
disk quotas are enforced.

### `ReadinessProbePath`
The image ships `/usr/local/bin/lab-ready`; absent means ready. Readiness is an image property so pools work per image
and lab authors write no wait loops. `ProbeContainerReady` (warm claim) probes once and treats failure as spoiled;
`WaitContainerReady` also stops early on a dead container instead of draining the provisioning budget.

## runtime_kubernetes.go

### `sessionPodDeadline`, `warmPodDeadline`
Backstop if the reapers never run. Set once at create (it cannot be raised): twice `MaxSessionDurationCap` plus grace,
because `StartMission` can re-base `expires_at` to a full duration near the original deadline. Warm pods add
`warmReadyMaxAge` since they become session pods.

### `KubernetesContainerService`
Pod exec cannot override the user, so setup is never root. An elevated profile without `K8sRuntimeClass` must fail:
the RuntimeClass is the whole isolation story; never imitate Docker's cap-adds on a shared node pool. Sysbox also
needs `hostUsers: false`, or the kubelet maps the pod to host root first.

### `KubernetesContainerService.startPod`
Lab image tags are mutable, so registry images use `PullAlways` (a verified labset is stamped against the running
image). `qualifyImage` runs after `Classify`: profiles are keyed by the bare name. Nested emptyDir needs SizeLimit
plus ephemeral-storage limit or a full volume just puts the node under disk pressure.

### `KubernetesContainerService.createPod`
Pod names are deterministic per attempt owner, so an existing pod is a dead leftover: delete and recreate, otherwise
every retry fails with AlreadyExists.

### `waitForRunning`
Validation pods fail fast with `ErrUnschedulable` (waiting held worker slots); student and warm pods with zero grace
keep waiting because an autoscaler may need minutes.

### `Pause`, `CPUPercent`
Unsupported on Kubernetes (no freezer API, no metrics dependency): idle sessions keep running until the reap limits,
and the abuse monitor skips them.

### `K8sEgressLabel`, `LabUserUID`
The label selects the internet-egress policy in `k8s/chart/mindforge/templates/networkpolicy-labs.yaml`. The UID is
fixed in the lab image Dockerfiles (kubelet cannot verify runAsNonRoot for a named user).

## sandbox_closer.go

### `SandboxCloser`
The one teardown path: capture the student diff, then kill. Every close path must use it. Snapshot before marking the
session closed, or, when the close must commit first (EndSession), call `Snapshot` then kill.

### `studentDiffScript`
Includes untracked files: a new regression test is part of the fix but invisible to `git diff`.

## service.go

### `Service.labJWTSecret`
`LAB_TOKEN_SECRET`, distinct from `JWT_SECRET`: labproxy holds it, so it must never forge login tokens.

### `WSTokenType`
A dedicated `typ` claim, checked besides Issuer, so an issuer config slip cannot let a login token pass as a WS
token. `WSTokenKeyPrefix` must match `cmd/labproxy`.

### `Service.StartSession`
- An idempotency hit is returned only while the session is non-terminal; a terminal one clears the key and starts
  fresh. The key is namespaced by org and user.
- Concurrency checks and insert run in one tx under a per-org advisory lock.
- The free-pool cap is checked after the resume path (a free user can always return to their own session), under that
  same lock.
- Instructor test sessions bypass the provisioning circuit breaker: that is how the lab gets diagnosed.
- Tenant (org-namespaced) bundles may only run platform images, whatever the org allowlist says.

### `Service.pinStart`
A shared advisory lock on the course (Activate takes it exclusively) plus FOR SHARE on lab and course rows, so a
session never pairs release N's version with release N+1's course. Yanked releases are refused here and by the
`lab_sessions` trigger; running sessions are untouched.

### `Service.provisionContainer`
The provisioning timeout bounds container work only. Outcome reporting (DB update, Redis publish) must use the
uncancelled ctx, or a timeout suppresses the report of its own expiry. Only lab faults count toward the breaker, not
a full node.

### `startSteps`
The `labs: sandbox started` log line and `<step>_ms` names are parsed by `scripts/lab-start-report.sh`.
ponytail: a log line, not a column, so step history is as long as log retention (7 days live) and failed starts are not
timed; add a jsonb column on lab_sessions if longer history is needed.

### `Service.acquireSandbox`
Only first provisions (reset_count 0) claim warm containers. A pool read failure falls back to cold start. A claimed
container that fails credential write or one readiness probe is killed, not reused.

### `Service.runRepoClone`
A failed or hung clone never fails the session. The exec gets its own ctx deadline (in-container `timeout` cannot
bound a hung docker exec); status writes stay on the outer ctx.

### `Service.MintWSToken`
The single place a paused container is resumed before terminal or preview access; labproxy only rejects paused
sessions and needs no runtime API. The token must also be registered in Redis (revocable with one DEL; the mint fails
if it cannot be stored). Session status remains the authoritative revocation.

### `Service.EndSession`
Lock row, re-check status, count passed tasks and write in one tx. Snapshot and kill run after commit so runtime calls
never hold the lock; other closers skip a terminal row.

### `Service.resetContainerSession`
Staged: the replacement must be started and ready before any DB change, so a failure costs nothing. Wipe and swap in
one tx; kill the old container only afterwards. Its name includes the new reset count to avoid colliding.

### `Service.acquireCooldown`
Every endpoint rate limit fails CLOSED on Redis errors: it is the abuse brake for exec-backed endpoints.

### `Service.requireSessionLive`
Enforces `expires_at` at request time (the reaper only ticks once a minute) and bumps `last_active_at`; without that
bump, editing with the terminal closed or a code lab reads as idle and is reaped. It accepts `provisioning`, so paths
needing a container must check further.

### `Service.ensureContainerResumed`
Call before any exec: `docker exec` into a paused container hangs.

### `Service.finalizeTaskPass`
The full-completion check takes SELECT FOR UPDATE and reads through the tx (it must see the uncommitted pass).
CompleteOnFinish kinds credit the course module when required tasks pass but stay active until Finish or deadline.
The module's own course is credited, not the lab's authoring course.

### `Service.WaitForReadiness`
Ends on any status other than `provisioning` and has a hard deadline; waiting only for running/failed leaked
goroutines and subscriptions. The wire protocol has just ready/failed.

## service_files.go

### `resolveWorkdirPath`
Every client file path goes through it; it must never resolve outside the workdir.

### `Service.ListFiles`
No `find -printf`: BusyBox images (lab-docker) reject it.

### `Service.WriteFile`
Content travels over stdin. A heredoc let a line equal to the delimiter run as shell, and argv has a ~128 KB limit.

## service_grade.go

### `Service.GradeInCleanRoom`, `GradeModesInSandbox`
A Check never runs hidden tests in the student's container: a separate sandbox gets the pristine workspace, then only
the student's editable regular files (no symlinks, `.git` or protected paths), then the grader bundle. Pristine first,
overlay second: the order is load-bearing. A canceled context can look like exit 1 with no output; report it as
interrupted, never as a failed grade.

### `cleanRoomSem`
Per process on purpose (protects this node). The org-wide cap is a separate Redis semaphore in `labbuild`.

### `parseGradeResult`
Anything off contract is an error, and a pass needs every check passing. Check messages are author text only, never
test source or expected values.

### `releaseGradeCooldown`
Releases the cooldown after an infrastructure failure so the student is not penalized.

## service_kind.go, service_kind_api.go

### `pickVariantKey`
Deterministic per (user, lab) so retries, hints and debrief agree; keys must be in stable order.

### `Service.StoreBundle`
Content-addressed in the private store. Upload before committing the row that references the key; downloads verify
sha256.

### `sessionBuildID`
Use the build of the pinned task version, so republishing never re-points an in-flight session.

### `Service.ReviewWriteup`, `persistWriteupReview`
Student text is delimited as untrusted; feedback never names the missing key points. A repeat review of a passed
write-up earns 0, so keep the first pass's points.

## service_ports.go

### `portScanScript`
Bash builtins and coreutils only (no ss/lsof in images). Wildcard binds only: labproxy cannot reach loopback.

## service_sandbox.go

### `Service.RunScript`, `Service.SubmitAll`
Both check `lab_type` explicitly (sandbox; SubmitAll also lab kinds): a terminal/guided lab could otherwise
batch-verify every task and bypass the per-task rate limit. SubmitAll survives client disconnect (bounded by
`maxSubmitAllDuration`), grades all pending lab-kind tasks in one clean room, and must keep in-memory `session.Score`
current across the batch.

## warmpool.go

### `computeWarmTarget`
Little's Law: arrivals/s x measured warmup x safety factor. The warmup term is the point: without it cheap images are
over-warmed and slow ones under-warmed. A scheduled cohort sets a floor directly; history alone warms at most one.
The reason string is shown to admins verbatim.

### `warmupEstimate`
Measured warm-start EWMA, else average real cold start, else default. The middle step breaks the deadlock where a
never-warmed image has no samples and the low default keeps its target at zero.

### `WarmPoolPlanner.startWarmContainer`
Uses its own `context.Background()` budget, not the tick's: slow images would never finish warming. W is measured from
start to ready.

## warmpool_overrides.go

### `ParseWarmPoolOverrides`
`image=mode[:size]`, split on the first `=` (image tags contain colons). A bad value is fatal at startup, and `fixed`
without a size is rejected, so an operator never believes warming is off when it is not.

## provision_resume.go

### `Service.ResumeProvisioning`
A server that dies during setup leaves a `provisioning` session. Setup holds a renewed 30 s Redis lease; no lease
means nobody is working on it. After two tries the session fails so a broken image cannot loop.

## share.go

### `watchableBy`
The one definition of "may watch this learner" (list, request, token, replay, sweep). `groups.manage` is deliberately
not a bypass.

### `ShareService.MintToken`
Permission and relationship are re-checked here so a removed mentor cannot reconnect. The audit row is written before
the token is registered: no unaudited attach.

### `ShareService.Decide`
Scoped by learner ID, not org, so a learner who switched org can still end a watched session.

## recording.go

### `ShareService.SetRecording`
The Redis marker is set after the row commits; if Redis fails the row records nothing and the learner sees the error.
ponytail: the buffer stays in Redis until the session ends (up to 5 MB per opted-in session) and Redis runs with
`noeviction`; write parts to object storage during the session if concurrent-session limits grow a lot.

## share_sweep.go

### `ShareService.Sweep`
Stores a recording a few seconds after session end so the proxy's last output is in it. Deletion is always "delete the
row" (a trigger queues the object); drop tombstones only after the object and Redis keys are gone.
