# Topic state: paths and notebook

A **topic** is the single unit: a path is an ordered, scheduled list of topics, and notes, star, done and revision
live once, on the topic.

## Where it lives

`backend/internal/topics` owns topic state (`DoneSQL`, `SolvedSQL`, `SetState`, `SetStarred`, `SetSubject`,
`SaveNote`, `SaveQuestionNote`, `SyncFromPoints`). Table `user_topics` (`user_id, topic_key`), migrations 004-006.

## Rules

- `path_items.topic_key` = notebook `concept_key` (the API still says `topic_tag`, `is_starred`, and `notes` as TipTap
  JSON). User-made items with uuid keys open a notebook topic named by that uuid.
- Done is per topic, on every path and in the notebook. There is no per-sheet done state.
- One status enum: `new, learning, gap, stuck, taught, fixed, known, mastered, suppressed`. Done = taught, fixed,
  known, mastered; solved also counts `gap`. A tick sets `known`.
- `SyncFromPoints` sets the status from the topic's points (stuck > gap > all mastered > all done).
- Notes live only in `concept_sections`: a path note carries `path_id` (the path it was first written from); a question
  note is a block linked by `concept_links` (`ref_type='question'`). Buddies with note sharing on see only blocks whose
  `path_id` is the shared path.
- Revision dues are not merged: points use `srs_items` `subject_type='point'` (`concept/point`), path revisions use
  `subject_type='problem'` (topic key) plus `user_topics.revision_at`. A topic-level due has no point to move to.
- `user_topics.subject` follows notebook moves and is only a fallback for path items; the concept list is built from
  points and sections. Renaming a topic does not move its `user_topics` row.
- Profile and rewards "solved" counts include only topics in one of the user's paths. Activity path events are one per
  topic, not per path.
- The 006 down migration restores dropped columns empty; data comes back only from a backup.
