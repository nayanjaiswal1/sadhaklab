# frontend/components/learning/notebook
## activity-bar.tsx
Below lg the bar is a touch strip where tooltips never show, so labels are visible; from lg they are sr-only + tooltip.
## Headings
The hub layout owns the only h1 ("My learning"); subject and concept pages use h2, sections h3.
## section-block.tsx
### `SectionBlock`
The server needs both title and text, so an emptied box is not sent.
## section-editor.tsx
### `SectionEditor`
Edits are optimistic and batched into one request; a failure reverts only that batch, and the failed blocks are
remounted (`setEpochs`) because their text boxes still hold the typed text.
