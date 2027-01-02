# backend/internal/focuswall

## models.go

### `type UpdateRequest`

Every field is a pointer so omitted (no change) differs from a zero value: dragging sends only the position,
editing only the text.

## repo.go

### `const maxNotesPerUser`

The wall renders every note at once (no pagination), so this is only a safety net, not a page size.

## service.go

### `func (Service) validCategoryForUser`

Accepts any string: note category is free text, so `ErrInvalidCat` is currently unreachable.
Color, by contrast, is also constrained by a DB CHECK.
