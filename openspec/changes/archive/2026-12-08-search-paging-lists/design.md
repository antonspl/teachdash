## Context

Three lists return bare arrays: the admin's teachers (`findByRoleOrderByName`, Spring Data JDBC), a teacher's students (`TeacherStudentRepository.findStudents`, JdbcClient) and a teacher's courses (`CourseRepository.findByTeacher`). The spec is in `list-paging` R1 and the modified requirements of `accounts`, `student-enrolment`, `courses`, `web-admin-teachers` and `web-content-structure`. The decisions are D1-D12 in the proposal. Constitution sections read: 2 (one test per scenario, Red rules), 3 (code layout), 5 (no user text in logs), 7 (no new dependency), 8 (teacher scoping), 9 (Cyrillic search), 10 (no third-party calls).

## Goals / Non-Goals

- Goals: one paged and searchable contract on three endpoints; the two existing frontend consumers keep working with no visible change.
- Non-goals: the UI for search and paging (#319), an index, an extension, NFC, accent folding, paging the admin's per-teacher students endpoint.

## Decisions

1. **Data layer: JdbcClient, hand-written SQL.** Each list gets a repository method `findPage(scope, q, size, offset)` and `count(scope, q)` that share one WHERE fragment. The teacher list moves off `findByRoleOrderByName` to a JdbcClient query (the Spring Data method stays only if another caller uses it). Page: `order by ... limit :size offset :page * size`. `page * size` is computed in `long` (page has no upper bound; a huge page gives an empty page, not an overflow). The count query is `select count(*)` with the same WHERE and bind values, so `total` matches the page.
2. **Search predicate.** `q` is normalised in the service with `Normalize.name` (D5); blank means no predicate. Otherwise `translate(lower(col), 'ё', 'е') like translate(lower(:pattern), 'ё', 'е') escape '\'` (D6), with the pattern `'%' + escape(q) + '%'` built in Java (`LikePattern`, which rejects a NUL or a lone surrogate as 400 `VALIDATION_FAILED` with `errors` `[{q, INVALID_FORMAT}]`). Both sides are folded in SQL, so Java and PostgreSQL folding cannot differ; escaping in Java first is safe because `lower` does not change `\`, `%` or `_`; the database `lower()` handles Cyrillic under the `en_US.utf8` ctype (research B). Teachers and students use `(name predicate or email predicate)`; courses use `title`. Email is lowered by the same expression (emails are stored lowercase, the expression keeps it correct anyway).
3. **LIKE escape helper in `common`.** One small class (for example `com.teachdash.common.search.LikePattern`) with `contains(String normalisedTerm)`: escapes `\`, then `%`, then `_`, and wraps with `%`. Used by the three repositories. The SQL always says `escape '\'`. Unit-tested in `common`, plus the scenarios list-paging R1-S9.
4. **Parameters.** One controller-level binding: `@RequestParam(defaultValue = "0") @Min(0) int page`, `@RequestParam(defaultValue = "20") @Min(1) @Max(100) int size`, `@RequestParam(required = false) @Size(max = 200) String q`, with `@Validated` where the controllers need it. `ApiExceptionHandler` already maps `@Min`/`@Max` to `INVALID_FORMAT`, `@Size` to `TOO_LONG` and a type mismatch to `INVALID_TYPE` with the parameter name as the field (api-errors R1-S9), so no handler change and no `api-errors` delta. A shared `PagedResponse<T>(List<T> items, long total)` record in `common` is the response; the item DTOs are unchanged. The 200-character limit counts UTF-16 units like every `@Size`.
5. **Sort orders (D9).** Teachers: `order by name collate "und-x-icu", id`. Students: unchanged `name collate "und-x-icu", id`. Courses: unchanged `created_at desc, id`. The collation is needed because the alpine image has no locale collation (research B); the `id` tie-breaker makes every page boundary deterministic (list-paging R1-S12).
6. **Scoping (constitution section 8).** The students and courses queries keep their `teacher_id = :teacherId` condition and add the search and the limit inside the same WHERE; the count has the same `teacher_id`. A search term can never widen the scope because it is bound, not concatenated. Teachers list: `role = 'TEACHER'` as today.
7. **The admin's per-teacher students endpoint (D11).** It keeps calling the existing unpaged `findStudents(teacherId)`; the paged query is a separate method (`findStudentsPage`), so R3 of `student-enrolment` is untouched and student-enrolment R2-S13 pins it.
8. **No index (D8), no NFC (D7).** A sequential scan over about 1000 users and short per-teacher lists is fine; no index helps `'%x%'`. An NFD-stored name is found only by an NFD term; stored text is not NFC today.
9. **Logging (constitution section 5).** The search text is user input: it is never logged, put in a trace attribute or a metric. No new log line is added.
10. **Frontend fetch-all loop (D4).** `listTeachers` and `listCourses` request `?page=0&size=100`, then `page=1`, and so on until the loaded count reaches `total` or a page comes back empty (a guard against a shrinking list); they return the concatenated items, so pages and the header count (`items.length`) are unchanged. A response that is not an object with an `items` array and a numeric `total` throws, which the pages show as the load-error state; `listTeachers` no longer returns `[]` for a non-paged body. Any failing request fails the whole load (D14, decision 6; a Vitest case, no scenario ID); on a refresh the previous full list and count stay, as for any failed refresh (R1-S8, D15). Items whose id is already loaded are dropped when a page is appended, so a list that changes between requests never renders one id twice (duplicate React key, count above the real number). #319 replaces the loop with a pager.

## Existing scenarios and tests this change touches

Backend (scenario tests that read a list and so move from an array to `{items, total}`; moved in pass 1 together with the new tests, since the scenario text changes):

- `accounts/R12-S1`, `R12-S2`, `R12-S3` (`TeacherManagementTest`), and every other backend test that reads `GET /api/admin/teachers` as a list (for example `AccessControlTest`, `SessionFailureTest`, `AdminEnrolmentTest`, the teacher deactivation tests, `MalformedIdTest`; check each `get("/api/admin/teachers")` hit). A test that only checks a 403 or 401 stays as it is.
- `courses/R3-S1` to `R3-S8` (`ListCoursesTest`) and tests that read `GET /api/teacher/courses` for setup or assertions (`UnassignCourseTest`, `CreateCourseTest`, `RenameCourseTest`, `ViewCourseTest` and others; check each hit).
- `student-enrolment/R2-S1`, `R2-S9` (`StudentListTest`) and every other test that reads `GET /api/teacher/students` as a list (`StudentRegistrationTest`, `StudentRemovalTest`, `StudentLanguageTest`, join-link tests; check each hit).
- `accounts/R4-S11` (`SessionFailureTest`, "a teacher list too large for the response buffer"): it creates 150 teachers and spies `findByRoleOrderByName`, which the teacher list no longer calls, and the default page holds 20. It keeps a large body by requesting `size=100` (a body of 100 teachers) and spying the new paged teacher query method; its scenario text needs no delta. No other test spies or mocks `findByRoleOrderByName` (grep).
- The tests of the admin's per-teacher students endpoint (`AdminEnrolmentTest`) stay as they are.

Frontend stubs that return a bare array for these GET routes move to `{items, total}` (the unit stubs `json([...])` become `json({items: [...], total: n})`):

- Vitest: `AdminTeachersPage.test.tsx` (about 38 sites, incl. lines 87, 214, 681-713), `CoursesPage.test.tsx` (11 stubs), `ProfilePage.test.tsx:141`, `frame.test.tsx:70-71`, `languageSwitch.test.tsx:83`, `ruPages.test.tsx` (lines 142-145, 269, 385, 483, 513, 857), `App.test.tsx` (2). `CoursePage.test.tsx` (stubs the lesson list or one course) is probably unaffected; confirm. The API-level tests of `listTeachers` and `listCourses`, if any, change with them.
- Playwright: `e2e/courses.spec.ts` (line 31 and the other `**/api/teacher/courses` GET routes), `adminDialogs.spec.ts:15`, `rail.spec.ts`, `russianFit.spec.ts`, `publicFrame.spec.ts`, `busyButton.spec.ts`, `passwordToggle.spec.ts`, `lessons.spec.ts` (check each; read each `admin/teachers` and `teacher/courses` GET route). A route glob such as `**/api/admin/teachers` no longer matches `?page=0&size=100`: it needs a query wildcard (`**/api/admin/teachers?*` or a function matcher on the pathname); a POST on the same path is unaffected (`e2e/accounts.ts:98`). The wildcard applies to GET list routes only: the POST holds on the same paths (`adminDialogs.spec.ts:148,225`, `busyButton.spec.ts:273`, `courses.spec.ts:292`) keep their exact globs, since a `?*` glob would not match a POST without a query; use separate constants or a pathname matcher. `holdRefresh` at `adminDialogs.spec.ts:204` is a GET hold and needs the wildcard.

## Risks / Trade-offs

- The fetch-all loop sends one request per 100 teachers; at about 1000 teachers that is 10 requests on opening `/admin`. Accepted until #319 (D4).
- No index: a search is a sequential scan. Fine at these sizes (D8); revisit if the user table grows far beyond 1000.
- NFD names are not found by an NFC term and the other way round (D7); accent folding is absent (decision 5).
- An unbounded `page` is accepted; the offset is computed in `long`.
- A shrinking list between two page requests can drop or repeat a row in the fetch-all load; the next load fixes it. Accepted.

## Migration Plan

No Flyway migration. Backend and frontend ship together in one PR; the frontend and the backend must be deployed together because the old frontend cannot read the paged body (single deployment, auto-deploy).

## UI design

UI design: none, the change renders no new or different UI. `listTeachers` and `listCourses` read the paged body and load every page, so the admin teachers page and the Courses page look and behave as before (visual plan "no visible change", D12). The sections below are the checklist from `.agents/reports/search-paging-lists/frontend-researcher-1.md`.

### Screens touched

`/admin` (admin teachers page) and `/teacher` (Courses page): data loading only.

### Layout (desktop and 360 px)

Unchanged on both.

### States per screen (empty, error, loading, disabled, success)

Unchanged, with one behaviour fix: a body that is not a page shows the existing load-error state on `/admin` (before: a false empty state) and on `/teacher` (as before). Empty is a page with no items. Loading text, disabled and success states are unchanged.

### Copy (i18n keys and text)

No new key, no new text.

### A11y (focus order, keyboard, aria-*)

Unchanged.

### Components and tokens (reused or new)

Nothing new: no component, no token.

### Visual plan per screen and state

No visible change on any screen or state. Admin teachers page: same hierarchy (h1 "Teachers", muted count, accent "Add teacher", table), same tokens, same density at desktop and 360 px; loading, empty, error and success unchanged. Courses page: the same. Left out: nothing.

### Live-check items

- `/admin`, ADMIN, en: the list shows all seeded teachers and the count equals the rows (confirms the paged shape is read).
- `/admin`, ADMIN, ru, 360 px: the same list loads, no empty state.
- `/teacher`, TEACHER, en: the course list loads, no error banner.
- `/admin` with more teachers than one page of 100, if the data allows: the count and the rows agree (the fetch-all loop).

### Shot list

No screenshots: nothing visible changes, so there is no before and after pair to compare. If the engineer wants a regression shot: one 1280x800 full shot of `/admin` (ADMIN, en) with several teachers, showing the list and the count.

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.

- `design-code.md#Components/Page header`: "A flex row: the title and the count (muted) on the left, the page action on the right ... The header is capped to the same width as its list."
- `design-code.md#Components/Data table`: "Search and paging (a search field with a label, "Page 1 of 5" with previous and next buttons above and below) are part of the direction but ship later with the backend (a separate issue)." Not built here (#319).
- `design-code.md#Redesign plan` 6b: "search and paging, a new issue with the backend change".
- `design-code.md#Layout and screens` (`/admin`): "one h1, "Teachers" with the count beside it on desktop ... "Admin cabinet" is no longer shown."
- `project-rules.md#C3`: tokens only; reuse an existing token first. `C14`: empty states are text plus a `src/ui/` action.
- `index.md#Precedence`: the change's spec > design code > project rules > visual criteria > vendored sources.
- This change adds no copy, tokens, components or states.
