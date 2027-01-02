# backend/internal/contentpipeline/verify

## cache.go

### `SpecHash`

The lab's stable key is left out of the hash on purpose, so renaming a lab does not re-run it.

### `LabKey`

A LabSpec names only one image (nested images are preload tarballs inside the environment image, so part of its
id), so rebuilding an unrelated image keeps the cache hit. The checker id is a hash of this package's source closure
(`scripts/checker-id.sh`): editing the verifier or sandbox code invalidates old passes without a version bump.

## dbclaimer.go

### `DBClaimer`

Every claim runs under one advisory lock so concurrent workers cannot overshoot the per-tenant running cap.
`staleAfter` fails a `running` job whose worker vanished, freeing the slot; it must exceed the job timeout.
`Complete` leaves an already-reclaimed job failed.

## doc.go

### package

Per container lab: untouched = every verification_script FAILS on the pristine starter; solve = each task's solution
runs in order and its check PASSES; cheat = every check FAILS on an empty sandbox. Recipe labs and code labs are
reported as skipped, never counted as verified.

## images.go

### `ResolveImages`, `Image`

Sandboxes start from the docker content id, so a retag mid-run changes nothing. A pass under one runtime class does
not carry to another.

### `NewDockerRuntime`

Nested-daemon images run under the same hardened profile the platform uses, or they boot with no dockerd. Profiles
are keyed by image id because sandboxes start by id.

## queue.go

### `Claimer`

`Claim` must be atomic and fair: least recently served eligible tenant first, FIFO within a tenant, so a deep
backlog cannot starve others. `MemClaimer` is for unit tests only; production is `DBClaimer`.

### `Queue.exec`

Completion uses a context that survives shutdown: a cancelled parent must still release the tenant slot.

## verify.go

### `Options`

`LabCache` is ignored for tenant bundles: they are untrusted, and a cache would be shared across tenants.
`Tenant` rules (invariant 5): every lab needs a gradable task and a container run; the only permitted skip is a
code lab (recorded Exempt). Recipe labs fail a tenant bundle.

### `VerifyBundle`

The runtime must support network-less sandboxes (`labs.IsolatedStarter`); a runtime that cannot cut the network is
refused, never run with it on. Infrastructure errors are returned and never cached; a wrong lab is a Result failure.

### `withSandbox`

A setup_script may be a readiness probe for an app the image starts in the background (preview labs), so a non-zero
exit is retried for a bounded time.

### `sandbox.solve`

Solutions run from the lab workspace (a student's terminal opens there, so relative paths must resolve). Checks get a
bounded time to see the solved state (pods, dev servers and processes converge after the solution returns).
