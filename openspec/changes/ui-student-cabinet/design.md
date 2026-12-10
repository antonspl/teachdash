# Design: student's teachers page and the admin's teacher page

## Context

The backend serves both views already (student-enrolment R3, R5). The change is frontend only: two pages, two API functions, two routes, one rail item, one DataTable shape. Flyway migrations: none. New dependencies: none.

## Decisions

- Routes `/student/teachers` (`RequireRole` STUDENT) and `/admin/teachers/:teacherId` (`RequireRole` ADMIN), both inside `AppFrame` as their neighbours. The frontend only hides UI; the backend 403 stays the guard (constitution §3, §8).
- `api/studentTeachers.ts`: `listMyTeachers()` for `GET /api/student/teachers`, `api/adminTeachers.ts`: `listTeacherStudents(id)` for `GET /api/admin/teachers/{id}/students` with `encodeURIComponent(id)`. Both use `apiRequest` (CSRF, 401 flow) and check `Array.isArray`; a non-array response is a load error. `fetchAllPages` is not used (the admin students list is not paged). The `Student` type of `teacherStudents.ts` gets `active` (optional there, since the teacher's list does not carry it).
- Title and state of the teacher page: the row's link carries `{title, active, from}` in router state. Without state, `listTeachers()` runs in parallel with the students request and fills the title and the active flag; the students 404 is the only not-found signal (decisions 7, 11). A lookup failure leaves the title "Teacher" and shows no error.
- The teacher's name on `/admin` becomes a `TextLink` with state, as the Courses title does; the "Just added" badge, status badge, time zone and actions are unchanged.
- Back below 64rem: `PageHeader`/`TitleBar` back button to `/admin${from}` (push, as `CoursePage`), `avoidBelow` the content; none at 64rem and wider.
- Rail: the student's items are the cabinet (`home`, match `/student` with `end: true`), Teachers (`people`, `rail.teachers`, `/student/teachers`), then Profile. `data-columns` follows the item count, so it is 3 and `.tabBar[data-columns='3']` already exists.
- DataTable gets the shape `primary-secondary-secondary` (name 2 : language 1 : time zone 1, no fit track; the narrow areas `primary`, `end-top`, `end-bottom` already exist). The Russian `@container main (max-width: 72rem)` rule assumes a last actions column and must not touch this shape (web-client R38-S6).
- The count phrase is `adminTeacher.count` with plural suffixes (`_one`, `_other` in en; `_one`, `_few`, `_many`, `_other` in ru), the number through `Intl.NumberFormat` (`{{count, number}}`).
- Focus: the h1 takes focus on arrival (the frame, existing) and after a successful retry; a `LiveStatus` is always rendered and announces the result once per load or retry.
- Student page body: `List` + `ListItem` (exist in `src/ui`, no page used them yet).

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
|[Teachers]| +------------------------------------+ |
| Profile  | | Anna Smith                         | |
|          | +------------------------------------+ |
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
|          | Carl Z [Deactivated]   | English         | Europe/Berlin |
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
| Carl Z [Deactivated]    English       |
| c@example.com     Europe/Berlin       |
+---------------------------------------+
| Cabinet  | Teachers (current) | Profile |
+---------------------------------------+
```

- Student page: `Page` reading width, `TitleBar reading` (h1 "Teachers", no count, no back button: it is a tab), `List` with one `ListItem` (name, weight 600, wraps with `overflow-wrap: anywhere`).
- Admin page: `Page layout="full"`, `PageHeader` with `phoneTitleBar` and the count, no action; `DataTable` shape `primary-secondary-secondary` capped at `--list-width`, rows reaching the main edge. Below 64rem rows are blocks (name and language on line 1, email and time zone on line 2) and the title bar shows the parent line "Teachers" with a back button.

### States per screen

- Student: loading text "Loading…" in the page body; empty one `Text` (no box, no action); error `ErrorWithRetry` (danger banner plus secondary "Try again"); success the row. After a successful retry the h1 has focus.
- Admin teacher page: loading "Loading…", no count; empty `Text` under the header with the count "0 students"; deactivated teacher the same place with its own sentence; load error `ErrorWithRetry` with `students.loadFailed` and no count; not found a danger `StatusMessage` (`role="alert"`), a link "Back to Teachers" and the title "Teacher"; success the table with the count.
- No disabled or busy states: there is no form or row action.

### Copy (i18n keys and text; the engineer's delegation decided the wording, decisions 13-16)

| Key | en | ru |
|---|---|---|
| `rail.teachers` (existing) | Teachers | Учителя |
| `studentTeachers.empty` | You do not have a teacher. To join one, open the link the teacher gave you. | У вас нет учителя. Чтобы присоединиться, откройте ссылку, которую вам дал учитель. |
| `studentTeachers.loadFailed` | Your teacher could not be loaded. | Не удалось загрузить учителя. |
| `studentTeachers.announce` | Teacher: {{name}} | Учитель: {{name}} |
| `adminTeacher.titleFallback` | Teacher | Учитель |
| `adminTeacher.count_one` / `_other` | {{count, number}} student / {{count, number}} students | (ru below) |
| `adminTeacher.count` (ru) | | `_one` {{count, number}} ученик; `_few` {{count, number}} ученика; `_many` {{count, number}} учеников; `_other` {{count, number}} ученика |
| `adminTeacher.deactivated` | Deactivated | Деактивирован |
| `adminTeacher.empty` | This teacher has no students yet. | У учителя пока нет учеников. |
| `adminTeacher.emptyDeactivated` | This teacher is deactivated and has no students. | Учитель деактивирован, учеников у него нет. |
| `adminTeacher.notFound` | This teacher could not be found. | Учитель не найден. |
| `adminTeacher.toTeachers` | Back to Teachers | К списку учителей |

Existing keys reused: `students.table`, `students.columns.name`, `.nativeLanguage`, `.timeZone`, `students.loadFailed`, `ui.loading`, `ui.tryAgain`, `languages.*`, the title bar back label (`titleBar.back`) with "Teachers" as context, `rail.teachers`. The admin's teacher status key `Deactivated` is feminine and is not reused.

### A11y

- Rail: one `aria-current="page"` among the role items and Profile; on `/student/teachers` only Teachers, on `/student` only the cabinet (`end: true`). Tab order: page controls, cabinet, Teachers, Profile.
- `/admin` row: Tab order name link, then the row's actions; the link's accessible name is the visible name (WCAG 2.5.3); Cmd/Ctrl-click opens a new tab, which has no state and takes the lookup path.
- Both pages: arrival from a link or the rail focuses the h1 (frame, `tabindex="-1"`); after a successful "Try again" the h1 takes focus (the pressed button is gone, never `<body>`); a failed retry keeps focus on the button. A `LiveStatus` (`aria-live="polite"`) is rendered from the first render and announces the count text or the empty text once per load or retry, nothing while loading or on error. Errors are `role="alert"`.
- The table has explicit ARIA roles (web-client R37); the badge pairs the `ban` icon with a word. A 401 goes through the existing session-ended flow.

### Components and tokens

Reused as is: `Page`, `TitleBar`, `PageHeader`, `List`/`ListItem`, `DataTable`, `StatusBadge`, `ErrorWithRetry`, `StatusMessage`, `TextLink`, `Text`, `LiveStatus`, icons `people`, `ban`, `home`, `chevLeft`. Adapted: `Rail.tsx` (student items, `end: true` on the cabinet match); `DataTable` (one preset `primary-secondary-secondary` in `presets` and CSS, no Russian actions re-placing). New components: none. New tokens: none (no colour, radius, shadow, size or dependency).

### Visual plan

Student `/student/teachers`, populated (wide and phone)
- Hierarchy: h1 "Teachers" (`--text-title` 600; phone `--text-large` in the title bar) primary; the teacher's name row secondary (600, `--text-base`); nothing tertiary.
- Layout: reading column (`--content-width`), `TitleBar reading`, `List` with one `li`: surface fill, `--color-divider` edge, `--radius`, padding `--space-group`, name wraps. At 360 the same, full width with `--space-group` gutters, title bar plus a three-column tab bar with the Teachers marker on its top edge.
- Tokens: existing only. New: none. Density: one row, calm; no count, no card around the page.

Student empty / error / loading
- Empty: one `Text` (`--text-base`, `--color-text`) under the title, no box, no action. Error: `ErrorWithRetry` (danger banner, secondary "Try again", gap `--space-inline`). Loading: `Text` "Loading…", same height class as the row to avoid a jump. After retry: focus on the h1.

Rail and tab bar (student)
- Items: cabinet (`home`), Teachers (`people`), Profile; wide items `--rail-item-height`; current = white tab plus 3px accent bar, `aria-current="page"`; phone `data-columns="3"`, labels wrap («Кабинет ученика»). No new token.

Admin `/admin` rows
- The name becomes an accent link (`TextLink`, weight 600 kept), email muted under it; badge, status, time zone and actions unchanged. The link is the only new accent on the page besides "Add teacher".

Admin teacher page, populated (wide)
- Header: h1 = the name (`--text-title`) with the count phrase muted (`--text-base`) beside it, no action; header and table share the left edge, capped at `--list-width`.
- Table: preset name 2 : language 1 : time zone 1; header row muted `--text-small` 600; rows surface with dividers to the main edge, sunken hover where hover exists; name 600, email muted under it; the neutral "Deactivated" badge (`ban`) on the name line only for an inactive student. No actions column.

Admin teacher page, phone (360)
- Title bar (`--color-rail`): back chevron, muted parent "Teachers", the title wraps without ellipsis; count under it; rows are blocks (name and language on line 1, email and time zone on line 2); no horizontal scroll; the tab bar shows Teachers current.

Admin teacher page, empty / deactivated teacher / error / loading / not found
- Empty: `Text` under the header (no table, no pager), count "0 students". Deactivated teacher: same place, its own sentence. Error: `ErrorWithRetry`, no count. Loading: "Loading…", no count. Not found: title "Teacher", danger `StatusMessage`, "Back to Teachers" link (accent). All in `PageContent`, `--space-block` rhythm as the neighbouring pages.

Left out by name: none.

### Live-check items

1. `/student/teachers`, student, en and ru, 360 and 320 px: the three tab-bar items on one row, «Кабинет ученика» wrapped but complete, the Teachers marker (R36-S2).
2. `/student/teachers`, student with a 200-character teacher name, 360 px, en and ru: wraps, no horizontal scroll.
3. `/student` and `/student/teachers`, student, ru, 1024 px: the rail's three items, one `aria-current` at a time, labels not clipped (R36-S29).
4. `/admin/teachers/<id>` from the row, admin, 360 px, en and ru: the title bar with back and parent "Teachers", count under the title, rows as blocks, a long email and `America/Argentina/ComodRivadavia`, a deactivated student's badge wrapping.
5. `/admin/teachers/<id>`, admin, ru, 1024 and 1232 px: the table grid of the new shape has no overflow (the Russian 72rem rule; R38-S6).
6. Back from the teacher page at 360 with `/admin?q=an&page=2`: the list returns with q and page, focus on the h1; a reload of the teacher page: the title from the lookup, then the table; a direct open of a malformed id and of a student's id: the not-found state with a working link.
7. A deactivated teacher (admin, en and ru, wide and 360): the empty text, and the row's link still works.
8. Keyboard: Tab order on the `/admin` row (name link, then actions), Enter on the link, focus on the h1 after arrival and after Try again; a screen reader announces the count or the empty text once.
9. A student whose teacher removed them or was deactivated: the empty text on `/student/teachers` after a reload.
10. A session ended (401) on both pages: the login page with the session message (needs a real session).

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.

- `design-code.md#Direction`: one accent (petrol), for actions and place only; current place in the rail = white tab plus 3px accent bar; status never colour alone (icon plus word).
- `design-code.md#Components/Rail and phone tab bar`: "A role's item is current on its own routes only, each item with its own match, so at most one role item is current." "Narrow: ... bottom tab bar whose columns follow the item count (a `data-columns` count set by `Rail.tsx`...)." "A title bar (...) shows the page title (`--text-large` 600, wrapping ... never an ellipsis), a small muted parent line above it when there is one, and a back icon button when the page has a parent." Russian rail labels: Курсы, Ученики, Главная, Учителя, Профиль.
- `design-code.md#Components/Page header`: "title and the count (muted) on the left, the page action on the right ... Below `64rem` the action sits under the title bar next to the count."
- `design-code.md#Components/Data table`: explicit ARIA roles; "Wide: one grid whose first and last tracks are the gutters ... Spare width is shared name 2 : status 1 : time zone 1"; "Narrow: the header row is visually hidden ... never `display: none`; each row is a block with the name ... the email and the time zone on the second"; the Courses title is a link in accent text with `--underline-offset`.
- `design-code.md#Components/Badge`: icon (`--icon-size-small`) plus word, `--text-small` 600, neutral tone for Deactivated (`ban`), no wrapping on wide.
- `design-code.md#States`: "Loading: ... Page loading is the text 'Loading…' in the page body, with the layout space kept: no spinner or skeleton." "Empty: text that says what is missing and, where there is one, a `src/ui/` action; no image assets." "Error: ... A form-level error is a banner."
- `design-code.md#Accessibility`: "a view change focuses the new view's heading unless a rule names another target"; "When the pressed control disappears, focus moves to a named target, never to `<body>`"; `aria-current="page"` on the current rail item; error banners `role="alert"`.
- `design-code.md#Copy and languages`: ru formal «вы», neutral, sentence case, `…`, no «пожалуйста»; "Учителя" everywhere; a name stays in the base case through a colon form («Учитель: {{name}}»); students take the masculine form («Деактивирован»); always ё; no label is truncated.
- `design-code.md#Layout and screens`: "At 360 every page fits without horizontal scroll"; Russian runs 20-40 percent longer, absorbed by wrapping; "No dead space": tables reach the main edge, content capped at `--list-width`.
- `design-code.md#Tokens/Layout`: wide is `@media (min-width: 64rem)`, narrow below; containers `main`; the Russian actions rule at `@container main (max-width: 72rem)`.
- `project-rules.md`: C3 tokens only (reuse first); C10 neutral second person, say what happened and how to fix it; C14 empty states are text plus a `src/ui/` action, no images; C16 no icon set, inline SVG only; C1/C2 sentence case, no all-caps; base rules: pages import no CSS and set no `className`.
- `checklist.md#Accessibility`/`#Navigation & State`: `<a>`/`<Link>` for navigation, `aria-live="polite"` for async updates, Cmd/Ctrl-click works on links; `#Locale & i18n`: numbers through `Intl.NumberFormat`.
- `accessibility-wcag22.md`: 2.4.4 link purpose, 2.5.3 label in name, 2.5.8 target 24 px, 4.1.3 status messages, 1.4.10 reflow at 320.
- `refactoring-ui.md#7`/`#1`: pages compose `src/ui` components; one clearly primary element per screen; tables de-emphasise headers.
- `visual-passes.md#Distill`: remove what does not earn its place (no status column of "Active" on every row, no count on a one-entry list).
- `critique-rubric.md`: walk Sam (keyboard, screen reader) and Riley (empty, long strings, reload mid-flow) on both pages.

### Shot list

Desktop 1280x800, en; phone width and Russian are not shot (live-check items 1-5). Loading states are plain "Loading…" text, covered by tests.
Full screens (4):
1. `/student/teachers`, student, populated: the new page and the three-item rail.
2. `/admin`, rows with the name link (plus a "before" crop of the same rows from `main`: the look of the name changes).
3. `/admin/teachers/<id>`, populated, with one deactivated student's badge.
4. `/admin/teachers/<id>`, deactivated teacher empty state (title bar, count "0 students", the sentence).
Crops (each proves one state of a changed component):
5. Student empty state (main area).
6. Student load error with "Try again".
7. Admin teacher page load error.
8. Admin teacher page not found.
9. Admin teacher page empty for an active teacher (the other sentence).
10. The rail with Teachers current (rail crop).

## Risks

- The cabinet item without `end: true` is current on both student routes: web-client R36-S29.
- The Russian DataTable rule at main width 64-72rem on the new shape: web-client R38-S6, fixtures at 64rem, 72rem and just above.
- A deactivated teacher returns 200 `[]`, so "no students yet" would misstate it: the separate sentence (R7-S7). A student whose teacher left gets `[]`: the text has no "yet".
- A long teacher name (200 characters) wraps in the 360 px title bar (R36-S22): live-check item 4.
- A lookup of up to ten pages of 100 teachers on a reload (admin, rare); the students request does not wait for it.
- Whether an enrolled student can be deactivated is unconfirmed; the badge costs nothing when none is.
