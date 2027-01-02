# frontend/app/api/org-reports/export

## route.ts

### `GET`
CSV proxy via `lib/server/csv-proxy.ts`; only known filters are forwarded. The backend enforces permission,
rate limit and tenant scope.
