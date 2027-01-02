# User flows on sadhaklab.in

The flow ids (V/L/S/O/I/M/C) that `e2e/tests` is written against. Found in QA on 12-13 December 2026; `#N` is the issue in
`nayanjaiswal1/lms` (label `qa`) a test guards.

## Where it lives
`e2e/` (see `e2e/README.md`), routes in [SITEMAP.md](SITEMAP.md), later checks in [RETEST-2026-12-23.md](RETEST-2026-12-23.md).
Which issues are still open is `OPEN_ISSUES` in `e2e/src/issues.ts`, not this page.

## Rules
- Production is shared: tests only read unless `E2E_ALLOW_WRITES=1`. Never create accounts, send mail, press site-wide staff
  controls (site status, pricing, feature flags, labset import) or make MCP writes on a real account.
- The issue numbers below are regressions that happened once; keep each one from coming back.

## Visitor
| Id | Flow | Guards |
|---|---|---|
| V1 | Landing `/`: Individuals/Organizations, cards, paths, FAQ, Start free | 581 589 593 615 622 642 |
| V2 | `/org`: pricing and role matrix | 580 613 614 |
| V3 | `/demo/tour` from the login page; course cards | 591 596 |
| V4 | `/courses` filters, course and public lesson preview | 590 604 605 631 |
| V5 | `/paths`, a path, tick rows | 562 606 607 |
| V6 | `/login` + Turnstile to `/dashboard`, `?next=` kept; legal pages and `/contact` navigable | 560 570 610 611 612 |
| V7, V8 | `/register` (age and terms gate), `/forgot-password`; not submitted | 595 |

## Learner
| Id | Flow | Guards |
|---|---|---|
| L1 | First sign-in: terms, goal setup, dashboard, email recap prompt | 573 618 |
| L2 | Navigation and Ctrl K search | 569 620 |
| L3 | Browse `/courses`, enrol once even on double click | 616 617 630 667 |
| L4 | Read a lesson, sidebar, contents, language switch | 568 608 609 641 646 670 671 672 674 680 686 |
| L5 | Knowledge check: answer, hint, explanation; answers survive reload | 632 645 689 690 692 699 |
| L6 | Mark complete after all checks; XP and progress update | 586 587 666 685 691 |
| L7-L9 | SQL sandbox, Java code box, Python coding challenges | 676 698 |
| L10, L11 | Launch a lab; lab-gated lesson | 572 594 644 647 665 677 687 |
| L12 | 100 Days of DevOps day 1 to completion unlocks day 2 | 673 675 |
| L13 | Outline "mark lab done" must not grant XP without the lab | 679 |
| L14-L16 | Section quiz, result and review, `/assessments` | 598 599 600 643 683 684 688 693 694 |
| L17 | Save a lesson note and reload | 565 681 |
| L18 | Interview Prep lessons and case studies | 669 678 700 |
| L19 | `/learning`, `/diary`, `/paths`, `/captures`, `/labs` reachable; 404 page's home link | 562 601 602 603 619 648 649 650 |
| L20 | Edit profile, skills, social links | 566 567 575 576 621 623 624 629 |
| L21 | Public profile switch, `/u/<handle>`, nominee | 577 578 625 |
| L22 | Preferences autosave, time zone, weekly goal | 592 626 627 |
| L23 | `/billing` | 579 628 651 |
| L24 | Course review (not submitted) | 588 |

## Staff, org, instructor, mentor
| Id | Flow | Guards |
|---|---|---|
| S1 | `/platform` overview: tickets, signups, jobs, backups | 561 574 585 636 639 640 |
| S2, S8 | Users and staff rules: 2FA required, staff cannot change themselves or other owners | 559 597 |
| S3 | `/platform/orgs`, open an org | 571 |
| S4-S7 | What's new (drafts, link validation), email log, payments, jobs and AI usage | 563 564 582 583 584 633 634 635 637 638 |
| S9, S10 | Site-wide controls (not pressed), sign-in records | 570 |
| O1-O4 | Owner/admin first sign-in, `/org/settings`, `/org/create`, members/batches/invites/roles/audit (owner and admin see the same) | 652 653 |
| I1, I2 | Find teaching tools, create a draft course | 654 655 |
| M1-M4 | `/mentoring`, own mentor profile (no self-booking), book a session, conversations | 656 |

## MCP connectors (read-only)
| Id | Flow | Guards |
|---|---|---|
| C1-C3 | `get_learning_context`, `get` read actions, notebook data | 657 659 660 661 662 663 664 |
| C4 | `apply` op `knowledge` schema | 658 |
| C5, C6 | Basic Memory `bm_project_list`; writes and `/mcp` page not exercised | |
