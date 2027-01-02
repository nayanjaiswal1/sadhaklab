# backend/internal/topics

One owner of a user's state on a topic (`user_topics`). Feature doc: [topic-state.md](../../../learning/topic-state.md).

## topics.go

### `IsSolved`
Solved = done plus `gap`: a gap topic was finished once and is due again, so it keeps its revision schedule.

### `SyncFromPoints`
A done topic is not pulled back to `learning` by a new unattempted point; only `stuck` or `gap` moves it.

### `SaveNote`
- `path_id` is the first path the note was written from (buddy note sharing filters on it); later edits keep it.
- `ponytail:` one path note per topic, not per path; put `path_id` in the fingerprint to split them.
- Trigger `learn_path_from_section` skips source `path`, so a path note never adds the topic to "Learn with AI".
- User-made path items use a uuid topic key, so their note creates a notebook topic named by that uuid.

### `SaveQuestionNote`
Looked up by user and fingerprint only, not concept, so the note follows a question moved to another concept.

### `SetSubject`
Mirrors where the topic's notebook page sits. `ponytail:` renaming a topic key does not move its `user_topics` row, so
a renamed topic starts fresh in paths.
