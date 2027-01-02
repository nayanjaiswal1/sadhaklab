# frontend/app/(app)

## layout.tsx

### `const blocked = me?.orgs.find(...)`

Only when every org is suspended/deleted; otherwise pages would fail on backend 403s. Solo learners keep the app.

## loading

There is deliberately no root `app/loading.tsx`: it flashed on every hard navigation (QA #816). Route groups and heavy
routes ship their own skeletons; `(app)/loading.tsx` is shorter than the window because it sits under the top bar.
