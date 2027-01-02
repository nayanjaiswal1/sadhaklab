# frontend/lib/validation

## auth.ts

### `loginSchema`

- One schema and copy source for the client form and the server action; size limits mirror
  `backend/internal/auth/handler.go` (`MaxEmailLen`, `MaxPasswordLen`).
- Lengths are counted in bytes because bcrypt reads 72 bytes.
- Login never enforces password complexity (that is registration's job).

## leetcode.ts

Schemas and response shapes mirror `backend/internal/leetcode`.

## ../coupons.ts

### `createCouponSchema`

Mirrors `coupons.Service.Create`: same code pattern after trim and uppercase, percent is a whole number from 1 to 100.
Change both together.

## ../server/api.ts

Imports `lib/zod-messages` so schemas parsed in server actions use the plain messages too;
`lib/i18n/context.tsx` (`I18nProvider`) imports it for browser and SSR.
