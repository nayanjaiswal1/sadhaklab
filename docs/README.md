# Documentation

Each page covers one feature or job: what it does, its API, its tables and its rules.

- **Starting a task:** read [CLAUDE.md](../CLAUDE.md), then only the page for the feature you change.
- **Finding code:** search the generated [code index](index/README.md): routes, pages, files and exports.
- **Why a line is the way it is:** read its [code note](code-notes/README.md); the code itself has no comments.

## Core

| Page | Covers |
|---|---|
| [overview](core/overview.md) | Vision, roles, tenancy, response format |
| [infrastructure](core/infrastructure.md) | Environment, AI rules, payments, data retention, outbound request guard |
| [auth](core/auth.md) | Sign-in, sessions, MFA, step-up, privacy rights |
| [multi-account](core/multi-account.md) | Several accounts on one device |
| [sso](core/sso.md) | OpenID Connect and SAML |
| [rbac](core/rbac.md) | Permission codes, roles, the engine |
| [orgs](core/orgs.md) | Organizations, members, invites, domains |
| [tenant-row-security](core/tenant-row-security.md) | The database's own check on organization data |
| [flow-map](flow-map.md) | Each feature from page to table |
| [erd](erd.md) | Database tables (generated) |

## Learning

| Page | Covers |
|---|---|
| [courses](learning/courses.md) | Courses, sections, lessons, enrolment, sequential unlock |
| [learning](learning/learning.md) | Challenges, quizzes, spaced repetition, certificates |
| [paths](learning/paths.md) | Lists and roadmaps, schedules, buddies |
| [public-paths](learning/public-paths.md) | Guest progress, anonymous stats, public MCP |
| [subject-notebook](learning/subject-notebook.md) | Concept pages and their sections |
| [topic-state](learning/topic-state.md) | How paths and the notebook share one topic state |
| [knowledge-memory](learning/knowledge-memory.md) | What a learner knows, and what to ask next |
| [tutor-memory](learning/tutor-memory.md) | What the AI tutor remembers between sessions |
| [learning-journal](learning/learning-journal.md), [captures](learning/captures.md), [diary](learning/diary.md) | Personal notes; the diary is API only |
| [activity](learning/activity.md), [analytics](learning/analytics.md) | Activity feed and reports |
| [contests](learning/contests.md), [code-similarity](learning/code-similarity.md) | Ranked coding contests, copied-code flags |
| [interview-practice](learning/interview-practice.md), [interview-experiences](learning/interview-experiences.md) | AI-graded answers, shared interview stories |
| [system-design](learning/system-design.md) | System design practice |
| [wiki](learning/wiki.md) | Spaces, pages, versions |
| [public-tests](learning/public-tests.md) | Public tests without an account |

## Labs

| Page | Covers |
|---|---|
| [labs](labs/labs.md) | Runtime, sessions, verification, AI lab drafts |
| [debug-labs](labs/debug-labs.md) | Broken-app labs, the lab builder, adding from the library |
| [labs-audit](labs/labs-audit.md) | Open findings and lab host setup |
| [100-days-devops](labs/100-days-devops.md) | Course design; image findings in [spikes](labs/100-days-devops-spikes.md) |

## Teaching and teamwork

| Page | Covers |
|---|---|
| [live-and-cohort-features](collab/live-and-cohort-features.md) | Live updates, discussions, access rules, homework |
| [session-booking](collab/session-booking.md) | Mentor sessions |
| [private-teacher](collab/private-teacher.md) | One teacher and their students |
| [calendar-schedules](collab/calendar-schedules.md) | Group, course and lesson dates in the calendar |
| [project-workspace](collab/project-workspace.md) | Team projects, GitLab, releases |

## Money

| Page | Covers |
|---|---|
| [billing](money/billing.md) | Tax, invoices, payouts, referrals, gifts, subscriptions |
| [entitlements](core/entitlements.md) | Plans, seats, quotas |
| [regional-pricing](money/regional-pricing.md) | Discounts by country |

## Integrations and content

| Page | Covers |
|---|---|
| [ai-connector](integrations/ai-connector.md) | MCP server and its tools |
| [webhooks](integrations/webhooks.md) | Signed events |
| [experiments](integrations/experiments.md) | A/B tests |
| [content-pipeline](content/content-pipeline.md) | Bundle folders, `mf`, releases |
| [course-recipe](content/course-recipe.md) | Writing a course, from draft to publish |
| [content-repo](content/content-repo.md), [shared-kit](dev/shared-kit.md) | The two private repos this one uses |

## Development

| Page | Covers |
|---|---|
| [make-targets](dev/make-targets.md) | Everyday commands |
| [migrations](dev/migrations.md) | Migration rules, the baseline, known schema limits |
| [local-k3s-dev](dev/local-k3s-dev.md), [dev-box-runbook](dev/dev-box-runbook.md) | Local cluster, development server |
| [frontend-gotchas](dev/frontend-gotchas.md), [ai-pattern-learnings](dev/ai-pattern-learnings.md) | Mistakes to avoid |
| [i18n](dev/i18n.md) | Languages and right-to-left |
| [model-routing](dev/model-routing.md) | Which AI model to use for which work |

## Operations

| Page | Covers |
|---|---|
| [deploy-single-server](ops/deploy-single-server.md), [deploy-kubernetes](ops/deploy-kubernetes.md) | The two ways to deploy |
| [release](ops/release.md), [staging](ops/staging.md) | Versions, releases, rollback, testing a deploy first |
| [rebuild-from-scratch](ops/rebuild-from-scratch.md) | Production on a new server or domain |
| [public-domain](ops/public-domain.md) | Cloudflare Tunnel and new domains |
| [backup-dr](ops/backup-dr.md) | Backups, restore drills, disaster recovery |
| [server-hardening](ops/server-hardening.md) | Closed network, encryption, database users |
| [object-storage](ops/object-storage.md), [database-scaling](ops/database-scaling.md) | Uploaded files, connection pools and replicas |
| [ops-alerts](ops/ops-alerts.md), [email-delivery](integrations/email-delivery.md) | Alerts to operators, how email failures are handled |
| Runbooks | [alerts](ops/runbooks/alerts.md), [disk pressure](ops/runbooks/disk-pressure.md) |

## Testing

| Page | Covers |
|---|---|
| [e2e](../e2e/README.md) | Playwright suite |
| [user flows](qa/FLOWS.md), [site map](qa/SITEMAP.md) | What the suite covers |
| [load and accessibility](qa/load-and-accessibility.md) | k6 and axe; [CPU baseline](qa/cpu-per-request-2026-12-25.md) |
| [tenant isolation checklist](qa/tenant-isolation-checklist.md) | Checks between organizations |
| [retest 23 Dec 2026](qa/RETEST-2026-12-23.md) | Results behind the newest tests |

## Designed, not built

[interview board and load test](planned/interview.md), [Google Calendar sync](planned/calendar-sync.md)
