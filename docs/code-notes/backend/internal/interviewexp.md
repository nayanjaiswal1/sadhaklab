# backend/internal/interviewexp

## models.go

### `type Post`

No `org_id` on purpose: this content is platform-wide and reads are never tenant-filtered. Routes only require
the `content.interview_exp` permission. See `docs/learning/interview-experiences.md`.

### `type Comment`

Nesting depth is deliberately unlimited (wiki comments cap at one level).

## handler.go

### `func (Handler) UpdateQna`

Because content is cross-org, only platform super admins may moderate others' posts (also `DeleteQna` and
`DeleteComment`).

## service.go

### `var voteTargets`
The API says `qna` and `comment`; the table shares `target_type` with other features, so the stored names are longer.
Every read and write goes through this map.

### `func (Repo) Vote`
Delete and insert in one transaction because the unique key includes `reaction`. The advisory lock keeps two quick clicks
from leaving both an up and a down vote.

### `func (Service) CreateEntry`

Any member may add a round to any post, not only its author.
