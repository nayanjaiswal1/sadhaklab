# backend/internal/activity

## models.go

### `OrgVisible`

What an org admin may see of a member's feed: drops card reviews and annotations (personal, titles are the
learner's own text) and blanks reflection summaries. The learner's own feed is unfiltered.

## repo.go

### `eventsCTE`

- Shared by the feed, window and count queries so the source list is defined once.
- Org-scoped: module progress, enrollments, assessment attempts, reflections. `user_topics` and
  `srs_items`/`completions` have no `org_id` by design and show under any active org.
- Performance relies on per-branch `(user_id, ts DESC)` indexes (MergeAppend). If a branch needs a full Sort, push
  `ORDER BY ... LIMIT` into that branch.
