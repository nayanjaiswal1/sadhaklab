# AI tutor memory

A short note the AI tutor keeps per learner per org so a later session can continue.

## Where it lives

`backend/internal/tutormemory`, table `tutor_memory`, job `llm.task` / `tutor_memory_merge`, UI Settings -> Privacy ->
"AI tutor memory".

## Rules

- Keyed `(org_id, user_id)` and every query filters by `org_id`: a learner in two orgs has two notes.
- Summary max 2000 chars, weak topics max 10 (DB CHECK and `tutormemory.Bound`). No transcripts are copied here.
- Source is only the system design tutor chat (`system_design_chat_messages`), limited to the course's org. Lab hints
  and highlight explanations are cached and shared between learners, so never put a personal note in their prompts.
- The note enters the chat prompt via `ai.LearnerMemoryBlock`, inside `<learner_memory>` marked untrusted; fence tags in
  stored text are stripped.
- Merges count against the learner's AI quota and the org budget (`llm.WithQuotaUser`); a skipped merge is picked up
  by the next one.
- Routes act only on the caller's own row (no permission code): `GET`, `DELETE` (empties and moves `merged_until` to
  now) and `PUT {enabled}` (off also empties) on `/api/tutor/memory`.
- Included in data export; erasure deletes it.

## Flow

Each chat reply queues one merge per org, user and 30-minute window (idempotency key). It sends the current note plus up
to 40 new turns and saves only if the row did not change meanwhile (a clear or switch-off wins).
