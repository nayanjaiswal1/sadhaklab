# backend/internal/entitlements

Design and limits: [entitlements.md](../../../core/entitlements.md).

## models.go

### `OrgGateKeys`, `IndividualGateKeys`

Fixed allowlists, one per axis; admin writes reject other keys (a row nothing reads is dead config).
`what_now`/`revision_digest` are excluded on purpose: they are per-user beta grants, not tier-gated.

### `QuotaKeys`

Individual-tier only (labs, auth session limit). Org quotas are `OrgQuotaKeys` (`orgstorage`).

## repo.go

### `Repo.ApplyTierChanges`

Change and audit rows commit in one transaction; an unknown id aborts the whole batch.

### `Repo.AddMonthlySeconds`

No limit check here: enforcement is the pre-flight read before a session starts.

## service.go

### `Service.ResolveAccount`

Individual users all share `cfg.DefaultOrgID`, so that org (or none) means the account is the user; any other org is
the account itself.

### `GateMap`

No row means enabled: a key restricts only once seeded.

### `UnlockInfos.For`

Says "Upgrade to X" only when X is on sale, so a lock overlay never offers a purchase billing cannot complete.

## accounttier/accounttier.go

### `ReplaceTx`

Changes the plan only if it still has the expected tier, so an admin's change in between wins. Separate package so
`privacy` and `subscriptions/ending` avoid an import cycle through `entitlements`.
