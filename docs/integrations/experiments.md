# Experiments

A/B tests defined in code next to the page that reads them, so none can exist that nothing uses.

## Where it lives

`definitions` in `backend/internal/experiments/service.go`, `getVariant(key)` in `frontend/lib/experiments.ts`.
A super admin starts and stops them under Platform > Experiments; both are audited.

## Rules

- The variant is `feature_rollout_bucket(user, 'exp:' + key)` split evenly: it never changes for a person and differs
  between experiments.
- `experiment_exposures` gets one row per person on first sight. Before a start and after a stop everybody gets
  `control`.
- A conversion is any course enrolment between the first exposure and the stop.
- `ponytail:` even splits and one goal. Add weights or goals when an experiment needs them.

To add one: add a definition, call `getVariant(key)` in a server component, render the variants.

Percentage rollout of features is separate: `rollout_pct` under Platform > Feature groups.
