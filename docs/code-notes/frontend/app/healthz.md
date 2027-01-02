# frontend/app/healthz

## route.ts

### `GET`
Probe target, excluded from the `proxy.ts` matcher. No rendering or backend call, on purpose: a slow backend
must not get frontend pods pulled or restarted.
