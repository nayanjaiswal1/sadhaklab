# backend/internal/ai

## prompts.go

### `SubjectiveEvalSystemPrompt`

Adversarially hardened: a candidate's attempt to override scoring counts against them. Keep that when editing.

### `BehavioralQuestionSystemPrompt`, `BehavioralReviewSystemPrompt`

Output shape must match `InterviewQuestionSystemPrompt` / `InterviewReviewSystemPrompt`: one code path parses both.

### `MRCodeReviewSystemPrompt`

Feedback only, posted as an MR note; never suggests or performs a commit (students are there to learn).

### `RoadmapSystemPrompt`, `RevisionPlanSystemPrompt`

The server matches the output against real catalog and module ids afterwards, so the model must never invent a
URL, resource or `module_id`.

### `WorkspaceInterestRankSystemPrompt`, other `Workspace*SystemPrompt`

Untrusted text goes inside `@@@APPLICANT_DATA@@@` delimiters with that literal stripped from it; suggestions are
never auto-applied; replies are strict JSON. Ranking never sees applicant name or email.
`WorkspaceAssigneeSuggestSystemPrompt` gets only first names, track and self-reported skills (no PII) and is not
cached because WIP changes constantly.

### `LearnerMemoryBlock`

The stored note is learner-steered model output: fenced as untrusted, fence tags stripped from its text
(`TestMemoryBlockCannotCloseItsFence` in `internal/tutormemory`).
