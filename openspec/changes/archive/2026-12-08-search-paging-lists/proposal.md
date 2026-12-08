# Search and paging for the admin's teacher list, a teacher's students and courses

## Clarifications

Source: issue #204 and its Clarify comment. The engineer's decisions, as given:

1. Response shape: the lists return a paged object (items plus total). This change also makes the small frontend fix so the admin teachers page reads the new shape; the search field and the pager stay in #319.
2. Paging: page number and page size (`?page=&size=`), with a total count. No cursor.
3. Search fields: teachers and students by name and email; courses by title.
4. Teacher scoping: a teacher's search and paging return only that teacher's students and courses; tests cover another teacher's data (issue Decisions).
5. Question (AskUserQuestion): "May the change add a PostgreSQL extension (pg_trgm/unaccent)?" Chosen option: "No extension (Recommended)". The search is plain `lower()`/`ILIKE` matching, with no new PostgreSQL extension.
6. The engineer's own decision (session 2026-12-08), answering "Убрать эти 5 фронтовых сценариев из спеки и продолжить без тебя?": "да. и запиши это решение". The scenarios `web-admin-teachers/R1-S10`, `R1-S11`, `R1-S12` and `web-content-structure/R1-S8`, `R1-S9` are dropped from the spec deltas. The frontend shape fix (`listTeachers`/`listCourses` read `{items, total}`, fetch all pages, throw on a non-page body) has no visible change; it stays in the change and is proven by Vitest in task 4.1 without scenario IDs. The existing scenarios describe the visible behaviour. Reason: frontend scenarios cannot be covered by tests in pass 1 (frontend tests belong to pass 2), so the delegated tests gate cannot pass (`gate-check tests` failed only on `coverage` red, CI run 48091360200), and an invisible adaptation needs no scenario.

Decided by the main agent on the engineer's delegation (unattended run: "implement #204 in the delegation mode. Do everything yourself"); each is the option easiest to undo, and the engineer can overrule any of them at a gate:

- D1. The Courses page frontend fix is in this change (the same small fix as the admin teachers page: read `{items, total}`). Reason: decision 1 says the lists return a paged object and `listCourses` throws on a non-array, so a legacy unpaged courses list would contradict decision 1 and break `/teacher`. Undo: revert the `courses.ts` change.
- D2. `page` is 0-based with default 0; `size` defaults to 20 with a maximum of 100. Reason: the Spring convention; #319 shows page + 1. Undo: change the defaults.
- D3. Out-of-range parameters (page below 0, size below 1 or above 100, a non-integer) give 400 `VALIDATION_FAILED` in the existing format, with the parameter as the field. A page past the end gives 200 with empty `items` and the real `total`. Reason: rejecting is easier to relax later than clamping is to tighten.
- D4. The frontend clients (`listTeachers`, `listCourses`) fetch all pages with `size=100` until they hold `total` items, so no item silently disappears before #319; no visible UI change; the header count stays the number of rows. `listTeachers` throws on a non-paged body (the load-error banner) instead of returning `[]`. Undo: #319 replaces the loop with a pager.
- D5. `q` is trimmed with the existing `Normalize.name` helper; blank or missing means no filter; longer than 200 characters gives 400 `TOO_LONG`; the match is a case-insensitive substring match with the LIKE wildcards (`\`, `%`, `_`) escaped; teachers and students match name OR email, courses match title.
- D6. ё and е are equal in search (`translate(lower(col), 'ё', 'е')` on both sides, after `lower`, so Ё too). Reason: Russian users type е for ё. Query time only, no migration. Undo: drop the `translate`.
- D7. No NFC normalisation of the term; the stored text is not NFC (archived `courses-create` design), so normalising only the term would make NFD rows unfindable. A documented limitation. No accent folding (no `unaccent`, decision 5).
- D8. No new index. No index helps `'%x%'`, and the sizes are small (about 1000 teachers, short per-teacher lists).
- D9. Sort orders: teachers by `name collate "und-x-icu"`, then `id` (adds the id tie-breaker and the collation students already use); students unchanged (`name collate "und-x-icu"`, `id`); courses unchanged (`created_at desc`, `id`; courses R3 "newest first").
- D10. Response shape `{"items": [...], "total": <count of all matches>}`; the item DTOs are unchanged; `total` uses the same WHERE as the page.
- D11. `GET /api/admin/teachers/{id}/students` (it shares `findStudents` today) stays unchanged and unpaged; the paged query is a separate method.
- D12. `frontend-researcher-1` read only part of the design sources because nothing visible changes; accepted.
- D13. Out-of-range `page`/`size` use the existing error codes: `INVALID_FORMAT` for a value out of range, `INVALID_TYPE` for a non-integer. Reason: existing convention, no new code.
- D14. A failed later page in the fetch-all loop shows the load-error state, with no partial list. Reason: follows from D4 (the client throws).
- D15. A refresh that fails on a later page behaves as a failed refresh does today (web-admin-teachers R1-S8): the previous full list and count stay, with the error alert and Try again, and no partial list replaces them. Reason: follow the existing failed-refresh behaviour (decided by the main agent on the engineer's delegation).
- D16. Pass 1 (tests phase): accounts R4-S11 spies the new paged query instead of the old `findByRoleOrderByName`; pass 1 added the only stub, `TeacherListRepository` (`findTeachersPage`, `countTeachers`), implemented in pass 2. Reason: the old method no longer serves the list. Undo: rename in pass 2 with the approved test's spy.
- D17. Code review F3 (marked "issue") is fixed in this PR: the search term is lowered and ё-folded in SQL on both sides (`translate(lower(:pattern), 'ё', 'е')`), not in Java, so Java and PostgreSQL folding cannot differ. Reason: the project rule to fix review follow-ups in the same PR. Undo: fold the term in Java again. Report: code-gate-reviewer-1.md.
- D18. A `q` with a NUL character or a lone surrogate gives 400 `VALIDATION_FAILED` with `errors` `[{q, INVALID_FORMAT}]` (api-errors R1, R2), without echoing the value, instead of a 500. Reason: code review F1; PostgreSQL rejects zero bytes. Undo: relax the check in `LikePattern.forSearch`. Report: code-gate-reviewer-1.md.

## Research

- **A (researcher, code).** The three endpoints return unpaged arrays; the backend has no paging or search convention. Bad query parameters already give 400 Problem JSON through `ApiExceptionHandler` (`INVALID_TYPE`, `REQUIRED`; `@Min`/`@Max`/`@Size` through `HandlerMethodValidationException`). Admin teachers: `UserRepository.findByRoleOrderByName`, sorted by name only. Students: `TeacherStudentRepository.findStudents` (JdbcClient, `collate "und-x-icu"`, `id`), shared with the admin's per-teacher students endpoint. Courses: `CourseRepository.findByTeacher` (`created_at desc`, `id`). Consumers: the admin teachers page (`listTeachers`, lenient) and the Courses page (`listCourses`, throws on a non-array); students have none. Several stubs in unit and e2e tests return bare arrays. `design-code.md` 6b fixes no page size, sort, debounce or minimum length.
- **B (researcher, search matching).** The database is postgres:17-alpine (also in Testcontainers) with an `en_US.utf8` libc ctype; `lower()` and `ILIKE` fold Cyrillic correctly. No NFC normalisation exists. The LIKE wildcards are escaped in Java (`\`, then `%`, then `_`) and bound as `'%' + escaped + '%'` with `escape '\'`. No index helps `%term%`; a sequential scan is fine at these sizes. A stable order needs the `id` tie-breaker; the count uses the same WHERE.
- **frontend-researcher-1 (admin teachers page).** No visible change. `listTeachers` and `listCourses` must read `{items, total}`; `listTeachers` would otherwise return `[]` silently and show a false empty state. The Courses page breaks without the same fix (D1). No screen reads the students list. Report: `.agents/reports/search-paging-lists/frontend-researcher-1.md`.

## Why

The three lists are unpaged and unsearchable, which does not scale to about 1000 teachers and is the base for the search field and pager of #319. The change gives the backend the paged and searchable contract and keeps the two frontend lists working on it.

## What Changes

- `GET /api/admin/teachers`, `GET /api/teacher/students` and `GET /api/teacher/courses` accept `page`, `size` and `q` and return `{items, total}` (list-paging R1, accounts R12, student-enrolment R2, courses R3).
- Search is a case-insensitive substring match for Latin and Cyrillic text, with ё and е equal and the LIKE wildcards literal.
- Teachers are ordered by name and then `id` (the same name order the student list uses); students and courses keep their order, and all three get an `id` tie-breaker.
- The admin teachers page and the Courses page load every page (size 100) and look the same as before; a body that is not a page shows the load-error state. Proven by Vitest, no new scenarios (decision 6; web-admin-teachers R1, web-content-structure R1 only get the added AND of R1-S8).

## Capabilities

### New Capabilities

- `list-paging` R1 (the shared contract: `page`, `size`, `q`, `{items, total}`, validation, matching, stable order, scoping).

### Modified Capabilities

- `accounts` R12 (teacher list: shape, search, order).
- `courses` R3 (course list: shape, search, paging).
- `student-enrolment` R2 (student list: shape, search, paging; the admin's per-teacher list stays unpaged).
- `web-admin-teachers` R1 (loads every page, load-error on a non-page; proven by Vitest, no new scenarios; one added AND on R1-S8).
- `web-content-structure` R1 (the same for the Courses page; no new scenarios).

`api-errors` needs no delta: R1-S9 already pins `REQUIRED`, `INVALID_TYPE` and `TOO_LONG` for query parameters, and a range violation uses the existing `INVALID_FORMAT` mapping (list-paging R1-S4).

## Impact

Backend: `AdminController`, `TeacherStudentController`, `CourseController`, their services, `TeacherStudentRepository`, `CourseRepository`, `UserRepository` or a new JdbcClient teacher query, a paged-result record and a LIKE-escape helper in `common`; existing backend tests that read these lists move to `{items, total}`. Frontend: `api/adminTeachers.ts`, `api/courses.ts`, and the unit and e2e stubs of these lists. No migration, dependency, API path, i18n key or design token change. `FRONTEND_CAPABILITIES` already lists `web-admin-teachers` and `web-content-structure`. Closes #204.

## Out of scope

- The search field and the pager of the admin teachers page (#319); a search or pager UI on the Courses page.
- A frontend consumer of the students list.
- PostgreSQL extensions (`pg_trgm`, `unaccent`), a new index, NFC normalisation, accent folding.
- Paging `GET /api/admin/teachers/{id}/students` (D11).
