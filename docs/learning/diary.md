# Diary (API only)

One free-form entry per user per day. AI links spans of the text to habits, tasks and the
[Learning Journal](learning-journal.md). There are no diary pages: `/diary` redirects to `/journal`
(`frontend/next.config.ts`).

## Where it lives
- `backend/internal/entries` (`diary_*.go`, `service.go`), `/api/entries/diary...`, permission `content.entries`.
- Table `entries` (`entry_type='diary'` only). Tasks are rows of `internal/tasks`; goals are habits.

## Rules
- Entries are user-owned, no `org_id`.
- Preview writes nothing; Apply re-checks each kept span against the current habits and open tasks.
- Preview and Fix English send text to the model, so both need AI consent (403) and count against the per-user LLM cap.
  Plain writing needs neither. Fix English writes nothing; the caller saves with `PATCH`.
- Entries and their tasks are erased and exported with the account.

## Data
| Highlight kind | Effect on Apply |
|---|---|
| `habit` | completes the habit for the entry's period; may fill its metadata |
| `goal` | creates a daily/weekly/monthly habit unless one matches |
| `task_new`, `buy_new` | adds an inbox task of kind `todo` or `buy` |
| `task_done` | completes an open task |
| `learned` | files a journal entry dated the diary day |

- Re-apply skips spans already recorded on the entry (trigram similarity >= 0.6), so re-analysing later does not fire
  twice. Habit metadata is the exception: it is upserted every time so corrections win.
- New tasks also dedup against all open tasks by normalised title, across days and across todo/buy.
- `entries.ai_analysis` stores only which span resolved to which id.

## Limits and open problems
- "Today" uses server time, not the user's timezone.
