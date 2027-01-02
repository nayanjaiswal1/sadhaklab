# backend/internal/labauthor

## candidates.go

### `blockingCodes`
Issues that adding blocks can never fix grey a candidate out; other issues are needs a later step satisfies.

## draft.go

### `ticketDraftSystemPrompt`
The model is deliberately given no root cause, fix, hints or rubric, so a draft cannot leak them.

## literal.go

### `RenderLiteral`
The ONLY way a recipe parameter may enter generated source (`docs/labs/debug-labs.md` B7). It returns a
complete quoted token; never interpolate a param any other way.

### `JSString`
Escapes `` ` `` and `$` too, so the token stays inert inside a template literal or inline script.

## params.go

### `maxTextParamLen`
String params must declare `x-mf-use`: `text` (never reaches code) or `literal:<type>` (`value` slot only).

### `validateParamsSchema`
Check blocks may use array/object params: they only reach `grader.json` for the root-owned probe library,
never source code.

### `schemaCache`
Keyed by content hash; manifests are immutable per version, so it never goes stale.

## repo.go

### `Repo`
Tenant rule: every block or recipe query takes `orgID`; platform blocks (`org_id` NULL) are visible to all.
A foreign org's block is reported as not found.

### `YankVersion`
Blocks new builds only; live labs are never touched.

## sync.go

### `normalizeContent`
CRLF to LF before hashing, so Windows checkouts hash and pack like Linux CI.

### `UploadPayloads`
Must run before the sync SQL that references the keys is applied.

### `RenderSyncSQL`
Versions are immutable: same version with a different content hash raises (bump the version).

## validate.go

### `BuildRecipe`
The recipe's chain override is applied to private copies; resolved manifests are shared.

## variants.go

### `EnumerateVariants`
Above `MaxVariants`, picks evenly spaced members: deterministic and spread across every axis.

### `RecipeHash`
Excludes title, org and owner, so identical compositions hash identically. Params must already be resolved
(`Analyze`).
