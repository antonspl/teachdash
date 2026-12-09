# Admin teachers: search field and pager (issue #319)

## Clarifications

Source: issue #319 (redesign, admin teachers page: search and paging; plan step 6b). The engineer's decisions, as given:

1. Page size 20.
2. Search runs as you type, debounced about 300 ms; Enter runs it at once (and cancels the pending timer, so one request).
3. `q` and `page` are kept in the URL query, so reload and Back keep them.
4. Pager above and below the table, as `design-code.md` shows; hidden when there is only one page.
5. The count beside the "Teachers" heading is the response `total` for the current search.
6. A just-added teacher stays pinned at the top of the current view with the "Just added" badge until the next search or page change; adding a teacher with a search active keeps the search (O5).
7. An empty search result shows "No teachers match …" with a "Clear search" action; "No teachers yet" stays for no teachers at all.
8. #73 and #157 are not folded.
9. Search and paging for the teacher's students and courses pages are out of scope; filed as #327.
10. (Q1) Visible label "Search by name or email" / «Поиск по имени или электронной почте», no placeholder; search icon inside the field with text inset past it; `<form role="search">`; field width `min(100%, --search-width)` with a new token `--search-width: 22rem`.
11. (Q2) Wide: the top pager on the same row as the field, right-aligned; the bottom pager right-aligned. At 360: a full-width row, Previous at the start, "Page n of m" centred, Next at the end. Previous/Next are icon buttons (chevrons) with accessible names and tooltips; disabled at the ends.
12. (Q3) One always-rendered, visually hidden `role="status"` region, filled only after a search or page response (not on first load or row actions): "N teachers found" (plural keys, ru one/few/many), "No teachers match the search", "Page 2 of 5". The visible count and no-match text are not live.
13. (Q4) After a pager press focus stays on the pressed button; if it just became disabled, focus goes to the other chevron of that pager; a bottom-pager press scrolls the list top into view (instant). In scope: `AppFrame`'s focus-the-h1-on-navigation (`useFocusHeadingOnNavigation`, `AppFrame.tsx:36-47`) skips navigations that change only the query string (refined by decision 22: only the page's own query-only changes and Back/Forward). Page changes push history entries (Back steps through pages); typing in the search, Enter and Clear search replace (per the frontend-researcher report: a search commit that pushed would also have moved focus to the h1).
14. (Q5) "Clear search" moves focus to the (now empty) field, clears it and resets to page 1. After typing or Enter focus stays in the field.
15. (Q6) A load that fails after the view changed (new search or page) removes the stale rows and the count, shows the alert with "Try again" and keeps the field. A failed refresh of the same view keeps the previous rows (existing R1-S8 behaviour, minus the multi-page walk).
16. (Q7) The URL page is 1-based and omitted for page 1. A page past the end shows "Loading…", then replaces to the last page, no message. Invalid `page` values read as 1 and the URL is rewritten (replace), no error. `q` is trimmed, cut to 200 UTF-16 units without splitting a surrogate pair (the unit the backend counts), and the field has `maxLength` 200.
17. (Q8) The search field is always shown, also when there are no teachers.
18. (Q9) During a new load the old rows stay, with `aria-busy`, no spinner or dimming; the pager text updates at once.
19. (O1, option b) After Add teacher the page fetches the new teacher by `q=<email>` and pins that row at the top of the current view with the badge and the issued link under it. This changes `web-admin-teachers` R2 and R3 scenarios.
20. (O3) When the pin clears, the badge goes; the issued-link box stays, shown above the list when its row is not in the view (as R3 already says).
21. (O2) The `list-paging` R1 text names the fields matched: name or email (backend `TeacherListRepository.java:27-28`). A one-line modification of that requirement in this change. Moved to #327 (see decision 27).
22. (F8) The `AppFrame` rule that a navigation changing only the query string does not move focus to the h1 goes into a `web-client` delta: MODIFIED R36 and R36-S9, plus the scenario R36-S28 that the rail link from `/admin?page=3` to `/admin` (path the same, query changes) still focuses the h1 as R36 says. The duplicate rule is removed from `web-admin-teachers` (kept as a reference to web-client R36). Task 5.1 also updates the `design-code.md` Accessibility focus rule.
23. (Q1) Search text (`q`, a name or an email) in the page URL and in API request query strings is accepted. Recorded in design.md: today nothing logs request URLs (`infra/Caddyfile` has no `log` directive; no Tomcat access log); whoever adds access logging must strip or redact `q` (constitution §5: no full personal data in logs). The admin's own browser history keeps it.
24. (F2, F5) The pin lookup after create sends `q=<email>`, `page=0`, `size=100` and pins the item whose `id` equals the created id. If the lookup fails, or finds no matching id, while the list reload succeeds: no error, no badge, the issued link shows above the list. If the email is longer than 200 characters, the lookup is not sent and the result is the same. The combinations of list reload and lookup outcomes are covered by scenarios; R3-S5 is about the list reload failing; R3-S8 names the held request (the by-email lookup).
25. (Q2) A pager press during the typing pause cancels the pending search: the field returns to the URL's `q` and the pager moves.
26. (F16) When a repeated pin lookup fails while the pin lasts, the pin ends and focus moves to "Add teacher" (when focus was on the pinned row or would otherwise be lost); a scenario covers it (R2-S22).
27. To stay within 6 requirements, the change adds a MODIFIED `web-client` R24 (R24-S1: 93 names, naming `--search-width` in the list; R24-S2: the value list carries `--search-width` `22rem`; the rest of R24 copied unchanged) in the existing `web-client` delta file, and drops the `list-paging` R1 delta (decision 21: naming name and email as the matched fields) from this change; decision 21 is moved to #327.

## Research angles

- Code (researcher): the page, API and UI pieces today. Conclusion: `AdminTeachersPage` loads every row through `listTeachers()` / `fetchAllPages` (size 100) and drops `total`; the count is `teachers.length`; `load()` serves row actions, create and retry and must use the current `page` and `q`; `loadSeq` keeps newest-wins; `pinnedId` is never cleared today. Add `listTeachersPage({page, size, q, signal})` returning `{items, total}` and keep `listTeachers` (courses, students and `pages.test.ts` use `fetchAllPages`). No pager, debounce helper or `useSearchParams` exists; icons `search`, `chevLeft`, `chevRight` exist. Backend: bad `page`/`size` is 400, `q` over 200 is 400 `TOO_LONG`, a page past the end is 200 with empty `items` and the real `total`. No backend change.
- UI (`frontend-researcher-1`, `.agents/reports/ui-admin-teachers-search/frontend-researcher-1.md`): toolbar row (label, field, top pager) between header and table, bottom pager, stale rows with `aria-busy`, one live status region; one new token and three new `src/ui` pieces; `AppFrame` focuses the h1 on every non-REPLACE navigation, which a page change would trigger (decision 13).

## Why

The admin teachers page loads every teacher at once and has no search. With about 1000 teachers (constitution §8) the list needs a search field and a pager. The backend already pages and searches (`list-paging`).

## What changes

- `web-admin-teachers`: R1 (paged list, count is `total`), R2 and R3 (the new teacher is pinned into the current view) are modified; new R6 (search and pager, one requirement because of the limit of 6 requirements).
- `web-client` R36 and R36-S9: a query-only change made by a page's own controls does not move focus to the h1; new scenario R36-S28 (decision 22).
- `web-client` R24: R24-S1 now lists 93 token names and R24-S2 the value of the new token `--search-width` (decision 27).
- `list-paging` R1 is not changed here; naming the matched fields is moved to #327 (decisions 21, 27).
- Frontend only: `listTeachersPage`, URL state for `q` and `page`, a debounce hook, `SearchField`, `Pager` and a visually hidden live status in `src/ui`, the token `--search-width`, i18n (en and ru), `AppFrame` skips the h1 focus for the page's own query-only navigation, design-code docs.

## Out of scope

Search and paging for the teacher's students and courses pages (#327); #73 and #157; the bare number beside the heading (design-code shows "42 teachers"; existing, not touched); any backend change; sorting and filters; changing the page size.

## Impact

Specs: `web-admin-teachers` R1, R2, R3 modified and R6 added; `web-client` R36 and R24 modified (6 requirements in total). Tests: `AdminTeachersPage.test.tsx` ("A two-page teacher list shows every row…" is replaced) and `adminTeachers.spec.ts` change; stubs match `/api/admin/teachers` by path, so most stay valid. Design docs: `.agents/design/design-code.md` (Data table, Deferred, Fields, Accessibility).
