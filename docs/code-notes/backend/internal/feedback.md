# backend/internal/feedback

## models.go

### `Kind`, `Experience`, `SubjectType`

Must stay in sync with the CHECK constraints on the `feedback` table.

## service.go

### `MentorshipVerifier`

Declared here so `feedback` does not import `mentoring`. A mentor can be rated only by someone they have mentored.

### `Service.Submit`

Subject `module` pairs with kind `helpful` both ways, and only learners enrolled in the lesson's course (in their org)
may vote, so the author-side aggregate counts real learners.

## handler.go

### `Handler.GetMyFeedback`

No answer yet is 200 with null feedback, not 404: the frontend shows the prompt on it.
