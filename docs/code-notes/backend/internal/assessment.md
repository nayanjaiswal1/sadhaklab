# backend/internal/assessment

## evaluator.go

### `computeComposite`

The LLM's own composite score is never trusted; it is recomputed from the dimensions.

### `applyInjectionPenalty`

Caps scores at 60 when injection was detected and every score is suspiciously high (>= 95).

## sanitize_transcript.go

### `SanitizeTranscript`

Layer 1 of the prompt-injection defence; also swaps `<` `>` so a transcript cannot break the prompt fence.

## executor.go

### `NewExecutor`

Piston wins over Judge0. With neither, coding grading waits for manual review.

### `pistonExecutor.Run`

A Piston timeout arrives as SIGKILL with no exit code and is told apart only by its status field, so status is
checked first.

## executor_sandbox.go

### `SandboxRuntime`

Local subset of `labs.ContainerRuntime` so neither package imports the other.

### `sandboxExecutor.Run`

`VerifyCommand` must write JUnit XML to `/tmp/mindforge-grade-result.xml` (`sandboxResultPath`). `TestCase.ID`
equals the JUnit `<testcase name>`. Teardown must not be cut short by the grading deadline.

### `writeFile`

Content is base64-encoded, never interpolated into a heredoc (candidate code is hostile).

### `parseJUnit`

Handles a bare `<testsuite>` root (vitest). An expected test missing from the report fails, so crashing the
harness scores nothing.

## grading.go

### `gradeMCQ`

Multi-select is `(correct - incorrect) / totalCorrect` clamped to [0,1], so guessing everything cannot pass.

## grading_queue.go

No "pending manual grading" status exists: the queue is submitted or `eval_failed` attempts with an answer whose
`evaluated_at` is NULL. `evaluating` is excluded (the AI evaluator owns it). A nil `groupIDs` means unscoped; an
empty non-nil slice yields nothing.

## mentor_scope.go

### `mentorAssessmentScope`, `mentorAttemptScope`

Callers without `groups.manage` see only their mentored groups (with descendants). Apply these to new routes
carrying `{assessmentID}` or `{attemptID}`.

## handler_attempt.go

### `attemptPayload`

`SessionToken` is returned only at start or resume; every mutating call echoes it. Opening the attempt elsewhere
rotates it and supersedes the old device.

### `attemptReviewable`

Correct answers and explanations only after the attempt ends (an open attempt already has answer rows). It is an
allowlist: a new status stays hidden.

## session_token.go

### `storedSessionTokens`

The DB holds the SHA-256 of the token. ponytail: the plain token is also matched so attempts started before
hashing survive a rolling update; a hash-length value is only compared by its hash, else a leaked hash would work
as a token. Drop the fallback once no old attempt is in use.

## handler_public.go

### `publicSubmitGrace`, `publicTokenTTLAfterEnd`

Grace absorbs latency and clock skew; the TTL is how long after the time limit the token still opens the result.

### `attemptToken`

Token travels only in the `X-Attempt-Token` header.

### `SubmitPublicAttempt`

The token must belong to this test's code, and the server enforces the time limit the client only displays.

### `publicResultBody`

Score and verdict are omitted entirely unless the test shows results (also on repeated submit).

## repo_public.go

### `PublicAttempt`

The session token is never serialised; the staff list must not show it.

### `CreatePublicAttempt`

Per-(assessment, email) advisory lock makes the attempt-cap count-then-insert atomic.

## service.go

### `SubmitPublicAttempt`

Coding questions grade concurrently. ponytail: no worker-pool cap; hiring tests hold a handful of questions.
Subjective questions are not supported for anonymous candidates (AI cost, `docs/learning/public-tests.md`): not
scored, but counted in max score.

### `Submit`

System submissions (expiry reaper, proctoring auto-submit) have no device session and call `finalizeSubmit`.

## reaper.go

### `AutoSubmitExpiredAttempts`

`SaveAnswer` rejects writes after `expires_at`, so a late run cannot change what is graded.

## repo.go

### `Repo`

Every method touching tenant data takes `orgID` and filters on it.

## repo_attempt.go

### `ListAnswersForGrading`, `ListAttemptQuestions`

Content comes from the version pinned on `attempt_answers.version_id`, so a resume or review after the assessment
is repointed shows what the student began with.

### `GetAttemptQuestionContent`

Scoped through the attempt's answer rows, so content of another attempt's question cannot be fetched.

## repo_assessment.go

### `courseLinkJoin`

The course link is `course_modules.assessment_id`; `parent_type`/`parent_id` are self-reported and never set by
the course builder.

### `ListAssessments`

Lesson knowledge checks are created by `courses.InsertCheckAttempt`, not authored here.

## repo_dashboard.go

### `BlockersBreakdown`

An approximation from hint level (no reason is captured); `Estimated` is always true and the UI must say so.

## repo_eval.go

### `SaveEvaluation`, `SaveSkillScores`, `SavedQuestionResults`

Writes are `ON CONFLICT DO NOTHING` and saved question results are reused, so a retried job neither duplicates
rows nor pays twice. List columns are NOT NULL: save nil slices as empty.

### `FlagIfAnomaly`

Sets `review_required` when a score is over 40 above the rolling average; the caller (`jobs/handlers/eval.go`)
calls it only for injection-flagged answers, so both conditions hold.

## repo_group.go

### `groupStudentIDsSQL` and related fragments

Composed from the `groups` package CTEs: the one definition of "group and subtree". Courses assigned to ancestors
apply to descendants.

### `AssignGroupCourse`, `AcceptInvitation`

Assignment enrolls the subtree's students in one transaction; a later joiner is enrolled on accept. An existing
member keeps their roles.

## handler_group.go

### `AcceptInvitation`

Flush cached permissions: a check before membership may have cached an empty set.

## routes.go

### `RegisterRoutes`

- Group routes are flat `/api/groups/{groupID}/...` paths, never `r.Route`/`Mount` (chi would panic against the
  core groups routes); each has `RequireAccess` plus a permission.
- GETs returning assessment definitions (answer content) are not opened by `assessments.view_results`.
- Invitation accept/decline needs only a signed-in user (not yet a member).

## sanitize.go

### `StudentCodingView`

Explicit allowlist: new `CodingContent` fields stay server-only by default.

### `optionSeed`, `shuffleFor`

Option order is seeded from the attempt id so resume and review match; `orderReview` replays it, never reshuffles.
