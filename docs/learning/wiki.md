# Wiki

Org wiki: spaces (org-wide, course-linked or project-linked), nested pages, versions, comments, templates, search.

## Where it lives

`backend/internal/wiki`, `frontend/app/(app)/wiki`, `frontend/components/wiki`. Routes in `docs/index/backend.md`.

## Rules

- Route access: permission `content.wiki` or project membership.
- `wiki.create_spaces` creates spaces. `wiki.manage_spaces` reads every course space, sees drafts, creates pages and
  templates. `content.moderate` deletes spaces, edits any page and deletes any comment. Without it a page is editable
  only by its creator holding `wiki.manage_spaces`.
- Course spaces are visible to enrolled users (or managers). Project spaces use the project role (viewer reads, member
  writes, manager deletes pages) or `projects.oversee`.
- Only published pages are visible to non-managers (project members see their drafts).
- Every route requires sign-in, whatever the space `visibility`.
- Content is TipTap JSON, never raw HTML. Pages can also be read and written as OKF markdown (`/okf` routes).
- A change to title or content bumps `version` and writes a `content_versions` row in the same transaction; restore is
  a normal update. Editor autosaves after 2 s.
- Reparenting: same space, never itself or a descendant. Deleting a page is a soft delete and moves its children to the
  grandparent in one transaction.
- Comments live in the shared `comments` table (`subject_type='wiki_page'`), soft delete shows "[deleted]"; only the
  author edits.
- Templates are `wiki_pages` rows with `is_template` and no space, always org-owned (no platform built-ins).
- Search is Postgres full-text, limited to spaces the caller can read.
