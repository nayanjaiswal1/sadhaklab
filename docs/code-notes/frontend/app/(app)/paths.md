# frontend/app/(app)/paths

## layout.tsx

### `PathsLayout`
Exists so server actions can `revalidatePath(ROUTES.PATHS, "layout")` and refresh the mounted /paths/[slug].
Not a container wrapper: pages under it use different container widths.
