# backend/internal/orgpolicy

## policy.go

Middleware, the sign-in MFA gate and org switch all use these rules; change them here only.

### `func (Policy) IPAllowed`
Empty allowlist allows all; an unparseable IP is denied when a list is set.

## store.go

### `func Save`
`mfa_required_since` is set only when MFA is newly switched on, so editing the grace period does not restart it.

### `func (Store) SessionTimes`
A Redis failure skips the idle check rather than signing an org out.

## domains.go

### `func LoadDomains`
Row security hides another org's row and a missing row means "no limit": a caller in a different org's transaction
(accepting an invite) must wrap this in `tenant.InOrg`. Stored values are tidied on read (old rows hold capitals,
spaces or a leading `@`).
