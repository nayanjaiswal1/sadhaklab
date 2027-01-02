# backend/internal/orgreports

Every query is scoped to the caller's org; another org's group or course filter is not found.

## engagement.go

### `func (Service) Revenue`
Refunds follow `billing.RefundedCentsSQL` (shared with course analytics). Instructor share sums all instructors,
without affiliate commission. A failed payout releases its earnings (`billing.SettlePayout`), so they show as unpaid.
Unpaid goes negative when a sale is refunded after payout (owed back from later sales).

### `func (Service) InstructorRevenue`
Only the caller's sales and earnings, never a co-instructor's. No permission code: the token's user id is the limit.

## performance.go

### `const performanceRows, minQuestionLearners`
Top-10 lists, no paging; a question needs 5 learners to be called hard, and learners (not retries) are counted.

## skills.go

A skill is a question tag, as in `skillgap`. Only evaluated attempts count.
ponytail: aggregates up to 12 months of answers on every page; move to a monthly rollup when an org's page gets slow.

### `func (Service) MySkills`
Skips assessments with `show_results` off: a percentage would reveal hidden marks.

### `func WriteSkillsCSV`
Reads the first page before writing, so a bad filter still gets an error status.

## report.go

### `const filterListMax`
ponytail: one unpaged list per picker; past 500 groups or courses per org switch to a searchable, paged endpoint.

### `type Row`
Assessment figures cover only courses the learner is enrolled in. No per-lesson reading time exists, so assessment
time is the only time measure.

### `func encodeCursor`
The name is lowercased by Postgres, never Go, so cursor and ORDER BY fold case alike.

## overview.go

### `func (Service) Overview`
Days are UTC. Quiet = active `learner` members idle `quietDays` who joined before that.
ponytail: member history is rebuilt from `joined_at` of currently active members and `last_active_at` spans all orgs;
add a daily per-org snapshot if exact history is needed.
