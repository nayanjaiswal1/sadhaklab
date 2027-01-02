# backend/internal/labbundle

## labbundle.go

### `Put`
Content-addressed and idempotent. Call before committing the DB row that references the key.
`labs.Service.StoreBundle` and block sync both use it, so keys match.
