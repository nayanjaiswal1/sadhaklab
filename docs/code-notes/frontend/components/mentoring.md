# frontend/components/mentoring
## issue-certificate-control.tsx
### `IssueCertificateControl`
Manual award that bypasses the final-test and threshold gates, for cases automatic paths miss (offline assessment).
## mentor-feedback-section.tsx
### `MentorFeedbackSection`
Hiding the review form is UX only: feedback.Service.Submit rejects a rating unless `HasBeenMentoredBy`.
## mentor-hero.tsx
### `bookingAction`
The booking control is a slot because a feature component may not import another feature's components (eslint boundaries).
## message-mentor-button.tsx
### `MessageMentorButton`
DM with any mentor, independent of ticket assignment (unlike ticket chat).
