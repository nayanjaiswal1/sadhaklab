# Interview board and load test (not built)

A live technical-interview board (shared code pad and system-design canvas) and an HTTP load-test tool. No route, table or
page exists. Unrelated to the built [interview experiences](../learning/interview-experiences.md) feature.

## Not built
Interview board, decisions to keep:
- Candidate joins by short link with no account; the join code is their only credential, for that session only.
- Yjs CRDT over `WS /ws/interview/:id`; the server only relays. The WS token travels in `Sec-WebSocket-Protocol`, never the
  query string (it would be logged).
- Question types: coding, system design, behavioral, conceptual; platform bank plus org questions. Switching question
  snapshots code and canvas. Scorecard: 1-5 per dimension plus verdict `strong_hire|hire|hold|no_hire`.

Load test, constraints if built:
- Real traffic from the server to a user-given URL, so it must go through the outbound SSRF guard
  ([infrastructure.md](../core/infrastructure.md), "Outbound SSRF guard"): private, localhost and metadata addresses blocked,
  validated IP pinned, redirects re-checked.
- Server-enforced caps: 100 RPS, 60 s, 3 concurrent runs per user; warn to test only systems you own.
- A client-side traffic animation on the design canvas was a second mode and sends no requests.
