# Design

## Context

The teacher's `/teacher` is an empty cabinet page (`CabinetPage`) and the rail and phone tab bar share one role link per role (`Rail.tsx`). The admin teachers page is the pattern for a list with a header action, a data table and dialogs with backend field errors. The courses API is complete (`openspec/specs/courses`, `languages`). The decisions D1-D19 and E1-E4 are in the proposal's Clarifications.

## Goals / Non-Goals

- Goals: the Courses page (list, empty, create, rename) at `/teacher`, the Courses navigation item, content-language-only selects, backend field errors under their fields, strings in `en` and `ru`.
- Non-goals: the course page and lessons (#116, #117), delete, changing languages, paging, client-side validation rules.

## Decisions

1. **Reuse the admin page pattern.** `Page layout="full"` with `PageHeader`, `ErrorWithRetry`, loading `Text`, `DataTable` and `Dialog` with `useFieldErrors`. No new component. Three small extensions of `src/ui`: a `hint` prop on `Select` (and `LanguageSelect`), a data table preset for Title, Language and actions, and the field messages of the new codes.
2. **Content languages.** `GET /api/languages` already returns `{code, content}`; `listLanguages` keeps returning codes for its callers (profile, Add teacher) and a second function returns the `content` true codes. Language names come from `languages.<code>` (course data, not the UI language, constitution section 9).
3. **No client validation.** The form sends what was typed and shows the backend's codes (D8). A missing language is the backend's `REQUIRED` under the select, with the message `courses.errors.languageRequired`. `COURSE_LIMIT_REACHED` has no `errors`, so it is a dialog banner (web-client R17 form-level rule); the button stays enabled because the frontend does not know the limit.
4. **List state.** The list is loaded once on mount. A created course (201 body) is inserted first; a rename replaces the row by id. The list is never reloaded after a mutation, so a stale second tab is the only way to see another order, and the next load fixes it.
5. **Route and nav.** `cabinetPath.TEACHER` stays `/teacher`; `cabinetTitle.TEACHER` becomes `rail.courses` and the teacher's icon `book`. The Profile Back label for the teacher uses it. The rail link keeps `end`, so #116 must drop it for the course page.
6. **Specs.** `web-client` R38, R39 and R40 are modified to cover the second table shape (Title 2fr, Language 1fr, actions): spare width 2 : 1 (R38-S4), a block per row below 64rem (R39-S4) and, in Russian at a container of 72rem or less, the actions under the title as in the admin table (R40-S3, R1-S7; D15). R41 (follow row and badge) is generic and unchanged.
7. **One language load.** Both selects read one shared `GET /api/languages` result: one request, one error message, one "Try again" (D16). `LanguageSelect` takes the loaded list from the form (or the hook is shared by the two selects), so the Add teacher and Profile callers keep their single select unchanged.

## Risks / Trade-offs

- A course created without a target language never gets one (constitution section 9); D11 offers the optional select now to avoid that.
- Tests that name "Teacher cabinet" or «Кабинет учителя» (about 25 references in the frame tests and e2e specs) break if one is missed; task 2.1 lists them.
- A 200-letter Cyrillic title without spaces is the layout's worst case; cells use `overflow-wrap: anywhere` and R1-S6 and R4-S2 test it.
- The list is not paged: the backend caps it at 20, so no paging UI is needed.

## Migration Plan

No Flyway migrations, new dependencies, external services or deployment steps. No new design token.

## UI design

### Screens touched

- `/teacher` (teacher): the Courses page, the "Add a course" dialog, the "Rename course" dialog.
- The rail (64rem and wider) and the phone tab bar (below 64rem) for the teacher; the Profile page's Back label for the teacher.
- Admin and student screens: unchanged.

### Layout (desktop and 360 px)

At 64rem and wider: `Page layout="full"`; the header is one row, the h1 "Courses" on the left and the accent primary "Add course" (icon `plus`) on the right, capped to the list width. Below it, the success status, then the table: Title 2fr, Language 1fr, actions auto, no outer box, dividers between rows, rows on `--color-surface`. In Russian at a container of 72rem or less, «Переименовать» takes its own line under the title, as in the admin table (R40).

Below 64rem: the title bar (`phoneTitleBar`) holds the h1, "Add course" sits under it, and rows are blocks: title and language on the first lines, "Rename" on its own line, dividers edge to edge, tab bar clearance at the end. Long titles wrap (`overflow-wrap: anywhere`), never truncate. The tab bar keeps two equal items: Courses and Profile.

```text
1280 /teacher                                     360 /teacher
+------+---------------------------------+       +--------------------------+
| rail | Courses            [+ Add course]|       | Courses                  |
|      | (status: Course "X" added.)      |       +--------------------------+
|Courses| Title        Language   Actions |       | [+ Add course]           |
|Profile| ---------------------------------|       | Course "X" added.        |
|      | English B1   English   [Rename]  |       | English B1               |
|      | Reading club English   [Rename]  |       | English  [Rename]        |
|      |              Target: Russian     |       | ------------------------ |
+------+---------------------------------+       +=====+====================+
                                                 |Courses|Profile|  (tab bar)
```

### States per screen (empty, error, loading, disabled, success)

| Surface | States |
| --- | --- |
| Courses page | Loading: header shown, text "Loading…" in the body, no skeleton. Error: `ErrorWithRetry` under the header, "Add course" stays. Empty: the text pointing to the header button, no table, no second button. Data: table. Success: `StatusMessage` (success) above the table after create or rename, replaced by the next action. |
| Create dialog | Languages loading: selects show only the placeholder. Languages failed: one shared languages error with one "Try again" for both selects. Busy: submit disabled, "Creating…", `aria-busy`, Cancel and close disabled, Escape ignored. Field errors under Title or the selects, focus on the topmost. Limit and generic failures: danger banner in the dialog. Values kept on every failure. |
| Rename dialog | As the create dialog with one field; busy label "Renaming…". |
| Rail and tab bar (teacher) | Courses current on `/teacher` (`aria-current="page"`), Profile current on `/profile`. |

### Copy (i18n keys and text)

| Key | en | ru |
| --- | --- | --- |
| `rail.courses` (also the h1) | Courses | Курсы |
| `courses.add` | Add course | Добавить курс |
| `courses.tableLabel` / `.columns.title` / `.columns.language` / `.columns.actions` | Courses / Title / Language / Actions | Курсы / Название / Язык / Действия |
| `courses.targetLine` | Target language: {{language}} | Изучаемый язык: {{language}} |
| `courses.empty` | No courses yet. Use the button above to add the first one. | Курсов пока нет. Добавьте первый курс кнопкой выше. |
| `courses.loadFailed` | The courses could not be loaded. | Не удалось загрузить курсы. |
| `courses.create.title` | Add a course | Новый курс |
| `courses.create.titleLabel` | Title | Название |
| `courses.create.language` | Language of instruction | Язык обучения |
| `courses.create.languageHint` (under Target language, the description of both selects) | The languages of a course cannot be changed later. | Языки курса нельзя изменить после создания. |
| `courses.create.targetLanguage` / `.targetNone` | Target language / None | Изучаемый язык / Нет |
| `courses.create.submit` / `.submitting` / `.cancel` | Create course / Creating… / Cancel | Создать курс / Создание… / Отмена |
| `courses.rename.title` | Rename course | Переименовать курс |
| `courses.rename.action` / `.actionFor` (aria) | Rename / Rename: {{title}} | Переименовать / Переименовать: {{title}} |
| `courses.rename.submit` / `.submitting` | Rename / Renaming… | Переименовать / Переименование… |
| `courses.created` / `courses.renamed` | Course “{{title}}” added. / Course renamed to “{{title}}”. | Курс «{{title}}» добавлен. / Курс переименован: «{{title}}». |
| `courses.errors.titleTaken` | You already have a course with this title. Choose a different title. | Курс с таким названием уже есть. Выберите другое название. |
| `courses.errors.languageRequired` | Choose the language of the course. | Выберите язык курса. |
| `courses.errors.languageUnsupported` | This language cannot be used for a course. Choose another one. | Этот язык нельзя использовать для курса. Выберите другой. |
| `errors.COURSE_LIMIT_REACHED` | You have reached the course limit. | Достигнут предел числа курсов. |

Russian follows `design-code.md` "Copy and languages": infinitives on buttons, nouns for busy labels, «» quotes, no «пожалуйста». The keys `courses.targetLine`, `courses.create.targetLanguage`, `courses.create.targetNone` and the limit text follow D11 and D12 and were worded by the spec writer from the researcher's table; the engineer may reword them. The `languages.<code>` names exist in both bundles. `cabinet.teacher` is removed if unused (D13).

### A11y (focus order, keyboard, aria-*)

- Order: skip link, rail (64rem and wider), "Add course", each row's "Rename", then the tab bar below 64rem.
- The table has role `table` named "Courses" (web-client R37); the "Rename" button has the visible word and the accessible name "Rename: {title}" (starts with the visible label, WCAG 2.5.3).
- Dialogs are native `<dialog>`; first focus is Title; Escape closes unless busy; focus returns to the opener (the "Add course" button or the row's "Rename" button).
- Errors: `aria-invalid` and `aria-describedby` on the field, focus on the topmost invalid field (web-client R17-S3); form banners `role="alert"`, success status `role="status"`; the hint is the description of both language selects.
- On a view change the h1 takes focus (web-client R36-S9).

### Components and tokens (reused or new)

- Reused: `Page`, `PageHeader` (`phoneTitleBar`), `DataTable`, `Dialog`, `TextInput`, `Select`, `LanguageSelect`, `Button` (primary, secondary, quiet row action), `StatusMessage`, `ErrorWithRetry`, `Text`, `useFieldErrors`, the `book`, `plus` and `pencil` icons, `Rail`.
- Extended: `Select` and `LanguageSelect` get a `hint` prop; `DataTable` gets a preset (Title, Language, actions) with a grid template and a narrow-area placement (title `primary`, language below, actions full width); `LanguageSelect` gets a content-only option and a "None" option for the optional select, and the two selects share one language load.
- Tokens: no new token. Existing: `--color-surface`, `--color-background`, `--color-divider`, `--color-surface-sunken`, `--space-page`, `--list-gutter`, `--list-width`, `--dialog-width`, `--space-block`, `--space-group`, `--space-adjacent`, `--text-small`, `--text-title`, `--weight-strong`, `--control-height`, `--tabbar-height`.
- No new dependency.

### Visual plan per screen and state

- **Courses list, wide.** Primary: the h1 (`--text-title`, 600) and the one accent primary "Add course". Secondary: course titles (`--weight-strong`, text colour). Tertiary: language (muted), the target line (muted, `--text-small`) and the "Rename" row action (`--text-small`, muted icon). Rows on `--color-surface`, `--color-divider` between rows, hover `--color-surface-sunken` only where hover is supported. No box, no shadow, no card. Density as the admin table (row padding `--space-group`), at most 20 rows.
- **Courses list, 360.** Title bar in `--color-rail`, h1 wraps; "Add course" under it; rows as blocks with edge-to-edge dividers; "Rename" on its own line; tab bar clearance at the end.
- **Empty.** The h1 and "Add course", one paragraph (`Text`, `--text-base`) in a column of `--content-width`; no table, no image.
- **Loading and error.** Header unchanged; "Loading…" text, or `ErrorWithRetry` (danger banner, alert icon, "Try again").
- **Create dialog.** Title "Add a course" (`--text-large`), the Title field, Language of instruction, Target language with the hint under it (`--text-small`, muted, the description of both selects), then Cancel (secondary) and "Create course" (primary, no icon), right-aligned and stacked when narrow. Fields `--space-block` apart. Field error: danger text and border plus alert icon, never colour alone. Overlay: `--shadow-overlay`, `--color-backdrop`.
- **Rename dialog.** The same shell with one prefilled Title field, Cancel and "Rename".
- **After success.** A success `StatusMessage` (check icon and words) between the header and the table; the new course on the first row.
- **Rail and tab bar (teacher).** Rail: wordmark, "Courses" (`book`, current = white surface, 3px accent bar, weight 600, accent icon), then Profile. Tab bar: Courses and Profile, two equal columns, marker on the top edge. «Курсы» is shorter than «Кабинет учителя», so no wrap risk.

### Live-check items

Teacher account unless stated.

| Route, locale, width | State and reason |
| --- | --- |
| `/teacher`, ru, 360x800 | Courses with a 200-letter Cyrillic title and a short one: wrapping, no horizontal scroll, "Rename" on its own line. The list at 360 is shot as a crop (`list-360.png`); the long title is live-checked. |
| `/teacher`, en and ru, 360x800 | Empty state, "Add course" under the title bar, tab bar with Courses current. |
| `/teacher`, en, 360x800 | Create dialog: buttons stacked, hint wraps, soft keyboard on Title does not hide "Create course" (the dialog scrolls). |
| `/teacher`, ru, 1024x800 and 1920x1080 | List and create dialog: at 1024 «Переименовать» sits under the title, at 1920 beside it, never clipped; header action beside the title. |
| `/teacher`, en, 1024 and 1023 px | Rail at 1024, tab bar and title bar at 1023; Courses current in both. |
| `/teacher` with 20 courses, en | The 21st create shows the limit banner in the dialog; the list ends with tab bar clearance at 360. Needs data the shots do not build. |
| `/teacher`, en | Duplicate title "english b1" against "English B1": field error and focus on Title; rename to the own title and to a case-only change succeed. Server behaviour. |
| `/teacher`, en, languages call blocked, and list call blocked | The create dialog's one languages error with one "Try again" for both selects; the list error with "Try again". |
| admin and student accounts | No Courses item in the rail or tab bar; a student opening `/teacher` is redirected as today. |
| `/teacher`, 200% zoom, keyboard only | Tab order skip link, rail, "Add course", row "Rename" buttons, tab bar; Escape closes both dialogs and returns focus to the opener. |

### Shot list

Desktop 1280x800, English, teacher account (the crop `list-360.png` is at 360x800). Full screens:

1. `courses-list.png`: the list with four courses (one long title, one Cyrillic, one with a target language) and the success status; shows hierarchy, columns and the rail with Courses current.
2. `courses-empty.png`: the empty state.
3. `create-errors.png`: the create dialog with errors on Title and on the language, over the list; shows layout, hint and error states.
4. `rename-title-taken.png`: the rename dialog with the "title taken" error.

Crops:

5. `rail-courses.png` with the before shot `before/rail-courses.png` (from `main`, "Teacher cabinet" with `home`): the nav look changes.
6. `list-error.png`: `ErrorWithRetry` under the header.
7. `create-busy.png`: the create dialog busy ("Creating…", Cancel disabled).
8. `list-360.png`: the list at 360x800 with two courses and the tab bar (Courses current), a crop of the phone state.
9. `skip-link-main-focus.png`: a crop (about 360x160) of the page top after Enter on the skip link: `<main>` focused, drawn with no outline and no clipped edge.

No "before" shot of the page: the old cabinet was empty.

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

Project rules

- "pages in `frontend/src/pages/` import no CSS and set no `className`: they use `src/ui/` components"; no raw colours or lengths; UI copy through i18n, sentence case, neutral. (`project-rules.md#Base rules`)
- "Reuse an existing token first; add a new token only when none fits, as a role-named token in `tokens.css`". (`project-rules.md#C3`)
- "Copy is neutral, in the second person, with no apologies. A message says what happened and how to fix it." (`project-rules.md#C10`)
- "Empty states are text plus a `src/ui/` action. No image assets." (`project-rules.md#C14`)
- "native elements first; never add key handlers to a `<button>`"; controls use `--control-height`. (`project-rules.md#C7`, `#C9`)
- Focus on error follows `web-client` R14-S12 and R17-S3. (`project-rules.md#C12`)

Design code

- "One accent, petrol ... used rarely, for actions and place, never for status"; "Status is never colour alone". (`design-code.md#Direction`)
- "A box is a surface fill plus a divider; a card is not wrapped around everything"; "Shadow only on overlays"; "Buttons never touch fields, cards or each other". (`design-code.md#Space and shape`)
- Loading: "the button is disabled, its label becomes the progressive form ('Saving…'), `aria-busy="true"`, and its minimum width is kept"; "Page loading is the text 'Loading…' in the page body, with the layout space kept: no spinner or skeleton". Error: "`aria-invalid="true"` and `aria-describedby`. A form-level error is a banner." Empty: "text that says what is missing and, where there is one, a `src/ui/` action". (`design-code.md#States`)
- "Primary: accent fill ...; one primary per group"; "Create and page-level quiet actions are icon + word ... Their icon is `plus`"; "'Create teacher' (the dialog's submit) has no icon"; "Admin row actions are icon + word at every width, in `--text-small`, icon muted". (`design-code.md#Buttons, icons and tooltips/Button roles`)
- Dialog: native `<dialog>`, width `min(var(--dialog-width), 100% - 2 * var(--space-group))`, foot buttons right-aligned and stacked when narrow, first focus to the first field. (`design-code.md#Components/Dialog`)
- "A field is a label (600), the control, an optional hint (`--text-small`, muted) and an error, with `--space-adjacent` between them; fields in a form are `--space-block` apart." (`design-code.md#Components/Fields`)
- Page header: title left, "the page action on the right ... The action is the accent primary"; below `64rem` "the action sits under the title bar". (`design-code.md#Components/Page header`)
- Data table: "ARIA roles always explicit"; "no outer box, a divider above and below the table and between rows"; narrow: name first, actions below, "the table edge to edge". (`design-code.md#Components/Data table`)
- "Courses (teacher) is added by #115 ... each replacing that item"; current = white tab plus 3px accent bar, `aria-current="page"`. (`design-code.md#Components/Rail and phone tab bar`)
- "At 360 every page fits without horizontal scroll"; "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping ... not by truncating." (`design-code.md#Layout and screens`)
- ru: formal «вы», infinitive buttons, nouns for busy labels, «» quotes, no «пожалуйста». (`design-code.md#Copy and languages`)
- "Error banners `role="alert"`, success and neutral `role="status"`"; "A dialog that closes returns focus to the element that opened it, unless the confirmed action removed that element". (`design-code.md#Accessibility`)

Vendored (lower rank)

- Empty states say what goes here and give the action that fills it; labels above inputs, never a placeholder as the only label; one primary action per view. (`refactoring-ui-patterns.md#Empty states`, `#Form design`; `refactoring-ui.md#7. Layout and composition`)
- Keep the user's input on failure; the message names the problem and the fix. (`critique-rubric.md#Nielsen's 10 heuristics`)
- The accessible name contains the visible label. (`accessibility-wcag22.md`, 2.5.3)
