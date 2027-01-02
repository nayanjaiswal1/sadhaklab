# frontend/app/demo/tour

## live-preview.tsx

### `LivePreview`
Security: learner code runs in a sandboxed iframe without same-origin access; `safe` escapes `</`.

### `nonce`
The iframe inherits the loaded document's CSP, so read the nonce from the live DOM: after client navigation the
server's latest nonce belongs to another response.

## docker-lab-demo.tsx

### `DockerLabDemo`
In-memory simulator because anonymous visitors cannot start real lab containers.
