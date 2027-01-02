# backend/internal/pricing

## models.go

### `Tier`
Marketing tables only: no billing backend behind them.

## repo.go

### `Repo.Update`
id, audience and position are fixed by the seed migration and not editable.

## service.go

### `Service.Update`
`CTAHref` is required exactly when the CTA is enabled.
