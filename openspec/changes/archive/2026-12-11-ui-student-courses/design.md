# Design: student course list and lesson list

## Context

The backend serves both lists already (student-content R1, R2). The change is frontend only: the course list on `/student`, one lesson page, two API functions, one route, one rail label, one short-link-list component. Flyway migrations: none. New dependencies: none.

## Decisions

- Routes: `/student` (existing, `CabinetPage`) gains the course list; new `/student/courses/:courseId` under `RequireRole STUDENT` in `AppFrame`. The frontend only hides UI; the backend 404 and 403 stay the guard (constitution §3, §8).
- `api/studentCourses.ts`: `listMyCourses()` for `GET /api/student/courses` and `listMyLessons(courseId)` for `GET /api/student/courses/{id}/lessons` with `encodeURIComponent`; both use `apiRequest` (CSRF, 401 flow) and check `Array.isArray`; a non-array is a load error.
- Course title of the lesson page: router state `{title}` from the course link, used only when it is a non-empty string (as `CabinetPage` checks `typeof === 'string'` for its own state); otherwise a `listMyCourses()` lookup runs in parallel with the lessons request; fallback `lessons.pageTitleFallback`. The lessons response alone ends loading (the lookup never blocks the list; the h1 is the fallback until the lookup answers); the lessons 404 is the only not-found signal and shows the fallback h1 whatever the state. A reload keeps the browser's history state, so it keeps the old title (a teacher's rename shows after a new open); accepted.
- Rail: the student's first item becomes label `rail.home`, icon `home`, route `/student`, current on `/student` and `/student/courses/*` (`end: false` with a match that leaves `/student/teachers` alone, so one role item is current at most); `data-columns` stays 3. The h1 of `/student` stays `cabinet.student`.
- New `src/ui` short link list (rows on the page background, `--radius`, dividers, hover fill under `@media (hover: hover)`, full-width band below 64rem) and a `Page` layout `home` capped at `--home-width`.
- Open/closed mark: closed = `lock` icon, muted text and word; open = the word only, an empty icon slot keeps titles aligned; state words at `--text-base`. Reuse `lessonAccess.state.open` and `.closed`.
- Load, retry and focus as `StudentTeachersPage`: `ErrorWithRetry` whose pending "Try again" is `aria-disabled="true"` and keeps focus; a successful retry focuses the h1; no `LiveStatus` (proposal decision 8).
- `.agents/design/design-code.md` (task 2.1, definite edits): the "Short link list" line (state `--text-base`; the course link is weight 600; the closed row regular weight; the open row a non-link plain row in regular weight until #135); the rail description (line 304: the student's item on `/student` and `/student/courses/*`, Home), the items line (306: Student: Home with `rail.home`, current on both routes; "Home (student) comes with #134" becomes done) and the 5a text (line 440: the first item for the student is Home). No token, radius or shadow change.
- The Profile page's Back label on a phone for a student is `cabinetTitle.STUDENT` = "Student cabinet" (`ProfilePage.tsx` reads `cabinetTitle[user.role]`, not the rail label), while the rail says "Home"; kept, as the h1 of `/student` stays "Student cabinet" (proposal decisions 2 and 16).

## UI design

### Screens touched

- Changed: `/student` (course list under the h1, the join status and the banner), the student's rail and tab bar (Home).
- New: `/student/courses/<id>` (the lesson list).
- Docs: one line of `.agents/design/design-code.md`.

### Layout

Desktop (1280), `/student`:

```
+----------+--------------------------------------+
| rail     | Student cabinet                      |
|[Home]    |                                      |
| Teachers | Basic English                        |
| Profile  |--------------------------------------|
|          | Russian for beginners                |
+----------+--------------------------------------+
```

Desktop (1280), `/student/courses/<id>`:

```
+----------+--------------------------------------+
| rail     | Basic English                        |
|[Home]    |                                      |
| Teachers | Greetings                       Open |
| Profile  |--------------------------------------|
|          | (lock) Numbers                Closed |
+----------+--------------------------------------+
```

Phone (360), lesson page:

```
+---------------------------------------+
| < Back   Home (muted)                 |
| Basic English                         |
|---------------------------------------|
| Greetings                        Open |
|---------------------------------------|
| (lock) Numbers                 Closed |
+---------------------------------------+
| Home (current) | Teachers | Profile   |
+---------------------------------------+
```

- Wide: `Page` layout `home` (left-aligned beside the rail, as every framed page, `--home-width` plus `--space-group` each side), `TitleBar reading` or `PageHeader` (no count, no action, no back button), `FrameBanner`, then the list. 360: full-width band with dividers, no radius, `--space-group` gutters; the lesson page has a title bar with back and the parent line "Home".
- Row: `[icon slot] name ... state word`; min height `--control-height`, `--space-group` padding, `--space-inline` between icon and name; long titles wrap (`overflow-wrap: anywhere`, `min-width: 0`) before the state word does.

### States per screen

- Loading: "Loading…" (`ui.loading`) under the title, no spinner, same top position.
- Empty: one muted `Text` under the h1, no box, no action. Courses: `studentCourses.empty`; lessons: `studentLessons.empty`.
- Error: `ErrorWithRetry` (danger banner, secondary "Try again"; pending = `aria-disabled="true"`, label kept, focus kept); no list.
- Not found (lessons 404): danger `StatusMessage` with `role="alert"`, `TextLink` "Go to Home" to `/student`, the h1 is the fallback "Course" even when a state title came with the link.
- Loading of the lesson page ends with the lessons response; a pending title lookup shows the fallback h1 and never holds the list.
- Disabled and success: none (no form or action).

### Copy (i18n keys and text)

| Key | en | ru |
|---|---|---|
| `rail.home` (new) | Home | Главная |
| `studentCourses.empty` | No courses have been assigned to you yet. Your teacher assigns them. | Вам пока не назначены курсы. Курсы назначает учитель. |
| `studentCourses.loadFailed` | Your courses could not be loaded. | Не удалось загрузить курсы. |
| `studentCourses.listLabel` | Your courses | Ваши курсы |
| `studentLessons.listLabel` | Lessons of the course | Уроки курса |
| `studentLessons.empty` | This course has no lessons yet. | В этом курсе пока нет уроков. |
| `studentLessons.loadFailed` | The lessons could not be loaded. | Не удалось загрузить уроки. |
| `studentLessons.notFound` | This course could not be found. | Курс не найден. |
| `studentLessons.toHome` | Go to Home | На главную |

Reused: `lessonAccess.state.open` and `.closed` ("Open" / "Closed", «Открыт» / «Закрыт»), `ui.loading`, `ui.tryAgain`, `lessons.pageTitleFallback`, `titleBar.back`, `cabinet.student`. The ru neutral tone follows design-code "Copy and languages" (formal «вы», ё, no «пожалуйста»).

### A11y

- One h1 per page (`/student`: `cabinet.student`; lesson page: the course title). The list is named by `aria-label`; no h2.
- Lists are `<ul>` of `<li>`; a course row is a link whose accessible name is the visible title (WCAG 2.4.4, 2.5.3); icons are `aria-hidden`. A closed row is text only, no `tabindex`; a screen reader reads "title, Closed".
- Focus order: phone = skip link, back button (lesson page), course links, then the tab bar; wide = skip link, rail (Home, Teachers, Profile), course links. Arrival by rail or link focuses the h1 (web-client R36-S9); after a successful retry the h1; after a failed one "Try again". Links keep the global `:focus-visible` ring, inset where the row meets an edge.
- `aria-current="page"` on Home on both routes, none on rows. Errors `role="alert"`.

### Components and tokens

Reused as is: `Page`, `TitleBar`, `PageHeader`, `ErrorWithRetry`, `StatusMessage`, `TextLink`, `Text`, `FrameBanner`, icons `home`, `lock`, `chevLeft`. New: the short link list (`src/ui`) and a `Page` layout `home`; `Rail.tsx` label and match change. New tokens: none (`--home-width`, `--space-*`, `--radius`, `--color-divider`, `--color-surface-sunken`, `--color-accent`, `--color-text-muted`, `--icon-size`, `--text-base`, `--weight-strong`, `--underline-offset`, `--control-height` exist).

### Visual plan

Home `/student`, populated (wide and 360)
- Hierarchy: primary = the course names (600, accent links); secondary = the h1 and the join status when present; tertiary = none.
- Layout: `Page` layout `home`, `TitleBar reading`, `FrameBanner`, then the short link list: rows on the page background, `--radius`, min height `--control-height`, `--space-group` padding, dividers `--color-divider` as wide as the content, hover fill `--color-surface-sunken` only under `@media (hover: hover)`. At 360 a full-width band with dividers, no radius, tab bar with Home current.
- Tokens: existing only; new none. Density: one line per course; long titles wrap.

Lesson list `/student/courses/<id>`, populated (wide and 360)
- Hierarchy: primary = open lesson names (text colour, regular weight, `--text-base`; not 600, so the plain row does not look like a course link); secondary = the h1; tertiary = closed rows (muted, regular weight, `lock` and "Closed"). #135 restyles the open row when it becomes a link.
- Layout: wide: header (h1, no count, no action) plus the list at `--home-width`; no back button. 360: title bar with back and parent "Home", list as a band. Row: `[lock slot or empty slot] name ... state word`, the state right-aligned at `--text-base` muted, name wraps first; the slot keeps names aligned. An open row is not a link: no hover fill, no underline, default cursor.
- Tokens: as above; no `--text-small`; new none.

States (both pages): loading plain text; empty one muted `Text`; error banner plus "Try again"; not found danger message plus "Go to Home".

Rail and tab bar (student): Home (`home`), Teachers, Profile; Home current on `/student` and `/student/courses/*` (white tab, 3px bar); 3 columns on phones; «Главная» is shorter than the old «Кабинет ученика».

Left out by name: Russian wide layout shots (live check), the loading state (plain text, covered by tests).

### Live-check items

Owner: these go to the PR "Live check" block, which the orchestrator writes after the final shot set; a person does them before or at the final review, and the visual-reviewer covers the shots. Under a delegated code gate the live check is not done before the final review (workflow.md).

Accounts: S3 = a student assigned to 3 courses; S0 = a student with no courses; SU = a student not assigned to the course in question; T = a teacher who can unassign S3 (item 5 only).

1. `/student`, as S3, 360 and 320 px, en and ru: no horizontal scroll, rows are a band, tab bar three items on one row with «Главная» and Home current.
2. `/student`, as S3 with one 200-character course title, 360 px, en and ru: wraps, no clipping.
3. `/student/courses/<id>` of a course with mixed open and closed lessons, as S3, 360 px, en and ru: title bar with back and parent "Home", «Закрыт» and «Открыт» next to a long lesson title wrap without overlap.
4. `/student/courses/<id>` of a course with 100 lessons, as S3, wide: scroll length and focus order; Tab goes through course links only and never into a closed row.
5. `/student/courses/<id>` of an assigned course opened directly in a new tab (no router state), as S3: the title from the lookup, then rows; `/student/courses/<id>` of an unassigned or malformed id, as SU: the not-found state with a working "Go to Home"; as T unassign S3, then S3 presses a course link on an already open `/student` (next click gives not found with the h1 "Course").
6. `/student` right after the join link, as a new student: the join status above the list, h1 focused, then an empty or filled list.
7. Rail in ru at 1024 px, as S3: three labels not clipped, one `aria-current`.
8. Keyboard and screen reader, as S3 on `/student` and a lesson page: the link name equals the visible title, a closed row is read as "title, Closed".
9. `/student`, as S3 with a real session expired in another tab, then "Try again" after a forced load error (or a lesson-page reload): the login page with the session message.
10. Focus ring on a course row by Tab, as S3 on `/student`, wide, 360 and 320 px: visible, inset where the row meets an edge, not clipped, in both en and ru.
11. Hover on a course row on a mouse device (wide): the sunken fill is as wide as the content; none on touch.
12. `/student/courses/<id>`, as S3 with a course that has no lessons, and with a forced server error on the lessons request: the empty text and the error banner with "Try again" in the 360 band and wide, en and ru.

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.

- `design-code.md#Components/Short link list`: "For short lists (student home): inset on wide screens, rows on the page background, capped to `--home-width` plus one `--space-group` each side so the text lines up with the headings; dividers and hover as wide as the content; rows have `--radius`. On phones it is a full-width band with dividers. Row: icon, name (600), state on the right (muted, `--text-small`); a closed lesson has a `lock` icon, muted text and 'Closed'." (This change uses `--text-base` for the state, regular weight for the open non-link and the closed row (decision 15 of the proposal) and edits that line, task 2.1; proposal decision 12.)
- `design-code.md#Components/Rail and phone tab bar`: "A role's item is current on its own routes only, each item with its own match, so at most one role item is current"; "Home (student) comes with #134, replacing or joining the cabinet item"; the student cabinet title is the h1 of the cabinet page, not a rail item; Russian rail labels: Курсы, Ученики, Главная, Учителя, Профиль; tab bar columns follow the item count; title bar: page title `--text-large` 600, never an ellipsis, a muted parent line and a back icon button when the page has a parent.
- `design-code.md#Type`: "Never below `--text-small`... student content is never small"; headings `text-wrap: balance`; sentence case, no all-caps.
- `design-code.md#Direction`: one accent, for actions and place, "never for status"; "Status is never colour alone: ... always carry an icon and a word"; the 3px bar only for current place or selected.
- `design-code.md#Buttons, icons and tooltips/Icons`: inline SVG in `src/ui`, `lock` = a closed lesson, `home` is the rail item, meanings fixed (`check` is not "open"; `todo`, `send` and `right` are homework status), decorative icons `aria-hidden`.
- `design-code.md#States`: Loading = "Loading…" text in the body, layout kept, no spinner; Empty = text plus a `src/ui` action where there is one, no image (here none: the empty states have no action, an explicit departure from C14 below, decided on the engineer's delegation, unattended run); Error = banner; hover only under `@media (hover: hover)`; focus ring inset where a row meets an edge.
- `design-code.md#Layout and screens`: wide `64rem`; at 360 no horizontal scroll; Russian runs 20-40 percent longer, wrap, never truncate; "the short student list is centred or left-aligned and capped on purpose".
- `design-code.md#Accessibility`: `aria-current="page"` on the current rail item; "a view change focuses the new view's heading"; after a failed retry focus stays on "Try again", never `<body>`; error banners `role="alert"`; the signed-in navigation follows the page content in keyboard order on phones.
- `design-code.md#Copy and languages`: neutral, second person, ru formal «вы», no «пожалуйста», ё always, a non-breaking space between a number and its unit, `…` ellipsis.
- `project-rules.md`: C1, C2 sentence case; C3 tokens only, reuse first; C5 existing tokens unchanged; C9, C18 touch floor 24 px, controls `--control-height`; C10 neutral copy; C14 empty states are text plus a `src/ui` action, no images (departure here: the empty courses and lessons states are text only with no action, as proposal decision 10 says, decided on the engineer's delegation (unattended run); a student with no teacher can only wait, accepted; `design-code.md#States` allows "where there is one", so it wins and no rule is broken); C16 no icon set, inline SVG; pages import no CSS and set no `className`.
- `checklist.md`: links are `<a>` or `<Link>` (Cmd/Ctrl-click works); handle empty states; text containers handle long content (`min-width: 0`, wrap); all copy through i18n.
- `accessibility-wcag22.md`: 1.4.1 not colour alone, 2.4.4 link purpose, 2.5.3 label in name, 2.5.8 target 24 px, 4.1.3 status messages, 1.4.10 reflow at 320.
- `refactoring-ui.md#1`, `#7` and `visual-criteria.md` 1, 7: one primary element per screen; no label above content that adds nothing; `visual-passes.md#Distill`: no count, badge or column that no backend value feeds.
- `critique-rubric.md`: walk Sam (keyboard, screen reader), Riley (0 courses, 100 lessons, 200-character title, reload mid-flow, unassigned meanwhile) and Casey (360, thumb reach).

### Shot list

Desktop 1280x800, en, student account; phone width and Russian are not shot (live-check items 1-3, 7, 10, 12). No full-page "before" of `/student`: the old page is a title only.
Full screens (3):
1. `/student` populated (course list, rail with Home current): the main new screen.
2. `/student/courses/<id>` with open and closed lessons: the marks.
3. `/student` empty (no courses): the empty state in the context of the page.
Crops (each proves one state of a changed component; 3 full screens plus the crops below):
4. The lesson list not-found state.
5. The courses load error with "Try again".
6. The rail with Home current (a "before" crop of the rail on `main` shows the label change from "Student cabinet").
7. A closed row and an open row, close crop (lock, muted, regular weight, word).
8. A course row with the keyboard focus ring (wide), crop; and a course row with hover (wide), crop (required, not optional).
9. The lesson list empty state and the lesson list load error with "Try again", two crops.
10. The join status above the course list on `/student` with the first rows (`student-home-joined.png`, web-student-content R1-S7), crop.

## Risks

- Renaming the rail label breaks web-client R36 scenarios and the tests that read «Кабинет ученика» as the rail item: the MODIFIED R36 and the test tasks cover them.
- A dead link: open lessons are not links until #135 adds a route, so no student lands on the not-found page.
- Tab label "Home" against the h1 "Student cabinet" differ; kept by the design code and decision 2 of the proposal.
- Page width: `/student` (44rem) and `/student/teachers` (40rem) start at the same left edge beside the rail; only the right edge differs.
- A student unassigned while the lesson page is open: the next load answers 404 and shows the not-found state, not an empty list (R2-S6).
- 20 courses and 100 lessons: short lists, no paging, rows are cheap.
