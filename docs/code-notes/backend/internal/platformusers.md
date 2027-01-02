# backend/internal/platformusers

## erased.go

### `ErasedAccount`
Erasure is immediate (no pending window), so only id and erasure time remain.

## service.go

### `lockTarget`
Refuses the actor's own account and any platform owner: one owner must not strip another's MFA or sessions.

### `Service.ResetMFA`
Removes TOTP and recovery codes only; passkeys are removed one by one (`RemovePasskey`).
