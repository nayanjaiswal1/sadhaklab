# backend/internal/courses

## delete.go

### `deleteBlockersSQL`, `deleteDetachSQL`

Most FKs to courses cascade, so a plain DELETE would silently wipe purchases, certificates and progress; each blocker
row refuses that. Course docs block because detaching the space would show them to the whole org. A coupon that named
only this course is switched off (with no courses it would apply to all).

### `Repo.DeleteArchivedCourse`

Runs with `tenant.AllOrgs` so another org's row is seen and blocks (cascades ignore row security); the course is still
matched on org_id. Stored files are deleted after commit, and only those no other course uses.

## handler.go

### `NewHandler`

`rdb` backs the per-user coupon limit: the IP-keyed rate limit cannot, because browser calls all arrive from the
Next.js server's address.

### `Handler.GetCourse`

`/api/courses/{x}` accepts a slug or an id (a slug once caused a 500).

### `Handler.ListCourses`

`role=instructor` means "courses I author". The edit pages resolve by slug (`GET /api/courses/by-slug/{slug}`) and
gate on `courses.edit`: filtering by creator 404'd other editors.

### `validStorageKey`, `Handler.checkModuleRefs`

Keys and assessment ids must belong to the caller's org, or an author could point a module at another tenant's data.

### `CoursePurchaser`

Declared here to avoid a cycle: `mentoring` imports `courses`.

## handler_anon.go

### `Handler.MigrateAnonProgress`

Safe to call twice (enroll and completion are idempotent). Only `is_public` courses are importable.

## handler_student.go

### `clientCompletableModuleTypes`

Lab and assessment modules complete only through server-verified events, so a client cannot PATCH them done. A notes
module with a required lab or knowledge check is also gated server-side.

### `Handler.StartCheckout`

Never grants access: only a webhook-confirmed purchase does. Shares the coupon-attempt budget with preview because
checkout also answers "is this code real?".

### `Handler.limitCouponAttempts`

Keyed on user, not IP (all browser calls share the Next.js server's address).

### `Handler.RefundPurchase`

Staff-only (`payments.manage_refunds`), never self-serve: a human reviews before money moves.

### `Handler.RecordCheckAttempt`

MCQs are graded server-side. `sql` questions have no server executor, so `ClientCorrect` is trusted for them only.

## knowledgecheck.go

### `RedactKnowledgeChecks`

Answer keys and explanations must not reach a learner before they answer. Learner reads rebuild blocks from an
allowlist (new authoring fields stay server-side by default) and drop an unparsable block (fail closed). The
explanation is returned with a correct attempt, or after `explainAfterWrongTries` misses.
ponytail: sql questions are graded in the browser (no server SQL executor), so their starter/solution/explanation
must ship; revisit when one exists.

### `KnowledgeCheckQuestion.MarshalJSON`

Wire allowlist (id, type): storage and grading use `storedKnowledgeCheck` to keep the answer key.

## next_topic.go / repo.go

### `maxNextTopicCandidates`

ponytail: newest 200 free courses are ranked in Go; push scoring into SQL if a catalog outgrows it.
Paid courses are excluded: a suggestion must never route into checkout.

## repo.go

### `Repo.ListCourses`

Without `role=instructor`, status is forced to published whatever the query says; `archived` needs `courses.delete`.

### `contentHoursSQL`

Lists sum live lesson durations; `GetCourse` keeps the authored `estimated_hours` because the editor saves it back.

### `Repo.ListPublicCourses`, `Repo.GetPublicCourseBySlug`

Anonymous, no org scope: must only return published `is_public` rows. Slug is unique only per org, so the oldest wins.

### `Repo.listCourseModulesBySection`

`?lesson={moduleID}` returns the whole outline but only that body: all bodies made a 260-lesson course 3.9 MB per
lesson switch and pushed the public tree past Next.js's 2 MB data-cache limit. Without `lesson` all bodies are
returned (the editor needs them).

### `Repo.CreateModule`

Position is left unset: the trigger `course_modules_lock_section_trigger` (migration 013) assigns MAX+1 under a
per-section lock, serialising every insert path.

### `Repo.InsertModuleTx`, `Repo.LockSectionForOrg`, `Repo.ShiftModulePositionsTx`

Attach locks the section, then shifts positions, then inserts with an explicit position. The bulk shift is safe only
because `course_modules_section_id_position_key` is DEFERRABLE INITIALLY DEFERRED.

### `releaseModuleAsset`

A file's quota and object are kept while a live module or a soft-deleted one pinned by a content release serves it.

### `Repo.SetNotesModuleLab`

The lab must be the org's own or a platform library lab, matching `labs.Repo.GetLabByModuleID`.

### `Repo.UpsertProgressCompleted`

Returns "was already completed" from the same statement snapshot, so XP is awarded once under concurrency.

### `pinnedModuleFilter`

One definition of the progress denominator: a release-pinned enrollment counts that release's modules. The subquery
must not reference the outer `e`/`cm`, or Postgres re-reads the manifest per module (712 ms vs 3.5 ms, 290 modules).

### `Repo.InsertCheckAttempt`

Every submit is its own attempt with one answer, keeping history append-only under the one-answer-per-attempt key.
It serialises first-use creation and numbering per module. Generated rows are archived to stay out of question banks.

### `copySectionsAndModules`

Source and copy rows are matched by position (unique per course and section). `lab_id`/`lab_is_required` must be
copied or forked labs go dead; labs are referenced, not copied.

## repo_analytics.go

### `courseProgressCTE`

"Completed" is computed from live (non-deleted) modules, not `enrollments.completed_at`; it does not apply the
release pin that `pinnedModuleFilter` does. A course with no modules has no completers.

### `Repo.ownsCourse`

Every per-course analytics query calls it first, so a foreign course id never surfaces another tenant's numbers.

## service.go

### `Service.CompleteModule`

The single path that writes `completed` progress; XP/badges are one-time per module.

### `Service.GetCourseDetailForViewer`

The tree is unredacted until the enrollment check; never return it earlier. Reads run concurrently because serial
round trips made this the slowest call on lesson navigation.

### `Service.restrictTreeForViewer`, `Service.lockTree`

Non-enrolled viewers of a published course get structure plus free previews only (unpublished: ErrNotFound). With
`enforce_sequential`, locked modules' bodies and lab/assessment links never reach the client.

### `Service.checkUnlocked`, `Service.CheckModuleAccess`

Authors and org staff bypass sequential locks. Other packages (labs) gate on `CheckModuleAccess`.

### `Service.PresignedUploadURL`

Quota is reserved for the declared size and the POST policy is capped to it.

## related.go

### `rankRelatedCourses`

Each signal is divided by its max among candidates (max 0 gives 0, never NaN); ties break by title for stability.

### `Service.courseSimilarity`

Goes through `embedcache` (provider called only for changed texts). Any failure returns nil so ranking continues
without similarity.

## lesson_helpfulness.go

### `rateHelpfulness`

The SQL ordering in `Repo.LessonHelpfulness` repeats the same integer formula; change both together.

## geo_rules.go

### `Service.geoDenied`

Courses without rules return before staff/enrolment lookups. Staff (`courses.edit`) and already-enrolled learners
skip the check. Refused courses are excluded from both bundle enrol and the purchase list.

## video_store.go

### `NewVideoStore`

`EnsureBucket` of the kit's public client must never run on the video bucket: it sets a public-read policy. Failing to
create the bucket is logged, not fatal.

### `probeURL`

Ranged GET instead of HEAD (one request gives size, type, first bytes). Transport errors are replaced with plain text
because Go puts the full signed URL in them.
`ponytail:` belongs in the kit's storage client once it grows a `Stat`.

## video.go

### `isVideoKey`

`orgs/<org>/videos/...` selects the bucket. Clients can never set such a key (create/update refuse it).

### `looksLikeVideo`

Content-Type is whatever the uploader claimed, so the bytes decide; QuickTime is refused (most browsers cannot play
it). `ponytail:` container check only; codecs are checked by the author's browser reading the duration before upload.

### `videoFailedRetention`

A failed object is deleted at once and again a day later: the presigned POST stays valid, so a late upload could
restore it.

### `Repo.settleVideoUpload`

Only an `uploading` row settles, under a row lock, so the browser call and sweep cannot both attach. A new upload
fails older unfinished ones so the sweep never attaches an old file over a new one.

## watch.go

### `watchCompleteWatched`

45%: at 2x a full viewing takes 50% real time; the rest is slack for lost heartbeats. Furthest position alone is not
enough because dragging the slider reaches it.

### `Repo.recordWatch`

Watched time is capped by time since the last heartbeat, so retries are harmless. Completed status is kept on rewatch.
