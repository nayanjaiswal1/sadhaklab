# frontend/components/courses/wizard

## certificate-rule-form.tsx

### `CertificateRuleForm`
Completion-percent auto-issue, independent of the final test; paid courses also need a completed purchase
(checked server-side). Saved by its own PUT.

## final-test-tab.tsx

### `FinalTestTab`
One final test per course, saved on its own (`PUT /api/courses/:id/final-test`), outside the wizard diff.
