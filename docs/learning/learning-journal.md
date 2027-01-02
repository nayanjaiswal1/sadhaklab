# Learning Journal

Manual "what I learned today" entries with a free-typed category and subcategory. A journal entry is a notebook
section, so it also shows in the notebook.

## Where it lives
- `backend/internal/entries` (`/api/entries...`), page `/journal`, permission `content.entries`.
- Listing comes from the day feed (`lib/server/days.ts`, `GET /api/knowledge/days`, `types=note,task`);
  there is no `GET /api/entries` list route.
- MCP (scope `journal:manage`): `list_journal_entries`, `save_journal_entry`, `delete_journal_entry`
  ([AI Connector](../integrations/ai-connector.md)).
- AI: `POST /api/entries/structure` drafts an entry from raw text (needs AI consent).

## Rules
- User-owned, no `org_id`.
- Duplicate hints (`pg_trgm` title similarity > 0.3, top 5, across categories) are informational only.
- Journal entries and notebook sections share the 20000-character body cap.

## Data
- Stored in `concept_sections` (`source='journal'`, `kind='session'`): `category` = `subject`, `subcategory` =
  `concept_key`. The `entries` table holds diary pages only.
- Category and subcategory: required, 1-60 characters; title at most 200. `entry_date` may be set to a past day.
- ponytail: title-only trigram match; move to embedding similarity over content only if it misses too much.

## Paths and the notebook share one key
A path item's `topic_tag` is the notebook's `concept_key`, with one `user_topics` row per topic
([topic state](topic-state.md)). `GET /api/concepts/{key}` lists the followed paths holding it. A topic in a followed
path is labelled with the item title; otherwise with its key.

## Restructuring the notebook, and undo
- `POST /api/notebook/restructure`: rename or merge a subject (renaming onto an existing name merges), rename, merge,
  move or delete a topic. Twin points are merged.
- Affected topics are snapshotted to `notebook_undo` first; `POST /api/notebook/undo` restores in one transaction.
  Last 5 changes, 15 minutes each (a snapshot goes stale once topics are edited otherwise). Progress ticked on a path
  item a merge removed is not restored.

## Duplicate questions
`GET /api/learning/questions/duplicates` groups questions of one topic whose titles match after a trailing `(N)`;
`POST .../merge-duplicates` keeps the one with most attempts (then longest answer), moves attempts and links, and uses
the same undo. MCP: `get notebook` lists `duplicate_questions`, `organize` accepts `merge_questions`.

## Images and diagrams in notes and answers
`JournalMarkdown` renders `https` images only (other schemes are dropped) and `mermaid` fences. Images are linked; there
is no per-user image upload.
