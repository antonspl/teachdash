# Design: student's teachers page and the admin's teacher page

## Context

The backend serves both views already (student-enrolment R3, R5). The change is frontend only: two pages, two API functions, two routes, one rail item, one DataTable shape. Flyway migrations: none. New dependencies: none.

## Decisions

- Routes `/student/teachers` (`RequireRole` STUDENT) and `/admin/teachers/:teacherId` (`RequireRole` ADMIN), both inside `AppFrame` as their neighbours. The frontend only hides UI; the backend 403 stays the guard (constitution §3, §8).
- `api/studentTeachers.ts`: `listMyTeachers()` for `GET /api/student/teachers`, `api/adminTeachers.ts`: `listTeacherStudents(id)` for `GET /api/admin/teachers/{id}/students` with `encodeURIComponent(id)`. Both use `apiRequest` (CSRF, 401 flow) and check `Array.isArray`; a non-array response is a load error. `fetchAllPages` is not used (the admin students list is not paged). The response type of the students in `api/adminTeachers.ts` lists `active` as a contract field the page does not use (decision 21).
- Title and state of the teacher page: the row's link carries `{title, from}` in router state, never the active flag (decision 24). `listTeachers()` runs in parallel with the students request when there is no state (for the title) or when the students list is empty (for the active flag); with state and a non-empty list no lookup request goes out. The students 404 is the only not-found signal (decisions 7, 11). A lookup failure leaves the title "Teacher" and an unknown flag, and shows no error. While the list is empty and the lookup is pending the page shows the loading text and announces nothing; when it settles the sentence is shown and announced once (unknown flag: "no students yet").
- The teacher's name on `/admin` becomes a `TextLink` with state, as the Courses title does; the "Just added" badge, status badge, time zone and actions are unchanged.
- Back below 64rem: `PageHeader`/`TitleBar` back button to `/admin${from}` when `from` starts with `?`, else `/admin` (push, as `CoursePage`), `avoidBelow` the content; none at 64rem and wider.
- Rail: the student's items are the cabinet (`home`, match `/student` with `end: true`), Teachers (`people`, `rail.teachers`, `/student/teachers`), then Profile. `data-columns` follows the item count, so it is 3 and `.tabBar[data-columns='3']` already exists.
- DataTable gets the shape `primary-secondary-secondary` (name 2 : language 1 : time zone 1, no fit track; the narrow areas `primary`, `end-top`, `end-bottom` already exist). The Russian `@container main (max-width: 72rem)` rule assumes a last actions column and must not touch this shape (web-client R38-S6).
- The count phrase is `adminTeacher.count` with plural suffixes (`_one`, `_other` in en; `_one`, `_few`, `_many`, `_other` in ru), the number through `Intl.NumberFormat` (`{{count, number}}`), joined to the word by U+00A0 in both languages (decision 25).
- Focus: the h1 takes focus on arrival (the frame, existing) and after a successful retry or a retry that answers 404; while a retry is pending and after a failed retry the error and "Try again" stay, the button keeps its label and is `aria-disabled="true"` (not natively disabled, presses ignored), and focus stays on that button (decisions 23, 27). A `LiveStatus` is always rendered and announces the result once per load or retry.
- Both pages render `<FrameBanner />` under the h1, as the other framed pages do (web-client R36-S11).
- Student page body: the teacher's name as a plain `Text` line (weight 600) on the page background, no `List` or `ListItem` card (decision 22).

## UI design

### Screens touched

- New: `/student/teachers` (the student's Teachers page) and `/admin/teachers/<id>` (the admin's teacher page).
- Changed: the student's rail and phone tab bar (a second item, three columns, the cabinet item current on `/student` only); the teacher's name on `/admin` (a link); `DataTable` (one new shape).
- Docs: `.agents/design/design-code.md` (decision 19, task 4.1).

### Layout

Desktop (1280), student:

```
+----------+----------------------------------------+
| rail     | Teachers                               |
| Cabinet  |                                        |
|[Teachers]| Anna Smith                             |
| Profile  |                                        |
|          |                                        |
+----------+----------------------------------------+
```

Desktop (1280), admin teacher page:

```
+----------+-----------------------------------------------------+
| rail     | Anna Smith  3 students                              |
|[Teachers]|-----------------------------------------------------|
| Profile  | Name / email           | Native language | Time zone |
|          | Boris Ivanov           | Russian         | Europe/Moscow |
|          | b@example.com                                        |
|          | Carl Zimmer            | English         | Europe/Berlin |
+----------+-----------------------------------------------------+
```

Phone (360), admin teacher page:

```
+---------------------------------------+
| < Back   Teachers (muted)             |
| Anna Smith                            |
| 3 students                            |
|---------------------------------------|
| Boris Ivanov            Russian       |
| b@example.com     Europe/Moscow       |
|---------------------------------------|
| Carl Zimmer             English       |
| c@example.com     Europe/Berlin       |
+---------------------------------------+
| Cabinet  | Teachers (current) | Profile |
+---------------------------------------+
```

- Student page: `Page` reading width, `TitleBar reading` (h1 "Teachers", no count, no back button: it is a tab), one `Text` line with the name (weight 600, wraps with `overflow-wrap: anywhere`).
- Admin page: `Page layout="full"`, `PageHeader` with `phoneTitleBar` and the count, no action; `DataTable` shape `primary-secondary-secondary` capped at `--list-width`, rows reaching the main edge. Below 64rem rows are blocks (name and language on line 1, email and time zone on line 2) and the title bar shows the parent line "Teachers" with a back button.

### States per screen

- Student: loading text "Loading…" in the page body; empty one `Text` (no box, no action); error `ErrorWithRetry` (danger banner plus secondary "Try again", which stays while a retry is pending, keeps its label, is `aria-disabled="true"` (no `aria-busy`, decision 29) and ignores presses; decision 27; look per decision 30: label and edge dimmed with `--opacity-disabled`, focus ring at full contrast, cursor `not-allowed`, no hover or press fill, still takes pointer events so a second click keeps focus); success the name line. After a successful retry the h1 has focus; after a failed one the button.
- Admin teacher page: loading "Loading…", no count (also while the list is empty and the lookup is pending); empty `Text` under the header with the count "0 students"; deactivated teacher the same place with its own sentence; load error `ErrorWithRetry` with `students.loadFailed` and no count; not found a danger `StatusMessage` (`role="alert"`), a link "Back to Teachers" and the title "Teacher"; success the table with the count.
- No disabled states and no form or row action; the only pending state is the pressed "Try again": `aria-disabled="true"`, not a web-client R29 busy button (decision 27).

### Copy (i18n keys and text; the engineer's delegation decided the wording, decisions 13-16)

| Key | en | ru |
|---|---|---|
| `rail.teachers` (existing) | Teachers | Учителя |
| `studentTeachers.empty` | You do not have a teacher. To join one, open the link the teacher gave you. | У вас нет учителя. Чтобы присоединиться, откройте ссылку, которую вам дал учитель. |
| `studentTeachers.loadFailed` | Your teacher could not be loaded. | Не удалось загрузить учителя. |
| `studentTeachers.announce` | Teacher: {{name}} | Учитель: {{name}} |
| `adminTeacher.titleFallback` | Teacher | Учитель |
| `adminTeacher.count_one` / `_other` | {{count, number}}&nbsp;student / {{count, number}}&nbsp;students (U+00A0 between number and word) | (ru below) |
| `adminTeacher.count` (ru) | | `_one` {{count, number}}&nbsp;ученик; `_few` {{count, number}}&nbsp;ученика; `_many` {{count, number}}&nbsp;учеников; `_other` {{count, number}}&nbsp;ученика (U+00A0) |
| `adminTeacher.empty` | This teacher has no students yet. | У учителя пока нет учеников. |
| `adminTeacher.emptyDeactivated` | This teacher is deactivated and has no students. | Учитель деактивирован, учеников у него нет. |
| `adminTeacher.notFound` | This teacher could not be found. | Учитель не найден. |
| `adminTeacher.toTeachers` | Back to Teachers | К списку учителей |

Existing keys reused: `students.table`, `students.columns.name`, `.nativeLanguage`, `.timeZone`, `students.loadFailed`, `ui.loading`, `ui.tryAgain`, `languages.*`, the title bar back label (`titleBar.back`) with "Teachers" as context, `rail.teachers`.

### A11y

- Rail: one `aria-current="page"` among the role items and Profile; on `/student/teachers` only Teachers, on `/student` only the cabinet (`end: true`). Tab order: page controls, cabinet, Teachers, Profile.
- `/admin` row: Tab order name link, then the row's actions; the link's accessible name is the visible name (WCAG 2.5.3); Cmd/Ctrl-click opens a new tab, which has no state and takes the lookup path.
- Both pages: arrival from a link or the rail focuses the h1 (frame, `tabindex="-1"`); after a successful "Try again" or a retry that answers 404 the h1 takes focus (the pressed button is gone, never `<body>`); while a retry is pending (the button keeps its label, `aria-disabled="true"`, focusable, presses ignored; decision 27) and after a failed one the error and the button stay and focus is on "Try again". A `LiveStatus` (`aria-live="polite"`) is rendered from the first render and announces the count text or the empty text once per load or retry, nothing while loading (a pending lookup with an empty list included) or on error. Errors are `role="alert"`.
- The table has explicit ARIA roles (web-client R37); a 401 goes through the existing session-ended flow.

### Components and tokens

Reused as is: `Page`, `TitleBar`, `PageHeader`, `DataTable`, `StatusMessage`, `TextLink`, `LiveStatus`, icons `people`, `home`, `chevLeft`. Adapted: `Button` (new optional `ariaDisabled` prop and the pending-state CSS of decision 30); `Text` (new optional `strong` prop); `ErrorWithRetry` (new optional `busy` and `retryRef` props; `busy` is the `aria-disabled` pending state of decision 27); `Rail.tsx` (student items, `end: true` on the cabinet match); `DataTable` (one preset `primary-secondary-secondary` in `presets` and CSS, no Russian actions re-placing). New components: none. New tokens: none (no colour, radius, shadow, size or dependency).

### Visual plan

Student `/student/teachers`, populated (wide and phone)
- Hierarchy: h1 "Teachers" (`--text-title` 600; phone `--text-large` in the title bar) primary; the teacher's name line secondary (600, `--text-base`); nothing tertiary.
- Layout: reading column (`--content-width`), `TitleBar reading`, the name as one `Text` line on the page background, no surface, edge or radius (design-code "Short link list": short lists are rows on the page background; one entry gets no box). At 360 the same, with `--space-group` gutters, title bar plus a three-column tab bar with the Teachers marker on its top edge.
- Tokens: existing only. New: none. Density: one line, calm; no count, no card.

Student empty / error / loading
- Empty: one `Text` (`--text-base`, the muted `Text` default as the neighbouring pages' empty and loading texts) under the title, no box, no action. Error: `ErrorWithRetry` (danger banner, secondary "Try again", gap `--space-block`, as the shared `ErrorWithRetry` has everywhere). Pending "Try again" (decision 30): label and edge dimmed with `--opacity-disabled`, focus ring at full contrast (WCAG 1.4.11, 3:1), cursor `not-allowed`, no hover or press fill, pointer events kept so a second click keeps focus on it; `aria-disabled="true"` only, no `aria-busy` (decision 29). Loading: `Text` "Loading…", same height class as the name line to avoid a jump. After retry: focus on the h1.

Rail and tab bar (student)
- Items: cabinet (`home`), Teachers (`people`), Profile; wide items `--rail-item-height`; current = white tab plus 3px accent bar, `aria-current="page"`; phone `data-columns="3"`, labels wrap («Кабинет ученика»). No new token.

Admin `/admin` rows
- The name becomes an accent link (`TextLink`, weight 600 kept), email muted under it; badge, status, time zone and actions unchanged. The link is the only new accent on the page besides "Add teacher".

Admin teacher page, populated (wide)
- Header: h1 = the name (`--text-title`) with the count phrase muted (`--text-base`) beside it, no action; header and table share the left edge, capped at `--list-width`.
- Table: preset name 2 : language 1 : time zone 1; header row muted `--text-small` 600; rows surface with dividers to the main edge, sunken hover where hover exists; name 600, email muted under it. No badge or status column, and no actions column.

Admin teacher page, phone (360)
- Title bar (`--color-rail`): back chevron, muted parent "Teachers", the title wraps without ellipsis; count under it; rows are blocks (name and language on line 1, email and time zone on line 2); no horizontal scroll; the tab bar shows Teachers current.

Admin teacher page, empty / deactivated teacher / error / loading / not found
- Empty: `Text` under the header (no table, no pager), count "0 students". Deactivated teacher: same place, its own sentence; with an empty list and a pending lookup the loading text is shown first. Error: `ErrorWithRetry`, no count. Loading: "Loading…", no count. Not found: title "Teacher", danger `StatusMessage`, "Back to Teachers" link (accent). All in `PageContent`, `--space-block` rhythm as the neighbouring pages.

Left out by name: none.

### Live-check items

Owner (decision 26): these go to the PR "Live check" block, which the orchestrator writes after the final shot set; a person does them before or at the final review, and the visual-reviewer covers the shots.

1. `/student/teachers`, student, en and ru, 360 and 320 px: the three tab-bar items on one row, «Кабинет ученика» wrapped but complete, the Teachers marker (R36-S2).
2. `/student/teachers`, student with a 200-character teacher name, 360 px, en and ru: wraps, no horizontal scroll.
3. `/student` and `/student/teachers`, student, ru, 1024 px: the rail's three items, one `aria-current` at a time, labels not clipped (R36-S29).
4. `/admin/teachers/<id>` from the row, admin, 360 px, en and ru: the title bar with back and parent "Teachers", count under the title, rows as blocks, a long email and `America/Argentina/ComodRivadavia`.
5. `/admin/teachers/<id>`, admin, ru, 1024 and 1232 px: the table grid of the new shape has no overflow (the Russian 72rem rule; R38-S6).
6. Back from the teacher page at 360 with `/admin?q=an&page=2`: the list returns with q and page, focus on the h1; a reload of the teacher page: the title from the lookup, then the table; a direct open of a malformed id and of a student's id: the not-found state with a working link.
7. A deactivated teacher (admin, en and ru, wide and 360): the loading text, then the deactivated sentence (never "no students yet" first) after a reload; the row's link still works.
8. Keyboard: Tab order on the `/admin` row (name link, then actions), Enter on the link, focus on the h1 after arrival and after Try again; a screen reader announces the count or the empty text once.
9. A student whose teacher removed them or was deactivated: the empty text on `/student/teachers` after a reload.
10. A session ended (401) on both pages: the login page with the session message (needs a real session).

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.

- `design-code.md#Direction`: one accent (petrol), for actions and place only; current place in the rail = white tab plus 3px accent bar; status never colour alone (icon plus word).
- `design-code.md#Components/Rail and phone tab bar`: "A role's item is current on its own routes only, each item with its own match, so at most one role item is current." "Narrow: ... bottom tab bar whose columns follow the item count (a `data-columns` count set by `Rail.tsx`...)." "A title bar (...) shows the page title (`--text-large` 600, wrapping ... never an ellipsis), a small muted parent line above it when there is one, and a back icon button when the page has a parent." Russian rail labels: Курсы, Ученики, Главная, Учителя, Профиль.
- `design-code.md#Components/Page header`: "title and the count (muted) on the left, the page action on the right ... Below `64rem` the action sits under the title bar next to the count."
- `design-code.md#Components/Data table`: explicit ARIA roles; "Wide: one grid whose first and last tracks are the gutters ... Spare width is shared name 2 : status 1 : time zone 1"; "Narrow: the header row is visually hidden ... never `display: none`; each row is a block with the name ... the email and the time zone on the second"; the Courses title is a link in accent text with `--underline-offset`.
- `design-code.md#States`: "Loading: ... Page loading is the text 'Loading…' in the page body, with the layout space kept: no spinner or skeleton." "Empty: text that says what is missing and, where there is one, a `src/ui/` action; no image assets." "Error: ... A form-level error is a banner."
- `design-code.md#Accessibility`: "a view change focuses the new view's heading unless a rule names another target"; "When the pressed control disappears, focus moves to a named target, never to `<body>`"; `aria-current="page"` on the current rail item; error banners `role="alert"`.
- `design-code.md#Copy and languages`: ru formal «вы», neutral, sentence case, `…`, no «пожалуйста»; "Учителя" everywhere; a name stays in the base case through a colon form («Учитель: {{name}}»); a number and its unit are joined by U+00A0; always ё; no label is truncated.
- `design-code.md#Layout and screens`: "At 360 every page fits without horizontal scroll"; Russian runs 20-40 percent longer, absorbed by wrapping; "No dead space": tables reach the main edge, content capped at `--list-width`.
- `design-code.md#Tokens/Layout`: wide is `@media (min-width: 64rem)`, narrow below; containers `main`; the Russian actions rule at `@container main (max-width: 72rem)`.
- `project-rules.md`: C3 tokens only (reuse first); C10 neutral second person, say what happened and how to fix it; C14 empty states are text plus a `src/ui/` action, no images; C16 no icon set, inline SVG only; C1/C2 sentence case, no all-caps; base rules: pages import no CSS and set no `className`.
- `checklist.md#Accessibility`/`#Navigation & State`: `<a>`/`<Link>` for navigation, `aria-live="polite"` for async updates, Cmd/Ctrl-click works on links; `#Locale & i18n`: numbers through `Intl.NumberFormat`.
- `accessibility-wcag22.md`: 2.4.4 link purpose, 2.5.3 label in name, 2.5.8 target 24 px, 4.1.3 status messages, 1.4.10 reflow at 320.
- `refactoring-ui.md#7`/`#1`: pages compose `src/ui` components; one clearly primary element per screen; tables de-emphasise headers.
- `visual-passes.md#Distill`: remove what does not earn its place (no status column, no badge no backend state can produce, no box or count on a one-entry list).
- `critique-rubric.md`: walk Sam (keyboard, screen reader) and Riley (empty, long strings, reload mid-flow) on both pages.

### Shot list

Desktop 1280x800, en; phone width and Russian are not shot (live-check items 1-5). Loading states are plain "Loading…" text, covered by tests.
Full screens (4):
1. `/student/teachers`, student, populated: the new page and the three-item rail.
2. `/admin`, rows with the name link (plus a "before" crop of the same rows from `main`: the look of the name changes).
3. `/admin/teachers/<id>`, populated.
4. `/admin/teachers/<id>`, deactivated teacher empty state (title bar, count "0 students", the sentence).
Crops (each proves one state of a changed component):
5. Student empty state (main area).
6. Student load error with "Try again".
7. Admin teacher page load error.
8. Admin teacher page not found.
9. Admin teacher page empty for an active teacher (the other sentence).
10. The rail with Teachers current (rail crop).
11. `ErrorWithRetry` with the retry request held: "Try again" pending (admin teacher page load error).

## Risks

- The cabinet item without `end: true` is current on both student routes: web-client R36-S29.
- The Russian DataTable rule at main width 64-72rem on the new shape: web-client R38-S6, fixtures at 64rem, 72rem and just above.
- A deactivated teacher returns 200 `[]`, so "no students yet" would misstate it: the separate sentence (R7-S7), shown only after the lookup settles so a reload never shows the wrong one first (R7-S10). A student whose teacher left gets `[]`: the text has no "yet".
- A long teacher name (200 characters) wraps in the 360 px title bar (R36-S22): live-check item 4.
- A lookup of every page of 100 teachers (`fetchAllPages` loops to `total`; about 1000 teachers is the constitution figure, not a cap) on a reload, or when the list is empty (admin, rare); a non-empty students list does not wait for it.
- No backend path deactivates an enrolled student (`TeacherAdminService.deactivateTeacher` checks the TEACHER role), so the table shows no status or badge (decision 21); the badge comes with a feature that can deactivate a student.
