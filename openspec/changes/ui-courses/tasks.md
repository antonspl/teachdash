# Tasks

This is a frontend-only change. Each group lands its own Vitest or Playwright tests, one per scenario, with "[<scenario ID>]" at the start of the test title; tests and code are reviewed together at the code gate. Scenario IDs refer to the delta unless a regression is named explicitly. Targeted Playwright runs use `--project=desktop-chromium --grep-invert zshots`; the test-runner role runs the full suite on all 3 projects after the last slice.

## 1. Shared parts and data access

- [x] 1.1 Add a call to the languages client that returns the codes with `content` true (keep `listLanguages` and its callers unchanged) and a `contentOnly` option on `LanguageSelect` or the hook. Add a `hint` prop to `Select` and `LanguageSelect` (`--text-small`, muted, `aria-describedby`, `--space-adjacent` below the control). Add the `courses` API client (list, create, rename) next to `api/adminTeachers.ts`. Both selects share one language load (one request, one error, one retry); the Add teacher and Profile callers keep their single select. Cover web-content-structure/R2-S1 and R2-S10 at the unit level.
- [x] 1.2 Add a data table preset for Title, Language and actions (one `presets` entry and its grid template from existing tokens; no new token). The Courses table follows R38-R40 (2 : 1 spare width, block rows below 64rem, Russian actions under the title at a container of 72rem or less); cover web-client/R38-S4, R39-S4 and R40-S3 in the browser fixture and keep R37-R41 green. Add `TITLE_TAKEN` and `UNSUPPORTED_COURSE_LANGUAGE` field messages to `useFieldErrors` and `errors.COURSE_LIMIT_REACHED`; add every `courses.*` key from design.md in `en` and `ru`. Keep web-client/R15-S1, R15-S2 and R15-S5 green.

## 2. Navigation

- [x] 2.1 Make "Courses" (`book` icon, `rail.courses`) the teacher's role item in the rail and the phone tab bar; the Profile Back label for the teacher uses it. Remove `cabinet.teacher` from both bundles if nothing uses it. Admin and student items stay. Update `.agents/design/design-code.md`: the "Rail and phone tab bar" passage (the teacher's item is Courses, `cabinet.teacher` is no longer the teacher page's h1, the "added by #115" wording) and the "Data table" columns line (a second shape: Title, Language, actions); descriptive text only, no token, radius or shadow change. Update the tests and e2e specs that name "Teacher cabinet" or «Кабинет учителя» (frame, App, ruPages, rail, auth, profile, uiLanguage). Cover web-client/R36-S1, R36-S3 and R36-S12, web-content-structure/R1-S2 and web-auth/R3-S1.

## 3. Courses page

- [x] 3.1 Replace the empty cabinet for the teacher with the Courses page at `/teacher`: header with the h1 and "Add course", loading text, empty text, `ErrorWithRetry`, the table with the title as plain text, language names and the target line, and the "Rename" row action. Handle 401 through the session-ended flow. Cover web-content-structure/R1-S1 and R1-S3 to R1-S7 and web-client/R15-S3 (page title «Курсы» and the Russian check of the Courses page).
- [x] 3.2 Create dialog: Title, Language of instruction, Target language with the hint, two content-language selects, backend field errors through `useFieldErrors`, the limit banner, the generic banner, busy and locked states, success status, insert at the top, focus return. Cover web-content-structure/R2-S1 to R2-S11 and R2-S13 and web-client/R17-S1 to R17-S4 regressions for the existing forms. Add the real-backend scenario R2-S12 as a Playwright spec.
- [x] 3.3 Rename dialog: prefilled Title, no language field, PATCH with the title only, in-place update, status replacement, errors as in 3.2, busy state and focus return to the row's "Rename" button. Cover web-content-structure/R3-S1 to R3-S6, with R3-S4 as a Playwright spec against the real backend.

## 4. Russian, phone and keyboard

- [x] 4.1 Check the Russian copy and 360 px layout of the page and both dialogs, keyboard order, Escape and focus return. Cover web-content-structure/R4-S1 to R4-S3 (Vitest for strings, Playwright for widths and focus, on the phone projects too) and add the Courses page and both dialogs to the Russian fit spec (web-client/R15-S6, the same clause as in its delta text).
- [x] 4.2 Add `web-content-structure` to `FRONTEND_CAPABILITIES` in `scripts/check-scenario-coverage.sh`.

## 5. Verification and evidence

- [x] 5.1 Run lint, format check, unit tests, build and `scripts/check-scenario-coverage.sh --strict`; run the targeted Playwright specs (`rail`, `auth`, `profile`, `adminTeachers`, `fieldErrors`, `dataTable`, `russianFit`, the new courses specs). Have the test-runner role run the full Playwright suite on `desktop-chromium`, `phone-chrome` and `phone-safari` after the last slice and record the result. Result at 24fa7dfc: 459 tests, 371 passed, 87 skipped, 1 failed (phone-safari web-auth/R5-S1 re-login URL timeout; passed 5 of 5 when rerun alone, flaky under load).
- [ ] 5.2 Capture the shot list of design.md (four full screens and four crops, including the 360 list with the tab bar) in `frontend/screenshots/ui-courses/` and carry out the live-check items; record each state exercised, each not exercised and why.

## Workflow follow-up

- Run the code review gate with the review range, the screenshot folder and the live-check plan.
- Archive the change in the same PR after code approval; sync the deltas (the new capability and the modified web-client and web-auth requirements) and verify scenario coverage.
- Mark the PR ready for the final code owner review.
