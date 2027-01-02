# backend/internal/learnhub

## repo.go

### `const statsQuery`
One query for all Learn hub card counts. Each subquery copies the WHERE scoping of that domain's own list endpoint
(courses enrollments, assigned assessments, highlights, due cards, paths, roadmap, prep plans, interview posts), so a
change to one of those filters must be mirrored here.
