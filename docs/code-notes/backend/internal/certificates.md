# backend/internal/certificates

## handler.go

### `func (Handler) VerifyCertificate`
Public. A revoked certificate answers 410 with the same body; the frontend fetch accepts 410 (`apiGetPublic`
option `accept`). The revoke reason stays internal.

### `func (Handler) IssueCertificate`
Uses the live permission set, not the JWT `org_role` claim: a demoted admin's token must not skip the
mentor-assignment check.

## models.go

### `type Question`
Same content shapes as assessment, so `assessment.GradeMCQ`/`GradeCoding` and the wire format are shared.

### `type Certificate`
Exactly one of CourseID/ProjectID (`certificates_course_xor_project`).

### `type PublicCertificate`, `type StudentQuestion`
No internal ids in the public payload; no `IsCorrect`, hidden test cases or VerifyFiles/VerifyCommand to students
(`toStudentQuestions`).

## repo.go

### `func (Repo) UpsertFinalTest`
The final test is an `assessments` row (`type='final_test'`) with archived bank questions so they stay out of
pickers. A course row lock keeps it one per course; only changed questions get a new version.

### `func (Repo) CreateAttemptCapped`
Counts and inserts under a row lock so concurrent submits cannot exceed the limit. Answers live on the attempt
row, not `attempt_answers`.

### `func (Repo) IssueCertificate`
Race-free through the partial unique index `uq_certificates_user_course`. `GetCertificateForCourse` does not filter
revoked rows, so a revoked certificate is returned as existing and never reissued.

### `func (Repo) Revoke`
Org-scoped, course certificates only, conditional so a second revoke cannot overwrite the first reason.

## service.go

### `type MentorAuthChecker`
A mentor may award only to a student assigned to them, past or present. Narrow interface to avoid an import cycle.

### `func (Service) IssueByMentor`
Deliberate override of the final-test and threshold gates; enrollment is still required.

### `func (Service) IssueProjectCompletion`
The caller (`workspace.Service.IssueCertificate`) checks project completion and ownership.

### `func (Service) CheckThresholdIssue`
Paid courses also need a completed purchase. Safe to call on every course-page load.
