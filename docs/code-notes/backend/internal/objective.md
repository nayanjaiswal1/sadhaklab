# backend/internal/objective

A leaf package because `assessment` and `contentpipeline/canonical` both need it and `assessment` already depends on
the pipeline through `courses`.

- `Blank.accepts`: whitespace collapsed, case ignored unless `case_sensitive`, `tolerance` compares numbers; each blank
  is worth points / blanks.
- `GradeCodeOrder` compares block text, not ids, so identical lines can be swapped. A block id counts once.
- `assessment.shuffleBlocks` derives order from attempt id + question id (nothing stored); a solved shuffle is rotated.
