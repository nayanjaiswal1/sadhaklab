# backend/internal/tenant

How the pieces fit: [tenant-row-security.md](../../../tenant-row-security.md).

## tenant.go

### `func WithOrg`

A signed-in user without an org gets the all-zero id, not the empty value: empty means "every org".

### `func AllOrgs`

An explicit empty scope. It differs from no scope at all, which `BindConn` refuses: a lost context must be an error, not
every organization's rows.

### `func InOrg`

For one write that belongs to another organization inside a request's transaction. The setting is transaction-local, so a
rollback also undoes it and the value `BindConn` remembers for the connection stays true.

### `func InAllOrgs`

The same switch to every organization, for a statement that must reach a user's rows elsewhere while the rest of the
transaction stays in one organization.

### `func AllOrgsHandler`

For a route that works on the caller's rows in several orgs; the handler must filter by user itself. It is here and
not in `middleware` because `privacy` is imported by a test of a package that `middleware` imports.

### `func BindConn`

Runs on every acquire and compares with the value this connection got last, so nothing has to be cleared on release and
requests of the same org and user pay no round trip. An error returns false, which makes pgx destroy the connection: its real
value is unknown.
