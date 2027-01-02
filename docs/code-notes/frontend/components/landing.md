# frontend/components/landing
## landing-audience-tabs.tsx
### `LandingAudienceTabs`
The header sits outside the page's motion config, so this component carries its own MotionConfig. It stays mounted
across page switches so the active pill (shared layoutId) slides.
## landing-connector-mock.tsx
### `ConnectorMock`
All bubbles are laid out from the start and only fade in, so the panel height never changes (no layout shift).
## landing-content.ts
### `"Algorithm visualizer"` tile
The visualizer only ships code samples (sorting, searching, recursion, stack, queue); keep the description generic.
## landing-content.ts, org-landing-content.ts
`practiceTiles`, `faqs`, `orgScenes`, `orgTiles` and `orgFaqs` take the ids of the plans on sale, so "not on sale yet"
disappears once a plan can be bought. With an empty set the text is the pre-subscription one.
## landing-features.tsx
### `LandingFeatures`
Items are deliberately not links: most need an account, so a link would end on the login page.
## landing-menu.tsx
### `keepScroll`
Radix returns focus to the trigger on close, which cancels the smooth scroll to the chosen section. Focus return is
skipped only after a link was chosen; Escape still returns it.
## landing-hero-shot.tsx
### `LandingHeroShot`
A real screenshot (lesson "Debugging wrong data", dark theme). Retake both files in `public/landing/` when the lesson
player changes; phones get their own crop.
## landing-hero-stage.tsx
### `LandingHeroStage`
H1 and body have no entrance animation so the LCP text paints immediately. `stageNote` labels an illustrative stage
("Sample data"); omit it for a real screenshot.
## landing-pricing.tsx
The landing page is cached and does not know the visitor's country, so it shows offers of rules without a country.
`/billing` and checkout use the real country.
## landing-terminal-mock.tsx
### `LINES`
Keep every line at 33 characters or fewer: longer ones are cut off at 360px.
## org-assessment-mock.tsx
### `RULES`
Mirrors `ProctoringConfig` in backend/internal/assessment/models.go.
## org-landing-content.ts
### `ORG_STATS`
Marketing claims are checked against docs/core/orgs.md, docs/core/rbac.md, docs/collab/session-booking.md,
docs/learning/wiki.md, docs/learning/public-tests.md, backend/internal/assessment and the org_starter pricing seed.
### `ROLE_MATRIX`
org-landing-content.test.ts compares role names and every tick with backend/internal/authz/testdata/role_matrix.golden.json.
## Reduced motion in the mocks
`useReducedMotion` is unknown on the server, so it must never change `initial` (breaks hydration); only set durations
and delays to 0.
