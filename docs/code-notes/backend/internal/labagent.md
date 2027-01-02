# backend/internal/labagent

## server.go

### `package`
HTTP front of the lab host's Docker socket. Only typed lab operations: callers never supply Docker flags,
an image outside the allowlist, or a container that is not a lab sandbox.

### `ValidateStart`
Request fields are never echoed into Docker flags, only into the container name.

### `decode`
An unexpected field (e.g. "privileged") is a 400, never ignored.

### `owned`
Rejects non-lab containers, so the API server cannot exec into or kill the agent or anything else on the host.
