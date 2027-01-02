# Knowledge Captures

Inbox for screenshots, PDFs, links and pasted HTML. AI turns each into a suggested journal note or flashcard, which
the user reviews and promotes.

## Where it lives
- `backend/internal/captures`, page `/captures`, feature `captures`, permission `content.captures`.
- Job `captures.process`. Table `captures`. Prompt `ai.CaptureStructureSystemPrompt`.
- Env: `CAPTURE_STORAGE_QUOTA_BYTES` (500 MB per user).

## Rules
- AI consent (`PUT /api/privacy/ai-consent`) is required to create or retry, and re-checked in the job.
- Every item in a batch (max 20) is validated before anything is created; one bad item is 422 for the whole call.
  Files: jpeg, png, webp or pdf by magic bytes, 20 MB each.
- Link fetches go through `netguard.GuardedTransport`, so a capture cannot probe internal addresses.
- The job refuses a payload whose `user_id` does not own the capture.
- `MarkProcessing` claims only `pending` or `failed` rows, so a duplicate job run is a no-op.
- Only a `ready` capture can be promoted. Account erasure deletes rows and stored files; a storage failure aborts the
  erasure so it can be retried.

## Flow
1. `POST /api/captures` (multipart `file`, or JSON `urls`/`html`) returns 202. Files go to object storage; HTML text
   is extracted at once.
2. Job extracts: image is sent to the model as vision input (no OCR), PDF through `pdftotext`, link by HTML text walk.
3. One model call returns `kind` = `note` or `question` with title and content. Status `ready`, else `failed` with
   `error_message`.
4. Promote: `note` creates or appends (`merge_into_id`) a journal entry; `question` creates an SRS card
   (`source_type='capture'`) or links an existing one without changing it.
5. Dismiss deletes the stored file, keeps the row as `dismissed`.

## Data
- `ops` cleanup (`jobs/handlers/analytics.go`) fails rows stuck in `processing` for 15 minutes.
- Duplicate hints use `pg_trgm` title similarity (journal entries for notes, capture cards for questions).
- Extracted text is capped at 5 MB.

## Limits and open problems
- Promote is not atomic: the `ready` check, entry/card creation and status update are separate, so two concurrent
  promotes can create two items.
- ponytail: the quota check is read-then-insert, so concurrent uploads can overshoot by one request; add a per-user
  advisory lock if abused.
- A scanned PDF with no text layer fails.

## Not built
OCR, embeddings for captures.
