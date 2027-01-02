# backend/internal/privacy

## repo.go

### `exportQueries`
Curated sections, each scoped to the caller's userID and never joining other users' data; every other user-FK table
is swept from the live catalog. `exportSkippedTables` covers curated ones and secret material that must not leak.

### `retainedUserTables`
Every `ON DELETE CASCADE` child of users is erased unless listed here with a reason (tax records, consent proof, org or
shared records), so a new table is erased by default. Rows are anonymised because the users row is scrubbed.
`session_attendance`, `homework_submissions` and `peer_reviews` belong to the group's record.

### `Repo.AnonymizeAndDeletePII`
One transaction: delete, anonymise (never hard-delete: `ON DELETE RESTRICT` references), deactivate, revoke
sessions. Capture blobs are deleted before commit so a storage failure rolls back and can be retried.
GitLab access is queued for revocation before the connections are deleted.
Read the old email first (`project_interests` is keyed by it). Order matters: changing the email locks the user row
against a refresh's new token, so an in-flight refresh must finish first.

### `Repo.ErasedUserIDs`
Backup scripts keep this list outside the DB so a restore can replay erasures (`docs/ops/backup-dr.md`).

### lab recordings and attachments
They cascade from users, so export and erasure need no list. The export has recording details, not terminal output.
Stored objects are removed via `lab_recording_tombstones` (delete trigger), so erasure works with storage down.

## settings.go

### `ErrAIConsentRequired`
Every AI path that sends user text to a provider must check consent (`HasAIConsent` / `RequireAIConsent`).

### `Nominee`
DPDP s.14 nominee.
