# backend/internal/ppp

Feature doc: [docs/money/regional-pricing.md](../../../money/regional-pricing.md).

## ppp.go

- `DiscountPct` returns 0 for any factor of 1.0 or more, before the min/max clamp (otherwise a factor-1.0 country
  would get the minimum discount). `TestDiscountPct` pins this.
- `QuoteCourse` returns a full-price quote, no error, for a course outside the org or opted out, so callers can
  always charge `AmountCents`.
- `Best` breaks ties towards PPP so a coupon redemption is not used up for nothing.
- `Normalize` rounds override factors to 2 decimals to match `ppp_factors.factor numeric(4,2)`.
- `SaveSettings` upserts `org_settings.ppp` and writes the `regional_pricing.update` audit row in one CTE statement.
