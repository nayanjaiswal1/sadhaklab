# backend/internal/tenant

How the pieces fit: [tenant-row-security.md](../../../core/tenant-row-security.md).

## tenant.go

### `WithOrg`
A signed-in user without an org gets the all-zero id, not empty: empty means every org.

### `AllOrgs`
An explicit empty scope. No scope at all is different: `BindConn` refuses it, so a lost context is an error, not every
org's rows.

### `InOrg`
For one write to another org inside a request's transaction. The setting is transaction-local, so a rollback undoes
it and the value `BindConn` remembers stays true.

### `InAllOrgs`
Same switch to every org, for one statement that must reach a user's rows elsewhere.

### `AllOrgsHandler`
For routes on the caller's rows in several orgs; the handler must filter by user itself. It lives here, not in
`middleware`, because `privacy` is imported by a test of a package that `middleware` imports.

### `BindConn`
Runs on every acquire and compares with the connection's last value, so nothing is cleared on release. On error it
returns false so pgx destroys the connection (its real value is unknown).
