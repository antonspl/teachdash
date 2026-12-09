## 1. New UI pieces, token and i18n (frontend/)

Each task lands its tests with "[<scenario ID>]" at the start of the title where a scenario applies; component-only behaviour gets Vitest tests that the page tests in groups 2 and 3 rely on. Targeted Playwright: desktop-chromium, `--grep-invert zshots`.

- [x] 1.1 `src/ui/SearchField` (a `<form role="search">`, labelled `type="search"` input with the icon inset past which the text is padded, `maxLength` 200, native cancel button hidden, Enter submits without reload), its CSS and the token `--search-width: 22rem` in `styles/tokens.css` (role-named, listed in design.md); a token check test if the project has one for new tokens
- [x] 1.2 `src/ui/Pager` (`<nav>` named by a label, Previous and Next `IconButton`s with accessible names and tooltips, native `disabled` at the ends, "Page n of m" with `Intl.NumberFormat`, wide row and the 360 px row with the text centred) and `src/ui/LiveStatus` (always rendered, visually hidden `role="status"`)
- [x] 1.3 `useDebouncedCallback` hook (300 ms; `flush` for Enter cancels the timer and runs at once; `cancel` for a location change the search did not make and for a pager press; cleared on unmount)
- [x] 1.4 i18n: `adminTeachers.search.*` and `adminTeachers.pager.*` (en and ru, plural forms `_one/_few/_many/_other` where needed) as in design.md; `i18n/parity.ts` check passes
- [x] 1.5 Tests: [web-admin-teachers/R6-S1] (field and label), [web-admin-teachers/R6-S24] (pager row at 360, en and ru, a Playwright test on `/admin`: not done here, moved to task 3.3 because `/admin` shows no pager before group 3), Vitest for `Pager` (disabled ends, names) and the hook (one call per pause, Enter flush, cancel)
- [x] 1.6 [web-client/R24-S1] `styles/tokens.test.ts`: the literal token list gains `--search-width` `22rem` (93 names), so R24-S1 and R24-S2 hold

Slice run: `cd frontend && npx vitest run` and targeted Playwright for the new ui pieces if any, then `npx tsc --noEmit`.

## 2. Paged, searchable list on the page (frontend/)

- [x] 2.1 `api/adminTeachers.ts`: `listTeachersPage({page, size, q, signal})` returning `{items, total}` (keep `listTeachers`)
- [x] 2.2 `AdminTeachersPage`: `q` and `page` from the URL (`useSearchParams`; trim, cut to 200 UTF-16 units (`.length`), never splitting a surrogate pair (test: 199 letters and an emoji give the 199 letters); `page` valid only as 1 to 999999 in ASCII digits, anything else read as 1 with the URL rewritten by replace; blank `q` removed); one page request of size 20; count is `total`; `load()` reads the current `q` and page from a ref at send time, so a reload after a row action, create or Try again uses the view in the URL then, and `loadSeq` keeps newest-wins; first load, empty, no-match (with "Clear search" focusing the field), error and the failed-view-change rule (rows and count removed, same-view refresh keeps them); old content with `aria-busy` on the list area during a new load; the field always shown; past the end with `total` 0 replaces to page 1
- [x] 2.3 Search behaviour: local draft that follows the URL on Back, Forward and the rail link and is never rewritten by its own commit; debounced replace into the URL, Enter at once, a search drops `page`, a commit equal to the URL's `q` does nothing, a location change the search did not make cancels the timer; `LiveStatus` cleared before each message and after a failed load, filled after the response of a search or Clear search ("N teachers found" for the whole list) only
- [x] 2.4 Tests: [web-admin-teachers/R1-S1] to [web-admin-teachers/R1-S12] (update the existing ones that read the count or the full list; replace "A two-page teacher list shows every row…" with R1-S10; R1-S2, R1-S4, R1-S7 and R1-S9 now read the pinned row, not a refreshed list), [web-admin-teachers/R6-S2] to [web-admin-teachers/R6-S13], [web-admin-teachers/R6-S26] to [web-admin-teachers/R6-S28]

Slice run: Vitest for the page, targeted Playwright (desktop-chromium, `--grep-invert zshots`) for `adminTeachers.spec.ts`, the 360 px case of [web-admin-teachers/R6-S13] and the plural forms of [web-admin-teachers/R6-S9], then `scripts/check-scenario-coverage.sh`.

## 3. Pager, page in the URL and the frame's focus rule (frontend/)

- [x] 3.1 Pager on the page: above (on the toolbar row) and below the table, hidden for one page or none; a press pushes `?page=` (1-based, absent for page 1) with the new text at once and cancels a pending search timer, the field returning to the URL's `q`; focus stays on the pressed button, or goes to the other chevron if it became disabled, also for Back and Forward from a pager; if the pager is gone and focus was in it, focus goes to "Try again" or the search field; a bottom press scrolls the list top into view (`behavior: 'auto'`); past-the-end shows "Loading…" and replaces to the last page; the failed page load rule; `LiveStatus` "Page n of m" after a page response; the focus rule applies only when the pressed button had focus; after a successful "Try again" on this page focus goes to the search field (R1-S3, R6-S11, R6-S23); when the pager unmounts at "Loading…" (past the end) focus goes to the field once, only when focus was in the pager (R6-S30)
- [x] 3.2 `AppFrame.useFocusHeadingOnNavigation` (web-client R36 delta): skip the h1 focus when the pathname equals the last handled one (a ref next to `handledKey`, safe under StrictMode) and the navigation is a POP or one the page marks as its own query-only change (the pager's push); a path change and a link click to the same path (the rail link from `/admin?page=3` to `/admin`) still focus the h1; `AppFrame` tests for each case
- [x] 3.3 Tests: [web-admin-teachers/R6-S14] to [web-admin-teachers/R6-S25] and [web-admin-teachers/R6-S29] to [web-admin-teachers/R6-S30], and the Next half of [web-admin-teachers/R6-S26] (its Back and rail-link half is tested in group 2); [web-client/R36-S9] and [web-client/R36-S28]; keep the other tests of R36 passing

Slice run: Vitest for the page and the frame, targeted Playwright (desktop-chromium, `--grep-invert zshots`) for R6 paging and R36 focus, then `scripts/check-scenario-coverage.sh`.

## 4. The new teacher is pinned into the current view (frontend/)

- [x] 4.1 After create: one lookup with `q=<email>`, `page=0`, `size=100` (not sent for an email over 200 characters), with its own sequence; the item whose `id` equals the created id pinned first in the view current when the lookup was sent (dropped if the URL's view changed before it answered), with the Just added badge, removed from the response rows if present, the search and page unchanged, the issued link after it; each reload while the pin lasts, Try again included, repeats the lookup so the row shows current data and `refocusId` finds its buttons; a repeated lookup that fails or no longer finds the id ends the pin, with focus to "Add teacher" when it was on the pinned row (R2-S22), or to the search field after a Try again press (R3-S5); a 401 on the lookup goes through the session-ended flow; the pin ends on the next search or page change; a lookup that fails, finds no matching id, is not sent or arrives for another view leaves no pin and no error, with the link above the list; the list reload failing shows the error and Try again (Try again repeats the lookup while a pin lasts and sends none otherwise)
- [x] 4.2 Tests: [web-admin-teachers/R2-S1], [web-admin-teachers/R2-S8], [web-admin-teachers/R2-S15] to [web-admin-teachers/R2-S22], [web-admin-teachers/R3-S5], [web-admin-teachers/R3-S8] (hold the by-email lookup), [web-admin-teachers/R3-S9], [web-admin-teachers/R3-S10] (update the stubs of the existing R2 and R3 tests for the by-email request)

Slice run: Vitest and targeted Playwright (desktop-chromium, `--grep-invert zshots`) for the create and link scenarios, then `scripts/check-scenario-coverage.sh`.

## 5. Design docs (docs only)

- [x] 5.1 Update `.agents/design/design-code.md`: "Components/Data table" (search and pager are shipped, with the toolbar row), "Deferred" (remove admin search and paging), "Components/Fields" (the search field), "Buttons, icons and tooltips" (the pager's icon-only chevrons), "Accessibility" (the focus rule: a view change focuses the heading, but a query-only change made by a page's own controls does not; a link to the same path does), the token `--search-width` (`22rem`, "search field width") as a new row of the "Layout" table under "Tokens", so that web-client R24's "exactly the design-code token tables" holds; `.agents/design/index.md` only if a heading changes

## 6. Workflow follow-up

- [x] 6.1 The test-runner runs the full suite on desktop-chromium, phone-chrome and phone-safari after the last slice
- [x] 6.2 Final shots per the shot list in design.md and the live-check items, then the visual review
- [x] 6.3 Code review gate
- [x] 6.4 Archive the change in the same PR (sync `web-admin-teachers` R1, R2, R3, R6, `web-client` R24, R36)
- [x] 6.5 Mark the PR ready for the final code owner review
