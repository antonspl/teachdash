# Courses page: list, create, rename

## Clarifications

Unattended run: the engineer delegated every question below to the main agent, which decided each with the option easiest to undo, after a researcher gave the options. Each decision says why and how to undo it. Source: `.agents/reports/ui-courses/clarify.md`.

### Engineer's decisions (issue #115 and its comment)

- E1. The course form offers only the languages that `GET /api/languages` lists with `content` true.
- E2. The API code `UNSUPPORTED_COURSE_LANGUAGE` is shown on the language field.
- E3. The builder follows the design code on phones too; the teacher gets a Courses item in the rail and in the phone tab bar.
- E4. Strings are in `en` and `ru`, in a neutral tone.

### Decisions delegated to the main agent (unattended run)

Each is "decided by the main agent on the engineer's delegation (unattended run)".

1. D1 Navigation. For the teacher, "Courses" (icon `book`, key `rail.courses`, «Курсы») replaces the cabinet item in the rail and the phone tab bar. Reason: the design code says the Courses item replaces that item, and the issue asks for it. Undo: restore the cabinet item.
2. D2 Route. The course list is the content of `/teacher`; no new path. Reason: no redirects, least spec churn; #116 adds `/teacher/courses/:id`. Undo: move the list to a sub-route.
3. D3 Create. A dialog opened by the header primary "Add course" (Title, Course language, optional Target language; Cancel and "Create course"). Reason: one page or dialog flow, as the issue says. Undo: UI only.
4. D4 Rename. A dialog opened by a per-row "Rename" action (pencil icon and word, accessible name "Rename: {title}"). Reason: admin row actions are icon plus word; inline edit and menus add new editing modes. Undo: UI only.
5. D5 List. The shared data table with a new preset (Title, Language, actions); the title is plain text, no link. Reason: no course page exists yet; #116 adds the link. Undo: UI only.
6. D6 Empty state. A text that points to the header primary, as on the admin page, with no second button. Reason: one primary per view. Undo: UI only.
7. D7 Feedback. A success status above the table; a created course (the 201 response) is inserted at the top, a rename updates the row in place; focus returns to the opener. Reason: list order is newest first and rename does not reorder (courses R3-S2). Undo: UI only.
8. D8 Errors. `TITLE_TAKEN` and title codes under Title; `REQUIRED` and `UNSUPPORTED_COURSE_LANGUAGE` under the language select they name; `COURSE_LIMIT_REACHED` as a dialog banner with no client count check; a language list failure through the existing retry. No client-side validation rules, only backend codes. Reason: one validation rule per field, owned by the backend. Undo: add client rules later.
9. D9 Hint. "You cannot change the language of a course later." under the language select through a new `hint` prop on `Select`; no language preselected. Reason: the choice is permanent (constitution section 9). Undo: remove the hint.
10. D10 No course count beside the page title. Reason: at most 20 rows. Undo: add it.
11. D11 Languages. Two selects: a required "Course language" (`instructionLanguage`) and an optional "Target language" (`targetLanguage`, default "None"), both offering only `content` true languages. Reason: a course's languages never change, so a course created without a target could never get one; the courses spec and the product brief allow a target. Undo: remove the optional select (UI only). Alternative: one select only.
12. D12 Limit message. No number in "You have reached the course limit.". Reason: no copy coupled to the backend constant. Undo: copy edit.
13. D13 `cabinet.teacher`. Remove the key from both bundles if unused after the change. Reason: parity and copy checks cover unused keys. Undo: restore the key.
14. D14 Spec deltas. New capability `web-content-structure` R1-R4; MODIFY web-client R15, R17 and R36 and web-auth R3. Reason: these name the teacher cabinet title or item, or list the forms with field errors. Undo: revert the deltas with the code.

## Research

- **researcher-1 (contract and code).** The backend is complete: `GET/POST /api/teacher/courses` (newest first, no paging, at most 20 courses) and `GET/PATCH /api/teacher/courses/{id}`. A course is `{id, title, instructionLanguage, targetLanguage|null, createdAt, updatedAt}`. Title: trimmed, 1-200, unique per teacher ignoring case. Field codes: title `REQUIRED`, `TOO_LONG`, `INVALID_FORMAT`; instructionLanguage `REQUIRED`, `INVALID_FORMAT`, `UNSUPPORTED_COURSE_LANGUAGE`; targetLanguage `INVALID_FORMAT`, `UNSUPPORTED_COURSE_LANGUAGE`. 409 `TITLE_TAKEN` has `errors`; 409 `COURSE_LIMIT_REACHED` has none. Frontend: no courses code; `listLanguages` drops `content`; the rail has one role link and the teacher's is the empty cabinet; `useFieldErrors` and `errors.*` lack the course codes.
- **frontend-researcher-1 (screens and design).** Mirror the admin teachers page (header, data table, dialogs); no new component or token beyond a `hint` prop on `Select` and a data table preset; visual plan, copy table, shot list and live-check items are in `design.md`.

## Why

Issue #115 gives the teacher a page to see, create and rename their courses. The backend (#105 and the courses API) is done; the teacher's only page is empty.

## What Changes

- The teacher's `/teacher` shows the Courses page: a list with an empty state, a create dialog and a rename dialog.
- The rail and the phone tab bar show "Courses" for the teacher in place of "Teacher cabinet".
- The course form offers only content languages; backend field errors show under their fields.
- New strings in `en` and `ru`.

## Capabilities

### New Capabilities

- `web-content-structure` R1-R4: the course list, create, rename, and the Russian, phone and keyboard behaviour of the page.

### Modified Capabilities

- `web-client` R15 (Russian page titles and the Courses page in the Russian check), R17 (the course forms join the list of forms with field errors), R36 (the teacher's rail and tab bar item is "Courses").
- `web-auth` R3 (the teacher cabinet shows the Courses page, no longer empty).

## Impact

Frontend only: the Courses page, the courses API client, a content-language call in the languages client, a `hint` prop on `Select`, a data table preset, rail mapping, `useFieldErrors`, i18n bundles and tests, and `FRONTEND_CAPABILITIES` in `scripts/check-scenario-coverage.sh`. No backend, API, migration or dependency change. R38 and R39 of `web-client` describe the admin table's shape (primary and two secondary columns); the new preset is an additional shape and does not change them.

## Out of scope

- The course page with its lessons and the lesson tree (#116, #117), and the link from a course title.
- Deleting a course, changing a course's languages, paging and sorting.
- The student and admin navigation, and the backend.
