# backend/internal/whatsnew

## models.go

### `AllowedIcons`
Must match the `whats_new_entries_icon_check` constraint and `WHATS_NEW_ICON_MAP` in `frontend/lib/whats-new.ts`.

## repo.go

### `Repo.Update`
`published_at` moves only when a draft becomes published, so editing a live entry does not reorder the list.
