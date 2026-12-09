## 1. New UI pieces, token and i18n (frontend/)

Each task lands its tests with "[<scenario ID>]" at the start of the title where a scenario applies; component-only behaviour gets Vitest tests that the page tests in groups 2 and 3 rely on. Targeted Playwright: desktop-chromium, `--grep-invert zshots`.

- [ ] 1.1 `src/ui/SearchField` (a `<form role="search">`, labelled `type="search"` input with the icon inset past which the text is padded, `maxLength` 200, native cancel button hidden, Enter submits without reload), its CSS and the token `--search-width: 22rem` in `styles/tokens.css` (role-named, listed in design.md); a token check test if the project has one for new tokens
- [ ] 1.2 `src/ui/Pager` (`<nav>` named by a label, Previous and Next `IconButton`s with accessible names and tooltips, native `disabled` at the ends, "Page n of m" with `Intl.NumberFormat`, wide row and the 360 px row with the text centred) and `src/ui/LiveStatus` (always rendered, visually hidden `role="status"`)
- [ ] 1.3 `useDebouncedCallback` hook (300 ms; `flush` for Enter cancels the timer and runs at once; cleared on unmount)
- [ ] 1.4 i18n: `adminTeachers.search.*` and `adminTeachers.pager.*` (en and ru, plural forms `_one/_few/_many/_other` where needed) as in design.md; `i18n/parity.ts` check passes
- [ ] 1.5 Tests: [web-admin-teachers/R6-S1] (field and label), [web-admin-teachers/R7-S11] (pager row at 360, en and ru, a Playwright test on `/admin`, which may wait for group 2's page), Vitest for `Pager` (disabled ends, names) and the hook (one call per pause, Enter flush)

Slice run: `cd frontend && npx vitest run` and targeted Playwright for the new ui pieces if any, then `npx tsc --noEmit`.

## 2. Paged, searchable list on the page (frontend/)

- [ ] 2.1 `api/adminTeachers.ts`: `listTeachersPage({page, size, q, signal})` returning `{items, total}` (keep `listTeachers`)
- [ ] 2.2 `AdminTeachersPage`: `q` and `page` from the URL (`useSearchParams`; trim, cut to 200, invalid `page` read as 1 with the URL rewritten by replace; blank `q` removed); one page request of size 20; count is `total`; `load()` uses the current `q` and `page`, `loadSeq` keeps newest-wins; first load, empty, no-match (with "Clear search" focusing the field), error and the failed-view-change rule (rows and count removed, same-view refresh keeps them); old rows with `aria-busy` during a new load; the field always shown
- [ ] 2.3 Search behaviour: local draft, debounced replace into the URL, Enter at once, a search drops `page`; `LiveStatus` filled after the response of a search or Clear search only
- [ ] 2.4 Tests: [web-admin-teachers/R1-S1] to [web-admin-teachers/R1-S11] (update the existing ones that read the count or the full list; replace "A two-page teacher list shows every row…" with R1-S10), [web-admin-teachers/R6-S2] to [web-admin-teachers/R6-S13]

Slice run: Vitest for the page, targeted Playwright (desktop-chromium, `--grep-invert zshots`) for `adminTeachers.spec.ts`, the 360 px case of [web-admin-teachers/R6-S13] and the plural forms of [web-admin-teachers/R6-S9], then `scripts/check-scenario-coverage.sh`.

## 3. Pager, page in the URL and the frame's focus rule (frontend/)

- [ ] 3.1 Pager on the page: above (on the toolbar row) and below the table, hidden for one page or none; a press pushes `?page=` (1-based, absent for page 1) with the new text at once; focus stays on the pressed button, or goes to the other chevron if it became disabled; a bottom press scrolls the list top into view (`behavior: 'auto'`); past-the-end shows "Loading…" and replaces to the last page; the failed page load rule; `LiveStatus` "Page n of m" after a page response
- [ ] 3.2 `AppFrame.useFocusHeadingOnNavigation`: skip when only the query string changed (same pathname), for push, pop and replace; a path change still focuses the h1
- [ ] 3.3 Tests: [web-admin-teachers/R7-S1] to [web-admin-teachers/R7-S10]; keep the existing tests of [web-client/R36-S9] passing

Slice run: Vitest for the page and the frame, targeted Playwright (desktop-chromium, `--grep-invert zshots`) for R7 and R36 focus, then `scripts/check-scenario-coverage.sh`.

## 4. The new teacher is pinned into the current view (frontend/)

- [ ] 4.1 After create: one extra request with `q=<email>`, the row pinned first in the current view with the Just added badge (removed from the response rows if present, the search and page unchanged), the issued link after it; the pin ends on the next search or page change and the link box then stays above the list or moves to its row; either request failing keeps the link above the list with the error and Try again (R3-S5)
- [ ] 4.2 Tests: [web-admin-teachers/R2-S1], [web-admin-teachers/R2-S8], [web-admin-teachers/R2-S15], [web-admin-teachers/R2-S16], [web-admin-teachers/R3-S5], [web-admin-teachers/R3-S8], [web-admin-teachers/R3-S9] (update the stubs of the existing R2 and R3 tests for the by-email request)

Slice run: Vitest and targeted Playwright (desktop-chromium, `--grep-invert zshots`) for the create and link scenarios, then `scripts/check-scenario-coverage.sh`.

## 5. Design docs (docs only)

- [ ] 5.1 Update `.agents/design/design-code.md`: "Components/Data table" (search and pager are shipped, with the toolbar row), "Deferred" (remove admin search and paging), "Components/Fields" (the search field), the token `--search-width` in the token list; `.agents/design/index.md` only if a heading changes

## 6. Workflow follow-up

- [ ] 6.1 The test-runner runs the full suite on desktop-chromium, phone-chrome and phone-safari after the last slice
- [ ] 6.2 Final shots per the shot list in design.md and the live-check items, then the visual review
- [ ] 6.3 Code review gate
- [ ] 6.4 Archive the change in the same PR (sync `web-admin-teachers` R1, R2, R3, R6, R7 and `list-paging` R1)
- [ ] 6.5 Mark the PR ready for the final code owner review
