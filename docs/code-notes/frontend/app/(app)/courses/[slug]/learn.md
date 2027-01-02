# frontend/app/(app)/courses/[slug]/learn

## layout.tsx

### `LearnLayout`

Sidebar and progress queue live here so they survive lesson switches (scroll, search, width). A layout does not
re-render on navigation: locks and progress refresh via revalidatePath / router.refresh after each write.

### `OUTLINE_ONLY`

Without a `lesson` param the API returns every lesson body (megabytes on large courses); this id matches none.
