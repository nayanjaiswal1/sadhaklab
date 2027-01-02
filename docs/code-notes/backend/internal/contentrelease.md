# backend/internal/contentrelease

## activate.go

### `Service.activate`

The track-latest path re-checks under the course lock and skips when an explicit verified pin exists or the release
is no longer the latest verified one, so a slow verify never overrides a pin or a newer release.

### `labVersion`

Backfilled and bootstrapped first-party courses cut lab/question versions as legacy (in-place 1, 0) for release #1;
every later release cuts versions by its seq.

### `Service.render`

Ids derive under the manifest namespace: an org's own for tenant bundles, empty only for a first-party course
(platform org). Anything else is refused: an un-namespaced tenant release would upsert over first-party row ids.

### `activation.apply`

`FOR SHARE` on the release blocks a concurrent yank until commit, so a yanked release is never activated.
Additive: a translation dropped by a later release stays until an author removes it.

### `Service.loadBundle`

Every blob is re-verified against the manifest sha256 and the tree against the release digest, so tampered or swapped
storage is never materialised.

## approval.go

### `approvalOKSQL`

The one definition of "may be served under the org's approval policy": first-party releases are exempt, so is an org
with approval off, otherwise an approved row for this exact digest must exist. A new digest needs a new approval.

### `Service.Approve`

A submitter cannot approve their own request unless they are the org's only `content.approve` holder. Yank is never
gated by approval.

## backfill.go

### `Service.Backfill`

Proves the DB EQUALS the bundle before flipping a legacy course to release #1; content SQL is never applied.
Locks the course `FOR NO KEY UPDATE` (with lock and statement timeouts) so enrollments keep flowing. Re-counts owned
tables (none may shrink) and pins enrollments and lab sessions last, so rows added mid-run are pinned too.
Only `release_id` is written: a running session keeps its `task_version_id`.

### `Service.Unbackfill`

Exact only before release #2 (later pins and legacy tables may diverge), so it refuses after that. Translations that
Backfill inserted are left in place.

### `insertVerifiedRelease`

First-party content is verified by CI (`coursegen blocks verify`), not the tenant queue; there is no verified-by
column, so status `verified` is the record. Inserted as draft then promoted so the guard trigger stamps verified_at.

### `recipeLabColumns`, `liveSets`

A debug (recipe) lab's tasks and columns come from the platform lab import, not the bundle, and lifecycle columns are
owned by the platform after first insert, so none of them count as drift.

### `proveEquals`

Rendered tuples are loaded into a constraint-free temp copy of each table (rolled back with the savepoint) so values
compare as the DB types them; `now()` and lifecycle columns are skipped.

## drift.go

### `Service.checkCourseDrift`

Uses an ordinary never-committed transaction: `CREATE TABLE AS` is refused in a READ ONLY one. Translations beyond
the bundle's are allowed (activation is additive).

## handler.go

### `maxConcurrentImports`, `importLeaseTTL`

Each import holds up to `MaxArchiveBytes` plus its expansion in memory, hence a cross-replica cap (Redis lease); the
TTL bounds how long a crashed replica holds a slot.

## lifecycle.go

### `Service.MarkVerified`

A tenant release is released only by a result produced under the tenant rules. Status change and activation are
separate steps: a failed activation leaves it verified-but-inactive, and calling `MarkVerified` or `Verifier.Start`
again heals it.

### `Service.Yank`

Yanking the active release re-materialises the latest other verified one in the same transaction; with none left the
course is unpublished. Running sessions and existing enrollments keep their rows.
ponytail: the replacement's blobs are downloaded while this tx and the course lock are held; yanking an active release
is rare and rendering outside would race a concurrent yank of the replacement. Ceiling: very large bundles hold the
lock for the download time.

### `Service.Pin`

Pins apply to the owning org only; a foreign or unknown course is ErrNotFound, so nothing about it leaks.

## publish.go

### `Attestation`

The verifier skips recipe and code labs; those are covered by CI's `coursegen blocks verify`, so a result with such
skips attests only with `BlocksVerified`. Any other skip is verified by nothing and is never attested.
`ServedImages` (CI always sets it): the labs must have run on the image ids the registry serves.

### `Service.PublishFirstParty`

Bootstrap (a course that does not exist at all) needs the platform org and platform author rows
(`backend/db/fixtures/platform-author.sql`). A course that exists but is not on a bundle is refused: Backfill first.

## service.go

### package

Migration 037 owns the release immutability and transition rules; this package never works around them.

### `Namespace`

Tenant ids derive from (org, key), so they can never equal a first-party id or another tenant's.

### `Service.FindByDigest`, `checkSlug`

Both are scoped so one org never learns another's digests or private course slugs.

### `checkImages`, `checkTenantBundle`

Tenant bundles are untrusted: only `labimages` allowlisted images, no recipe labs, every key under `<course slug>/`
(two courses of one org must not derive the same ids), and no `:` in keys (it is the `canonical.ID` row-kind
separator, so a key could derive another row's id).

### `planBlobs`

Sorted so concurrent ingests lock shared blob rows in one global order.

### `Service.reserveBlobs`

Blob rows are recorded before upload, so a crash leaves a tracked row for the GC instead of an invisible object.

## verifier.go

### `NewVerifier`

Without `labs.IsolatedStarter` and an enforced storage quota every `Start` fails with `ErrNoVerifyRuntime`.

### `Verifier`

Results are not cached across jobs: a digest-keyed cache would be shared between tenants.
`Run` must be running in some replica for queued jobs to progress.
