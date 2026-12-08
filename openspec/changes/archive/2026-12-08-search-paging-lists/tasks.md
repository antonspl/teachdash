# Tasks

## 1. Failing tests

Backend tests, one per scenario, in JUnit 5, Testcontainers and RestAssured, `@DisplayName("[<scenario ID>] ...")`, with `// given`, `// when`, `// then`. Create data directly (repositories, fixed ids), not through the endpoints under test. Red rules of constitution section 2 apply: each test fails at its THEN step because the list is still a bare array.

- [x] 1.1 `list-paging/R1-S1` to `R1-S13` in a new `ListPagingTest` (`com.teachdash.common` or a `list-paging` package): S1-S3, S5-S12 on the admin teacher list; S4 and S5 on all three endpoints; S13 on students and courses. S12 inserts teachers with fixed ids in the stated order.
- [x] 1.2 `accounts/R12-S4` and `R12-S5` in `TeacherManagementTest` (or a new class); move `R12-S1` to `R12-S3` and every other backend test that reads `GET /api/admin/teachers` as a list to `items`/`total` (design.md, "Existing scenarios and tests").
- [x] 1.2a Keep `accounts/R4-S11` (`SessionFailureTest`) meaningful: request `size=100` with the 150 teachers and spy the new paged teacher query method instead of `findByRoleOrderByName` (design.md, "Existing scenarios and tests").
- [x] 1.3 `courses/R3-S9` to `R3-S11` in `ListCoursesTest`; move `R3-S1` to `R3-S8` to `items`/`total` (R3-S5 reads the default page of 20 courses), and the other backend tests that read `GET /api/teacher/courses` as a list.
- [x] 1.4 `student-enrolment/R2-S10` to `R2-S13` in `StudentListTest`; move `R2-S1` and `R2-S9` and every other backend test that reads `GET /api/teacher/students` as a list; R2-S13 passes already on current main and must stay green (it pins D11).
- [x] 1.5 Run the backend tests and `scripts/check-scenario-coverage.sh`; confirm each new or changed test fails at its THEN step, not in setup; list in the PR description any stub or migration (none expected). Push and stop for test review.

## 2. Engineer approves tests in the PR

- [x] 2.1 Engineer approves tests in the PR (hard stop). Approved tests must not be changed.

## 3. Backend implementation

- [x] 3.1 Add `PagedResponse<T>(items, total)` and the LIKE-escape helper (design 3) in `common`, with a unit test for the helper (`\`, `%`, `_`, their order, a term with none).
- [x] 3.2 Students: add `findStudentsPage` and `countStudents` to `TeacherStudentRepository` (name or email predicate, `teacher_id` scope, `name collate "und-x-icu", id`, `limit`/`offset`), a service method and the paged `GET /api/teacher/students` with `page`, `size`, `q` (design 4); the admin's per-teacher endpoint keeps `findStudents`.
- [x] 3.3 Courses: the same for `CourseRepository` (title predicate, `created_at desc, id`) and `GET /api/teacher/courses`.
- [x] 3.4 Teachers: a JdbcClient paged and counted query for `role = 'TEACHER'` (name or email predicate, `name collate "und-x-icu", id`), the `hasPassword` and other item fields as today, and `GET /api/admin/teachers` returning `PagedResponse`; `accounts/R4-S11` spies this method (task 1.2a).
- [x] 3.5 Run the full backend test suite and `scripts/check-scenario-coverage.sh`; confirm the search text is not logged (constitution section 5).

## 4. Frontend slice (frontend-implementer)

This slice touches only `frontend/`. Tests carry "[<scenario ID>]" at the start of their titles. Targeted Playwright runs use `--project=desktop-chromium --grep-invert zshots`; the test-runner role runs the full suite on all 3 projects after this slice.

- [x] 4.1 `api/adminTeachers.ts` `listTeachers` and `api/courses.ts` `listCourses`: fetch every page with `?page=&size=100` until the loaded count reaches `total` (or a page is empty), return the concatenated items, throw on a body that is not `{items: [], total: number}` and on any failed request (design 10). Vitest for the loop (two pages, a bare array, an object without `items`, a failing second page, a later page that repeats an id already loaded: the id is kept once). These are Vitest tests without scenario IDs (decision 6), covering the dropped fetch-all, non-page and failed-later-page behaviour. Also one page-level Vitest per page (`AdminTeachersPage.test.tsx`, `CoursesPage.test.tsx`), without a scenario ID: a two-page load shows every row with the count equal to the rows, and a bare-array body shows the load-error state, never the empty state.
- [x] 4.2 Unit tests: the added AND of `web-admin-teachers/R1-S8` (a refresh whose later page fails keeps the previous list and count); move the existing `R1-S2`, `R1-S6` stubs and every other bare-array stub of these two routes in the Vitest files listed in design.md to `{items, total}`; keep every existing scenario test green.
- [x] 4.3 Playwright: move the e2e route stubs listed in design.md to `{items, total}` and add a query wildcard (`?*`) to each `admin/teachers` and `teacher/courses` GET list route glob only (including the GET hold `holdRefresh` at `adminDialogs.spec.ts:204`); the POST holds on the same paths (`adminDialogs.spec.ts:148,225`, `busyButton.spec.ts:273`, `courses.spec.ts:292`) keep their exact globs, so use separate constants or a pathname matcher; run `courses`, `adminDialogs`, `rail`, `russianFit`, `publicFrame`, `busyButton`, `passwordToggle` and `lessons` specs targeted on `desktop-chromium`.
- [x] 4.4 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict`.

## 5. Verification and evidence

- [x] 5.1 No screenshots: nothing visible changes (design.md "Shot list"); if the engineer asks, one 1280x800 `/admin` shot (ADMIN, en).
- [x] 5.2 Carry out the live-check items of design.md (`/admin` en, `/admin` ru 360 px, `/teacher` en, and `/admin` with more than 100 teachers if the data allows) and record each state exercised and each not exercised, with the reason.

## Workflow follow-up

- Run the code review gate.
- Archive the change in the same PR after code approval; sync the deltas (list-paging R1, accounts R12, courses R3, student-enrolment R2, web-admin-teachers R1, web-content-structure R1) and verify scenario coverage. The PR closes #204.
- Mark the PR ready for the final code owner review.
