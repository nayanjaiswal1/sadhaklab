# backend/internal/wiki

Feature doc: [wiki.md](../../../learning/wiki.md).

## handler.go

### `Handler.requireMember`
Membership and permissions are read live, never from the JWT `org_role`, which outlives a demotion or removal.

## okf.go

### `StampGenerated`
Overwrites `generated` with the calling user on every OKF write, so a pasted-back document cannot carry old
attribution. The submitted `generated` is discarded.

### `ToOKFMarkdown`
A stored `generated` beats the default actor. Open problem: a later editor PATCH keeps `okf_metadata`, so the export
still shows the last OKF write's `generated`.

### `FromOKFMarkdown`
Only `draft` maps to the draft column. `deprecated` and unknown values stay published (OKF: kept for links; unknown
status never un-publishes). Unknown frontmatter keys are preserved in `okf_metadata`.

### `okfFilename`
Pages slugged `index` or `log` are renamed: OKF reserves those file names.

### `BuildOKFLog`
`ponytail:` one entry per page's latest state, not version history; walk `content_versions` for a fuller log.

## models.go

### `UpdatePageRequest.ClearParent`
`parent_id: null` cannot be told apart from an omitted field.

## repo.go

### `CreateProjectSpaceTx` / `CreatePageTx`
Package functions so `workspace` can create them inside its own transaction without holding a `wiki.Service`.

### `SetPageUpdateHook`
Late-bound (in `internal/api/router.go`) because `workspace` imports `wiki`. It runs inside `UpdatePage`'s transaction:
editing an approved feature spec reopens the doc gate.

### `Repo.getProjectMemberRole`
Raw SQL on `project_members` for the same import-cycle reason.

### `Repo.DeletePage`
Soft delete; children are re-parented to the grandparent in the same transaction.

### `Repo.ListVersions`
The cursor id is the version number: it rises with `created_at`, so the keyset is stable.

## routes.go

### `requireWikiOrProjectAccess`
Project members (often plain learners) lack `content.wiki`, so membership also passes this front gate. The per-space
ACL in `Service` still decides what they see or change.

## service.go

### `emptyDoc`
TipTap cannot load `{}`, so new pages start with a minimal valid document.

### `projectRoleRank`
Mirrors `workspace.RoleAtLeast` (cannot import it). Keep in sync with `workspace/models.go`.

### `Service.readableComment`
A comment id says nothing about its organization, so changes load the page through the same check as reads.

### `Service.readableSpaceIDs`
Search must filter by it, so excerpts from project-private or non-enrolled course spaces never surface.
