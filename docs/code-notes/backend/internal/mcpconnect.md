# backend/internal/mcpconnect

## action_log.go

### `func extractTargetID`
Create tools (create_/combine_/add_) take the target id from their own result: args are caller-controlled and not
schema-validated, so a stray `event_id` must not redirect a later revert. Never read course_id/path_id (parent rows).
`target_id` is a uuid column, so a non-uuid (topic_tag slug) is skipped or the audit insert fails.

### `func isRevertible`
A result that matched an existing row (`matchedExistingResult`) is never revertible: revert would delete a row the
call did not create.

### `func (Router) logAction`
Fire-and-forget: a logging failure must not fail the tool call. Read-only ops are not logged.

## apply_tool.go

### `func (Router) apply`
All ops are parsed before any runs; each goes through `callOp` (own scope, permission, flag, log). `apply` has no
confirm argument, so no op in it may be destructive. A failed lookup of the linked page only drops the link: failing
the call would make the client resend writes that are already saved.

## call_log.go

### `func (Router) isRepeat`
Redis-backed so it holds across replicas.
ponytail: a repeat is not recorded, so the window anchors on the first call, not the latest.

## knowledge_tools.go

### `func (Router) recordKnowledge`
Items are recorded first: RecordBatch reverts its own partial writes, so an error from either half saves nothing.

## mcp_auth.go

### `func (Router) requireMCPAuth`
A transient DB error must never return `invalid_token`: clients would discard the token and redo OAuth.
The org AI Connector switch is checked on every call, and turning it off does not revoke tokens.
Rate limit is per connection: all users of one AI vendor arrive from the same few IPs.

## mcp_server.go

Hand-rolled subset of MCP Streamable HTTP (initialize, tools/list, tools/call; stateless, no SSE) instead of an SDK.
Tool errors are returned as a successful JSON-RPC result with `isError=true`, per the MCP spec.

### `func (Router) rpcToolsCall`
Hash args before callTool: `resolvePathSlugs` rewrites them in place.

## models.go

### `package`
MindForge calls no LLM here; the AI is the student's own client.

### `var retiredScopes`
Removed scopes are dropped, not rejected, because clients may still request them.

## oauth_authorize.go

### `func (Router) HandleAuthorize`
Never redirect to a redirect_uri not yet matched against the client's registered ones (open redirect). The consent
UI is rendered by the Next.js frontend, not Go.

## oauth_discovery.go

### `func (Router) validResource`
RFC 8707: a non-empty `resource` must equal `MCPPublicURL + "/mcp"`; empty is allowed for older clients.

## oauth_register.go

### `func validRedirectURI`
https, or http on loopback only; other schemes and fragments would leak the authorization code.

### `func cleanClientName`, `func redirectHost`
The client name is attacker-chosen, so it is sanitised and the redirect host is shown next to it on consent.

## oauth_token.go

### `func (Router) exchangeAuthorizationCode`
The code is consumed before the other checks run, so a failed exchange cannot be retried (replay protection).

### `func (Router) HandleRevoke`
A refresh token (current or previous) revokes the connection; an access token only itself. Unknown tokens still get
200, so the endpoint cannot probe which tokens exist.

## path_item_tools.go

Path item edits are bulk and atomic: the whole batch lands or none of it.

### `var updatePathItemsTool`
ponytail: item_type has no clear operation, so an item that had none keeps the one the update gave it.

### `var deletePathItemsTool`
Revert re-adds items under the original topic_tag so solve progress and notes reattach (new ids, end of path).
Progress keyed by item id (app-authored items) is not restored.

## permissions_db_test.go

### `func TestToolGate_MatchesRESTGate`
Each tool's permission must be the same code that gates its REST route.

## public.go

POST /mcp/public is unauthenticated and read-only over public subjects so a guest's assistant can use it; its
per-IP limit is the `/mcp/public` rate-limit rule.

## related.go

### `func relatedSources`
A source is queried only when the connection holds its scope, so a paths-only token never learns course or journal
titles.

### `func relatedContent`
An embedder failure falls back to the trigram hits; it must never fail a tool.

### `func semanticRelated`
ponytail: looks at the caller's newest `relatedCandidateCap` rows, embeds at most `relatedEmbedBatch` uncached ones
per call (uncached rows match by trigram only) and scans cosine in Go. Add a backfill job and pgvector when one
user's content outgrows that.

## repo.go

### `func liveConnectionPredicate`
Appended to every connection lookup so tokens die as soon as the user is suspended or leaves the org.

### `const refreshTokenMatch`
The previous refresh token stays valid until the new access token is used, so a lost response or two concurrent
refreshes retry cleanly. After that, replaying it is reuse and revokes the connection.

### `func (Repo) ConsumeAuthCode`
Delete-and-return in one statement, so a code cannot be exchanged twice.

### `func (Repo) MarkReverted`
Guards on "not already reverted" so a concurrent double revert cannot apply twice.

## respond.go

### `func writeSpecJSON`
OAuth and MCP responses are bare spec-shaped JSON; the app's `{"data": ...}` envelope would break clients.

## routes.go

### `func (Router) RegisterPublicRoutes`
These routes take no cookie, so they sit outside RequireAuth/CSRF. GET /mcp answers 401 with resource_metadata
without a token (clients probe it to learn how to sign in), 405 with one.

## tools.go

### `type mcpTool`
`Name` is what the action log stores and revert looks up: never rename one. An empty `Permission` is denied.

No Revert on interview-prep creation (a create+revert loop would bypass `MaxPlansPerDay`), nor on grading or code
submission (already run).

Revert of a deleted journal entry or habit makes a new id; a habit also loses its check-off history.

An event update must start from the current row: `UpdateEvent` overwrites every column.

### `func restoreProgressAndNotes`
ponytail: one transaction per item, so a failed revert can leave a batch half restored.

### `func (Router) callTool`
The single choke point for tools/call: scope, permission (`toolPermitted`), feature flag, confirm, action log.

### `func (Router) resolvePathSlugs`
A slug only maps to an id; each tool still runs its own access check.

## tools_doc_test.go

### `func TestToolsDocumented`
docs/integrations/ai-connector.md's tool table must list every tool and grouped action with scope, permission and
operation name.

## skill_template_test.go

### `func TestSkillTemplateToolsExist`
Every tool the exported skill template names (written `name(...)`) must exist in `toolSpecs` or `publicTools`.

## toolset.go

Operations are grouped into few tools to keep tools/list small; each keeps its own name, scope, permission, flag and
confirm gate. A group never mixes read-only, writing and destructive operations. `pinnedTools` in toolset_test.go
pins the published surface.

## paging.go

### `func pageArgs`
Out-of-range or fractional limit/offset is an error, never silently defaulted.

## question_tools.go

### `knowledge.CheckSubject`
Adding a question over MCP needs a subject that differs from the concept; falling back to the concept name grew
one-concept subjects in the notebook. The app's own form is not affected.

## note_hygiene.go

### `func checkCodeFences`
Rejects unfenced code in notes because Markdown mangles it (`__init__` turns bold). Only the MCP boundary checks it.
