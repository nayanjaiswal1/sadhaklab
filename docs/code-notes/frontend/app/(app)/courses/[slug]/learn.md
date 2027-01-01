# frontend/app/(app)/courses/[slug]/learn

Design notes moved out of code comments. Keyed by file and the line of code each note sat above.
Update the entry when you change the code it describes.

## page.tsx

### `export default async function CourseLearnIndexPage({ params }: Props) {`

Pick a module an anonymous visitor can actually read to land on, falling back to
the first module of any type when a public course happens to have none.

## layout.tsx

### `export default async function LearnLayout({ children, params }: Props) {`

Holds the course sidebar and the progress queue so they stay mounted between lessons. When they were in
[moduleId]/page.tsx, every switch replaced the whole screen with a skeleton and lost the sidebar's scroll, search and
width. [moduleId]/loading.tsx covers only the lesson column.
A layout does not re-render on navigation: locks and progress refresh through the revalidatePath / router.refresh that
follows each write, and ticks show at once from the progress queue.

### `const tree = await getCourseDetailBySlug(slug, OUTLINE_ONLY).catch(nullIfMissing);`

Without a `lesson` value the API returns every lesson body (3.9 MB on the 290-lesson course). OUTLINE_ONLY matches no
lesson id, so all bodies come back null (120 KB).
