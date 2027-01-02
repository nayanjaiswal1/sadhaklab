---
name: ai-bug-guard
description: Mandatory pre-flight and post-flight checklist for ANY code change (feature, fix, refactor, UI, API, migration, deploy config, tests). Prevents the recurring AI-code bugs found in the user's bugfix log - duplication, FE/BE contract drift, happy-path-only code, deploy/env blindness, tenant/security gaps, desktop-only UI, unbounded lists, domain-invariant errors, dead code, stale framework knowledge, fake tests. Use on every coding task.
---

# ai-bug-guard

Run PRE before writing code and POST before saying "done". Apply only the lines relevant to the change; report a violation
only if found. Repo rules are in `CLAUDE.md`; this list is what agents still get wrong.

## PRE
1. **Reuse** (the top bug, about 25%): grep for an existing helper, component, type or constant (decodeJSON, claims, balance math,
   tabs, icons, cursor codecs, column lists). If the logic would exist twice, hoist it to one place in this change; export an
   unexported helper instead of copying it.
2. **Contract first**: open the other layer's real DTO, handler or type. Never guess field names, envelopes (paginated or
   array), value ranges (0-1 or 0-100) or id types. Prefer generated or shared types.
3. **Current docs**: for version-sensitive features (Tailwind, Next, model ids) check the installed version, not memory.
4. **Spec gaps**: missing copy, numbers, pricing or product claims: ask, or use neutral placeholders marked as such. Never invent
   business content.

## WRITE
5. **Failure paths**: no swallowed errors (`_ =`, `.catch(()=>{})`); `allSettled` for non-critical parallel calls; handle API down,
   empty, null, 4xx/5xx, webhook retries, idempotency. A DB error is not a user error.
6. **Boundary types**: empty string into a uuid param, nil slice to JSON null, text-uuid joins, UTC `toISOString` date shifts,
   int/float money.
7. **Security and tenant**: every read and write scoped by org or user; authz on every endpoint; no secrets, placeholder domains or
   `0.0.0.0` URLs committed; consent and feature flags checked; hash with salt; dev seeds never run in prod. Ask: "as another org,
   or signed out, how do I read this?"
8. **Scale**: lists paginated and bounded; no N+1; no serial awaits where parallel works; stream big exports; no
   `router.refresh()` or refetch-all in loops.
9. **Domain invariants**: state the invariant (a transfer credits both sides, no double counting, partial or full period) and check
   the math against it.
10. **UI**: works at 390px and in dark mode; contrast of toggles, buttons, charts; menus stay on screen.
11. **Deploy**: nothing written to ephemeral disk; env from config; no stale committed `dist`; migrations safe on the live DB; no
    circular imports at boot.

## POST
12. **Run it**: compile, type-check, lint, and run the changed path for real. View UI changes. Say exactly what was not verified.
13. **Tests** fail when the behaviour breaks, test the real function (not a copy) and never touch real data.
14. **Prune** what you replaced: dead code, unused imports and exports, the old module beside the new one, parsed but unused flags.
    `bash scripts/check-deadcode.sh` (Go) and `cd frontend && bun x knip` must not list anything you touched.
15. **Dedupe**: grep again for the logic you just wrote; merge if it exists elsewhere.
16. **Log**: after a confirmed fix or refactor, append to `C:\Users\jaisw\bugfix-log.md` (explicit UTF-8, never edit old entries).
    Name the class above if the bug fits one.

## Output
End with one line: `ai-bug-guard: <checks that mattered / violations fixed / not verified>`.
