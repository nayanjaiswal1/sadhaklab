# frontend/app/(app)/learning

## (hub)/layout.tsx

### `const tabs`

A tab must never lead to /unavailable: Notebook needs practice.use; without it only Weekly recap (content.srs) shows.
`also` keeps Notebook lit on the JD, Highlights, Mistakes and recap pages.

## lib/server/questions.ts

### `learningAccess`

`knowledge` matches requireAccess on the notebook pages; AI buttons also need practice_ai; `revise` is content.srs.

## (hub)/subjects/[subject] pages

Route params arrive already decoded; decoding again corrupts a key containing "%".

## revision/page.tsx

### `RevisionPage`

Redirects to `learningHome()?open=revision` so the modal opens over a page the user may see (QA #794).
