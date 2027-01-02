# frontend/app/(app)/labs/catalog

## catalog-filters.tsx

### `CatalogFilters`

Stack/category options come from the unfiltered catalog (`catalogOptions`); a hardcoded list drifted and offered
filters matching nothing (QA #794).

## page.tsx

The debug grouping in lib/labs/kinds/debug.ts lists the fault categories content uses
(`content/lab-blocks/*/fault/*/block.yaml`); add new ones there or they land in "Other".
