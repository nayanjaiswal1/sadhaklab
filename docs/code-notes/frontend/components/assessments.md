# frontend/components/assessments

## coding-console.tsx

### `CodingConsole`
Results are zipped to `sampleCases` by index; both must stay the non-hidden cases in the same order.

## coding-question.tsx

### `CodingQuestion`
Run only executes non-hidden sample cases and never affects grading; grading happens at final Submit.

## experience-report-prompt.tsx

### `ExperienceReportPrompt`
`subject_id` is the attempt id, not the assessment id.

## test-runner.tsx

### `markSupersededIfNeeded`
Another device/tab took the attempt: lock this window permanently; it must not write again.

### `flush`
Failed saves stay in `answerSync` and are retried before submit. Submit flushes the current answer first, or the
last answer is never stored. Time-up and policy submits cannot wait: the server closes the attempt either way.

### fullscreen and devtools overlays
Must stay fully opaque so questions cannot be read; question text is `select-none` against copying.
