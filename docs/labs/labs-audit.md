# Lab runtime: open findings and lab host setup

Security, capacity and cost findings on the lab runtime that are still open in the code, and the one-time setup a Docker
lab host needs. Fixed findings are removed. How the runtime works is in [labs.md](labs.md).

## Security

- **H5. Test sessions bypass every cap.** `StartSession(isTest=true)` (`backend/internal/labs/service.go`) skips the org
  and per-user concurrency caps, the monthly `lab_hours` quota and the circuit breaker. Entry points:
  library Try (`courses.edit`) and builder Preview (`labauthor.compose`). The only limit left is one active session per
  user and lab, so one instructor can start every visible lab at once.
  Fix: a small separate cap for test sessions inside the same advisory-locked transaction.
- **The ws-token is in the preview URL path** (`/preview/<token>/...`, `backend/cmd/labproxy/preview.go`) and can land in
  access logs. It lives 5 minutes and is revocable, and the redirect sends no referrer. Strip the path from proxy logs.
- **Piston runs privileged** unless `piston.sandbox=sysbox` is set. Keep it in its own namespace, away from lab Pods.
- **The lab host holds labproxy's database and Redis credentials** (remains of C1). Keep that Postgres role minimal and
  the host firewalled to the app host only.
- **No-egress networks are all or nothing.** `LABS_NETWORK_INTERNAL` cannot be chosen per lab, so it is off by default.
- **M2. Image downloads:** [release.md](../ops/release.md) names the downloads in the lab images that still have no
  checksum. The image sources are in the private content repo and were not rechecked here.

## Capacity

- **Each Check starts a cold second sandbox** the size of the lab. Many students checking at once doubles peak load.
  Fix: a small warm pool of graders.
- **`cleanRoomSem` is per API process** (`service_grade.go`), so the limit grows with replicas. Fix: the Redis semaphore
  that lab builds already use.
- **The Docker runtime is single host** (one `LABS_AGENT_URL`). A second host needs agent selection by free memory.
- **Each Docker operation forks a `docker` CLI process** (`container.go`). Port polling adds one every 15 s per open
  lab page (`frontend/hooks/use-lab-ports.ts`).
- **Kubernetes cannot pause**, so idle sessions are killed instead. Memory is fully reserved, and CPU too unless
  `LABS_SESSION_CPU_REQUEST_PCT` is lowered.
- **Kubernetes `List()` has no label selector and `waitForRunning` polls** (`runtime_kubernetes.go`). Fine below a few
  thousand Pods.
- **Unmeasured:** whether `lab-k8s` (etcd and a full control plane) and `lab-debug` run out of memory at 512 MB, which is
  what the ideapad values give them. Needs a measured run.

Cost follows peak concurrent sessions, not total users.

## Remediation

One-time setup of a Docker lab host (`docker-compose.labhost.yml`). Without it the agent refuses to start or students can
reach private networks.

1. **Disk quota.** Put `/var/lib/docker` on its own XFS filesystem with project quotas, using the `overlay2` driver.
   Freshly format it or remount with the option, then restart Docker. `/etc/fstab`:

   ```
   ... /var/lib/docker xfs defaults,pquota 0 0
   ```

   **Formatting erases existing images, containers and volumes.** Without quotas one student can fill the host disk. The
   agent tests this at startup and exits if Docker rejects `--storage-opt size`. `LABS_STORAGE_QUOTA_ENABLED=false` is
   for local development only.
2. **Address pools.** Set `default-address-pools` in Docker's `daemon.json` to the lab pool `172.28.0.0/14`, because each
   session gets its own network.
3. **Networks.** Create `mindforge-labs` (`172.28.0.0/24`) and `mindforge-labs-dind` (`172.28.1.0/24`).
4. **Egress rules.** These drop lab traffic to private ranges, cloud metadata, other lab networks and the host:

   ```bash
   sudo LAB_POOL=172.28.0.0/14 scripts/labhost-egress.sh
   ```

5. **Agent certificates.** The backend talks to the agent over mTLS; put the certificates where
   `docker-compose.labhost.yml` mounts them.
6. Pull every lab image before the first session. Pull time is the worst cold start.
