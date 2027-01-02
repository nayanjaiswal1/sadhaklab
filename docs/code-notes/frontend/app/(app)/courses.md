# frontend/app/(app)/courses

## actions.ts

### `unenrollCourseAction`

Deletes the learner's progress; the server rejects paid courses with 409. Archiving keeps access and progress.

## page.tsx

### `CoursesPage`

One catalog for members and guests; /courses/browse and /courses/v2 redirect here (next.config.ts).

## [slug]/not-enrolled-notice.tsx

### `NotEnrolledNotice`

Revision, FAQ, reviews and final-test pages show this instead of silently redirecting a non-enrolled viewer.
