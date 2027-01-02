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

### `func (Service) CreateEntry`

Any member may add a round to any post, not only its author.
