# frontend/app/last-visited/reset

## route.ts

### `GET`
The proxy records a page before it renders, so a 404/403 can become "last visited". This forgets it (cookie and
DB) to stop landing on the same error.
