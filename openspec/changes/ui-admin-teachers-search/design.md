# Design: admin teachers search and pager

## Context

The backend pages and searches the teacher list already (`list-paging` R1). The page today loads every teacher through `fetchAllPages` and drops `total`. This change makes the page ask for one page at a time, adds a search field and a pager, and keeps both in the URL. Flyway migrations: none. New dependencies: none (the debounce is a small hook, the URL state uses `react-router`'s `useSearchParams`, which the project already depends on).

## Decisions

- API: keep `listTeachers()` (used by `pages.test.ts`; `fetchAllPages` serves courses and students) and add `listTeachersPage({page, size, q, signal})` in `api/adminTeachers.ts`, returning `{items, total}`. `page` is 0-based on the wire and 1-based in the URL.
- URL state: `q` and `page` come from `useSearchParams`; the field keeps a local draft that is debounced (300 ms) into the URL, Enter commits at once and cancels the timer. `q` changes use replace and drop `page`; a pager press pushes. Reading the URL trims `q`, cuts it to 200 and reads an invalid `page` as 1, rewriting the URL with replace.
- Loading: `load()` takes the current `q` and `page`; `loadSeq` keeps newest-wins. A load that changes the view (different `q` or `page` from the last response) and fails clears rows and count; a reload of the same view that fails keeps them (R1-S8). A page past the end shows "Loading…" until the replace to the last page has loaded.
- Pin: `pinnedId` becomes state of the current view. After create the page makes one extra request with `q=<email>` (the email is unique), takes the row and shows it first in the current view, removing it from the response rows if it is there. The pin ends on the next search or page change; the issued link stays (R3-S9). The count is the response `total` of the current view, so a pinned row does not change it.
- App frame: `useFocusHeadingOnNavigation` (`AppFrame.tsx:36-47`) also returns early when the new location has the same pathname as the last handled one (only the query string changed), for push, pop and replace. A path change focuses the h1 as before (web-client R36-S9).
- Live status: one always-rendered visually hidden `role="status"` component; the page writes a message into it after the response of a search or a page change only (not after the first load, a row action or a retry).
- Focus after a pager press: focus stays on the pressed button; if it became disabled, focus goes to the other chevron of that pager; a bottom-pager press scrolls the list top into view with `behavior: 'auto'` (not smooth). "Clear search" focuses the field when pressed, because its button disappears when the results arrive.
- New `src/ui` pieces: `SearchField` (a labelled `type="search"` input with the icon inset, in a `<form role="search">`; the native cancel button is hidden), `Pager`, `LiveStatus`; a `useDebouncedCallback` hook. New token `--search-width: 22rem`.

## UI design

### Screens touched

- `/admin` (the admin teachers page): a toolbar row with the search field and the top pager, a bottom pager, new empty (no match) and error states. The "Add teacher" dialog is unchanged.
- The app frame (`AppFrame`): no visual change; focus behaviour on query-only navigation.
- Docs: `.agents/design/design-code.md` ("Components/Data table", "Deferred" (admin search and paging), "Components/Fields").

### Layout

Desktop (1280), page 1 of 3:

```
+------+------------------------------------------------------------+
| rail | Teachers  45                                [+ Add teacher]|
|      |                                                            |
|      | Search by name or email                  [<]  Page 1 of 3 [>]|
|      | [Q ______________________ ]  (22rem)                       |
|      |------------------------------------------------------------|
|      | Name / email        | Status         | Time zone | Actions |
|      | ... 20 rows ...                                            |
|      |------------------------------------------------------------|
|      |                                          [<]  Page 1 of 3 [>]|
+------+------------------------------------------------------------+
```

- Header (h1, count, "Add teacher"), then the toolbar row, then `DataTable`, then the bottom pager. The toolbar and the pagers use the header's gutters (`--space-page`, `--list-gutter` from 64rem, `--space-group` below), not `PageContent`'s, so the field, the pagers and "Add teacher" share the list edges. The toolbar is `display: flex; justify-content: space-between; align-items: end`: label above the field on the left, the pager on the right. The field is `min(100%, var(--search-width))` wide; `--space-block` above and below the toolbar and the table.
- Phone (360): everything stacks full width: label, full-width field, then the pager row (Previous at the start, "Page n of m" centred, Next at the end, each button `--control-height` high); the table as today; the bottom pager is the same row. The Russian label wraps onto two lines. Gutters `--space-group`.

### States per screen

- First load: header without count, toolbar with the field (no pager), "Loading…" where the table goes.
- Loaded, several pages: both pagers; Previous disabled on page 1, Next on the last page (native `disabled`, `--opacity-disabled`, no tooltip).
- Loaded, one page or a search with few results: no pager and no reserved space; the count is the response `total`.
- New view loading (search or page): old rows and count stay, `aria-busy="true"` on the table, no spinner or dimming; a pager press shows the new "Page n of m" at once.
- Empty, no teachers and no `q`: the existing "No teachers yet" text; the field is shown.
- Empty, no match: muted text "No teachers match “{{query}}”." that wraps, and a secondary "Clear search" button below it (`--space-block` apart); no table, no pager; count 0.
- Error: `ErrorWithRetry` under the toolbar; after a view change the rows and the count are removed and the field stays; a failed refresh of the same view keeps the last rows (R1-S8).
- Disabled: the pager buttons at the ends only; nothing else is disabled during a load (the field stays editable).
- Success after add: the new row pinned first with the Just added badge and the link row under it; the search and page stay.

### Copy (i18n keys and text)

| Key | en | ru |
|---|---|---|
| `adminTeachers.search.label` | Search by name or email | Поиск по имени или электронной почте |
| `adminTeachers.search.noMatch` | No teachers match “{{query}}”. | Учителей по запросу «{{query}}» не найдено. |
| `adminTeachers.search.clear` | Clear search | Сбросить поиск |
| `adminTeachers.search.found_one` / `_other` | {{count}} teacher found / {{count}} teachers found | |
| `adminTeachers.search.found_one` / `_few` / `_many` / `_other` (ru) | | Найден {{count}} учитель / Найдено {{count}} учителя / Найдено {{count}} учителей / Найдено {{count}} учителя |
| `adminTeachers.search.noMatchStatus` | No teachers match the search | По запросу учителей не найдено |
| `adminTeachers.pager.label` | Pages | Страницы |
| `adminTeachers.pager.previous` | Previous page | Предыдущая страница |
| `adminTeachers.pager.next` | Next page | Следующая страница |
| `adminTeachers.pager.page` | Page {{page}} of {{pages}} | Страница {{page}} из {{pages}} |

The copy is drafted by the design-code copy rules (sentence case, neutral, ru «» quotes, `…`, formal «вы»); the engineer reviews it at the spec gate. The `page` and `pages` numbers go through `Intl.NumberFormat`. Existing keys reused: the loading text, `adminTeachers.empty`, the load-error text and "Try again", `adminTeachers.justAdded`. The plural keys must pass `i18n/parity.ts` (per-language plural forms).

### A11y

- Landmark: `<form role="search">` around the field; the pager is a `<nav>` named "Pages". Tab order: field, "Clear search" when shown, top pager (Previous, Next), table rows, bottom pager.
- Field: a real `<label>`, `type="search"`, `maxLength` 200, the icon `aria-hidden`; Enter submits the form (prevent default, no page reload); Escape behaviour is the browser's and is live-checked.
- Pager buttons: native `<button>` with `aria-label` equal to the tooltip text ("Previous page", "Next page"); disabled ones use `disabled`. The text "Page n of m" is plain text, not live.
- Live status: visually hidden (`--size-visually-hidden`), always rendered, `role="status"`; filled only after a search or page response: "N teachers found", "No teachers match the search" or "Page n of m"; never a bare number; the visible count and the no-match text are not live (no double announcement).
- Focus: typing or Enter keeps focus in the field; "Clear search" moves focus to the field; a pager press keeps focus on the pressed button, or on the other chevron of the same pager if it became disabled (never `<body>`); `AppFrame` does not move focus to the h1 for a query-only change. `aria-busy="true"` on the table while a new view loads.
- Targets: the pager buttons and the field are `--control-height` (touch 2.75rem); WCAG 2.5.8 floor 24 px.

### Components and tokens

Reused: `PageHeader`, `DataTable`, `IssuedLink`, `ErrorWithRetry`, `IconButton` (with its tooltip), `Button`, `Text`, `StatusBadge`, icons `search`, `chevLeft`, `chevRight`, `Field` styles (the icon-inset pattern of `.selectWithIcon`). New components: `SearchField`, `Pager`, `LiveStatus` in `src/ui/`; the hook `useDebouncedCallback`. Tokens used: `--space-page`, `--space-group`, `--space-block`, `--space-adjacent`, `--space-inline`, `--list-gutter`, `--control-height`, `--icon-size`, `--color-control-border`, `--color-text-muted`, `--text-base`, `--opacity-disabled`, `--size-visually-hidden`. New token: `--search-width: 22rem`, role "width of a search field in a toolbar"; no existing token fits (`--form-width` is the login form's and `--content-width` is 40rem, too wide next to the pager).

### Visual plan

Page 1 of 5, wide 1280x800 (default state)
- Hierarchy: primary = h1 "Teachers" and the accent "Add teacher"; secondary = the table rows; tertiary = the toolbar (label 600, field, muted "Page 1 of 5", quiet chevrons).
- Layout: header; `--space-block`; toolbar (flex, space-between, `align-items: end`, header gutters): label and field left, pager right; `--space-block`; table; `--space-block`; bottom pager right-aligned.
- Density: as the table; no extra dividers or card around the toolbar.
- Field: height `--control-height`, `--color-control-border`, icon at `calc(--border-width + --space-group)`, text start `--space-group + --icon-size + --space-inline`.
Single page / search with few results
- Pager rows absent, no reserved space; count shows the match total; the field keeps the query.
Last page
- Next disabled (`--opacity-disabled`, no tooltip), Previous enabled; page 1 is the mirror.
Loading (first)
- Header without count; toolbar with the field; "Loading…" muted text where the table goes; no pager.
Loading (new view)
- Old rows and count unchanged, `aria-busy`; no dimming or spinner; the pager text already shows the new page.
No teachers match
- Muted `Text` "No teachers match “{{query}}”." (wraps anywhere) and a secondary "Clear search" button `--space-block` below it; no table, no pager; count 0.
No teachers yet
- The existing text; the field is present.
Error
- `ErrorWithRetry` under the toolbar; rows and count removed after a view change; the field stays.
Just added with a search active
- The row pinned first with the neutral badge and the issued-link row under it; the rows below as the response; the pager unchanged.
360 px (en and ru)
- Title bar; count and "Add teacher"; toolbar stacked (label wrapping in ru, full-width field); pager row full width with the chevrons at the ends and the text centred; table as today; bottom pager the same row; gutters `--space-group`.
Left out: dialogs and the deactivate flow (unchanged).

### Live-check items

1. `/admin?page=2` and `/admin?q=<name>`, admin, en and ru, 360 px: toolbar stack, label wrap, pager row, no horizontal scroll. Not a shot: phone width.
2. `/admin?q=<200+ characters>`, admin, ru, 360 px: the no-match text wraps; the field's `maxLength`. Not a shot: overflow case.
3. `/admin?page=abc`, `?page=0`, `?page=999`, `?q=%20%20`, admin, en: invalid, past-end and blank values normalise without a flash of "No teachers". Not a shot: transitional.
4. Back, Forward and reload after typing, Enter and Next, admin, en: URL, field and page agree; no history entry per keystroke.
5. Keyboard, admin, en: Tab order field, top pager, rows, bottom pager; Next to the last page keeps focus on a named button; Clear search moves focus to the field; Enter commits at once; Escape in the field.
6. Slow or held network, admin, en: stale rows stay without a jump; the error state then Try again.
7. VoiceOver or NVDA, admin, en and ru: one announcement per search or page change, none on first load or after a row action; ru plural forms for 1, 2, 5 and 21 teachers.
8. Widths 64rem to 72rem, admin, ru: the toolbar is still one row, the row actions wrap as today; 200% zoom.
9. Touch device (`hover: none`), admin: the chevrons have no tooltip, the target size holds.
10. WebKit and Firefox, admin: `type=search` without the native clear button, the icon inset, the focus ring; IME composition with the debounce.

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.

- Fields: "A field is a label (600), the control, an optional hint (`--text-small`, muted) and an error, with `--space-adjacent` between them." "Input ... height `--control-height`, padding `0 var(--space-group)`, `--border-width` `--color-control-border`, `--radius`, surface fill; placeholder muted." "A text input with a search icon pads its text past the icon." (`design-code.md#Components/Fields`)
- Never a placeholder as the only label; placeholders end with `…` and show an example. (`refactoring-ui-patterns.md#Form design`, `checklist.md#Forms`)
- Search and paging: "a search field with a label, 'Page 1 of 5' with previous and next buttons above and below". (`design-code.md#Components/Data table`)
- Page header: "title and the count (muted) on the left, the page action on the right, `--space-block` below ... capped to the same width as its list." (`design-code.md#Components/Page header`)
- Data table: rows reach the main area's edge; content capped at `--list-width`; loading, empty and error states are page body, never an empty table. (`design-code.md#Components/Data table`, `DataTable.tsx` comment)
- Icon-only buttons only for "universal symbols (close, chevrons, back, pager ...)"; native `<button>` with `aria-label` = tooltip text, tooltip after 400 ms or on `:focus-visible`, hidden on `(hover: none)`, hidden when disabled. (`design-code.md#Buttons, icons and tooltips/Button roles`, `/Tooltips and icon-only buttons`)
- Disabled = `--opacity-disabled`, `cursor: not-allowed`, native `disabled`. (`design-code.md#Space and shape`)
- Loading: page loading is the text "Loading…" in the body, space kept, no spinner or skeleton. (`design-code.md#States`)
- Empty: "text that says what is missing and, where there is one, a `src/ui/` action; no image assets." (`design-code.md#States`, C14)
- Focus: "When the pressed control disappears, focus moves to a named target, never `<body>`; a view change focuses the new view's heading unless a rule names another target." (`design-code.md#Accessibility`)
- Status messages: error banners `role="alert"`, success and neutral `role="status"`; live regions announce without moving focus; a bare number is not an announcement. (`design-code.md#Accessibility`, `accessibility-patterns.md#Live regions and notifications`, `accessibility-wcag22.md` 4.1.3)
- Spacing: `--space-adjacent` inside a thing, `--space-inline` between siblings, `--space-group` in a group, `--space-block` between blocks; "Buttons never touch fields, cards or each other." (`design-code.md#Space and shape`)
- Hierarchy: combine levers, labels are secondary; one primary action per view ("Add teacher"); no card around the toolbar. (`refactoring-ui.md#1. Visual hierarchy`, `visual-criteria.md#1. Hierarchy`)
- Copy: sentence case, neutral, second person, no apologies; ru «» quotes, `…`, formal «вы», no «пожалуйста»; text wraps and is never truncated; Russian runs 20-40 percent longer. (`design-code.md#Copy and languages`, C1, C10, C11)
- Touch targets: `--control-height` (2.5rem fine, 2.75rem touch); floor 24 px. (C9, `design-code.md#Tokens/Controls and icons`)
- URL reflects state: filters and pagination in query params; links stay links. (`checklist.md#Navigation & State`)
- Tokens only, no inline styles, pages import no CSS and set no `className`; new components live in `src/ui/`; a new token is role-named and listed in "UI design". (`project-rules.md` base rules, C3)
- Numbers: `Intl.NumberFormat` for the count, `tabular-nums` for counters. (`checklist.md#Locale & i18n`, `design-code.md#Type`)

### Shot list

Desktop-chromium 1280x800, zshots method; needs 25 or more uniquely named teachers made through `createTeacher`; search by their unique prefix. Before (main): `before/admin-teachers.png`, full screen (the look changes: toolbar and pager are new).

Full screens:
1. `admin-teachers-page1.png`: page 1 of N with both pagers, search empty (the main screen).
2. `admin-teachers-search.png`: `?q=<prefix>` giving a few rows, single page, the count is the match total, no pager.
3. `admin-teachers-no-match.png`: the no-match text with Clear search.
4. `admin-teachers-error.png`: a failed page load with Try again (a route stub for the failing request; if not reachable, name it unreachable).

Crops (`locator.screenshot()`):
5. `toolbar-focus.png`: label, the field with focus ring and typed text, the top pager.
6. `pager-last-page.png`: Next disabled, Previous enabled (the bottom pager).
7. `admin-teachers-just-added-search.png`: the pinned row with badge and the issued-link row while a search is active.

Reason for 7 shots: the toolbar and the pager are new components with end, empty and error states; phone width and Russian are covered by assertions and the live-check items.
