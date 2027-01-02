# backend/internal/groups

## capacity.go

`max_members` caps student seats only (NULL = no limit; mentors take none). Every seat change locks the group
row (`lockCapacity`, `FOR UPDATE`) in its transaction so concurrent adds cannot overfill. Overflow goes to
`group_waitlist`, ordered by `added_at` then user id. The waitlist is drained before an add, so new people
queue behind those already waiting, and after seats free up. Lowering the cap evicts nobody.

### `func (Service) AddStudents`

Returns `added`, `waitlisted` and `skipped` instead of a 409 because the CSV import uses the same call and one
duplicate must not fail the rest.

## members.go

### `func (Service) RemoveMentor`

Lead protection (`protectLead`, true below manager) is part of each write's own statement, so a lead appointed
between check and write cannot slip through. `LevelHead` sits between mentor and manager, so
`RequireAccess(LevelManager)` routes elsewhere still exclude heads.

## repo.go

### `func (Service) Move`

Per-org advisory lock: two concurrent opposite moves serialize and the second fails the cycle check.
The moved subtree is enrolled in the new ancestors' courses.

## routes.go

### `const groupPath`

Register full flat paths, never `r.Route`/`Mount` on this prefix: other packages add `/api/groups/{groupID}/...`
routes to the same router and chi panics on a duplicate mount.

### `func (Handler) Mount`

The group tree is core structure; do not put it behind a feature flag.

## subtree.go

### `func SubtreeCTE`

The single definition of "a group and everything below it"; every module scopes with it.
`ponytail:` adjacency list + recursive CTE is fine for hundreds of nodes per org (depth <= 4); past about 10k
nodes authz p95 grows, then move to a trigger-maintained `path uuid[]` column with a GIN index.

## image.go

### `func (Handler) deleteImage`

Quota bytes are released only after the object is gone. Images with no ledger row release nothing.
