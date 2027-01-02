# backend/internal/authevents

## authevents.go

### `package`
The single writer of the append-only `auth_events` trail (DPDP / CERT-In), so IP truncation (/24, /48) and UA
hashing cannot be skipped. The table refuses UPDATE and DELETE.

### `func Emit`
A write failure is logged, never fails the request (the action already happened). The context is detached so a
client disconnect cannot lose the record.
