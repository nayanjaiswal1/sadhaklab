# frontend/app/(app)/courses/[slug]/learn/[moduleId]

## page.tsx

### `const requiredCheckIds`

Quiz gating uses the ORIGINAL body: the server answer key belongs to it, so a translation cannot change required checks.

### `const firstRunnableLanguage`

Must honour `courses.disable_code_run`: the compiler toggle opens a live sandbox independent of lesson code blocks.

### `const showLabInRail`

Not `hasUnstartedLab`: a "provisioning" session is not yet "open", and the rail would lose the hero (and its status)
right after Launch. An authored [[lab]] marker puts the hero in the body instead.

### `const isWideLayout`

Only `lab` modules. system_design keeps the rail: its whiteboard opens in its own fixed overlay.

### `CollapseSidebarForLab`

The sidebar lives in ../layout.tsx, so the page can only ask for it by mounting this marker.

### article row

No gap-*/justify-* or extra px-*: the article's mx-auto centres it between nav and rail. Below xl the row stacks so the
rail tools stay visible.
