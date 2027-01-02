# backend/internal/practice

## repo.go

### `insertItemSQL`
A practice item is question, question_version, assessment_question (owns `position`) and attempt_answer; the text is
also kept in the answer JSON, which reads and the AI review job use.

### `Repo.CreateSession`
The ephemeral assessment slug is unique per (org, slug), hence the random suffix.

## service.go

### `Service.pickQuestions`
Cache-first, shared across users, never serves a seen question; moves one difficulty up before generating. A failed
seen-lookup fails the request, because serving a repeat is the bug being prevented.

### `Service.SubmitAnswer`
Without AI consent the answer is saved but never sent to the model. Feedback failure is non-fatal.

### `Service.CreateSession`
Sessions are created through `interviewprep.CreatePlan`, not a route here.

### `PermUse`
Gates every flow that spends practice/LLM quota, including interview prep.
