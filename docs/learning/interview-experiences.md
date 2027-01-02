# Interview Experiences

Board of company/position-tagged interview posts: anyone can add rounds and Q&A, discuss in nested threads and vote.
Not the assessment interview features.

## Where it lives
- `backend/internal/interviewexp`, `/api/interview-exp/...`, pages `/interview-exp`, `/interview-exp/faq`.
- Feature flag `interview_exp` (off by default), permission `content.interview_exp` on every route, reads included.
- Tables `interview_exp_*`; comments in `comments`, votes in `content_reactions`.

## Rules
- Platform-wide: no `org_id`, deliberately, so a thread is useful to every org. Do not add org filtering.
- Any permitted user may add a round or Q&A to any post. Q&A is edited or deleted by its author or a platform super
  admin; a comment is edited by its author only, deleted by author or super admin.
- Deletes are soft.

## Data
- A post may have no rounds; Q&A with null `entry_id` hangs off the post.
- Comment nesting depth is unlimited.
- Vote score is summed on read. ponytail: no stored counter; add one only if it shows as a bottleneck.
- FAQ page: every Q&A, ordered by vote score (stands in for "frequency"), grouped by first tag, with per-user
  `todo`/`done`/`revisit` and star in `interview_exp_qna_progress`. No spaced-repetition scheduling.

## Limits and open problems
- BUG: voting fails. `Repo.Vote` writes `target_type` `qna`/`comment`, but the `content_reactions` check constraint
  allows only `group_message` and `interview_exp_qna`; `ListFaq` reads `interview_exp_qna` while `GetPostDetail` reads
  `qna`/`comment`. The unique key includes `reaction`, so a fix must also remove the opposite vote.
- FAQ returns at most 500 rows.
- Rounds have no edit or delete route.

## Not built
LinkedIn import (text is pasted to an AI client, which posts through the API).
