# frontend/components/highlights

## highlight-provider.tsx

### `HighlightProvider`
Never mount on assessment attempt pages (AI help in an exam is cheating). `data-no-highlight` keeps graded
Knowledge Checks out. Shares `lessonPanel` with `LessonNotes`.

### mouseup guard
Panels are descendants: ignore `[role="dialog"]` targets (`LessonFloatingPanel` sets it).

### keydown guard
Act only when the wrapper itself is the target, or Space in any child textarea is swallowed.

### `findSegmentAnchor`
Segment index plus occurrence disambiguates repeated sentences on reload.

## highlight-popup.tsx

### `HighlightPopup`
`absolute` with document coordinates (includes scroll), so it scrolls with the selected text.

## mermaid-diagram.tsx

### version
Stay on Mermaid 12: 13 drops `themeCSS`. `.github/dependabot.yml` ignores majors. To move up, restyle without it,
check light and dark, then remove the ignore.

### theme variables
Literal colors only: Mermaid runs color math and throws on `var(--x)`.

### `securityLevel`
`strict` is required: diagram source is LLM output.
