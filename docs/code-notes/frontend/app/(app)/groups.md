# frontend/app/(app)/groups

## actions.ts

### `interface UpdateGroupInput`

PATCH replaces name, description, level label and dates together.

## page.tsx

### `const canManage`

Managers see the whole hierarchy; mentors only their groups and sub-groups.

### `const tree = buildGroupTree(shown)`

Stats use the full set. A filter drops non-matching parents, so matches list as roots.
