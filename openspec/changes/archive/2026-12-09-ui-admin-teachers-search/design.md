# Design: admin teachers search and pager

## Context

The backend pages and searches the teacher list already (`list-paging` R1). The page today loads every teacher through `fetchAllPages` and drops `total`. This change makes the page ask for one page at a time, adds a search field and a pager, and keeps both in the URL. Flyway migrations: none. New dependencies: none (the debounce is a small hook, the URL state uses `react-router`'s `useSearchParams`, which the project already depends on).

## Decisions

- API: keep `listTeachers()` (used by `pages.test.ts`; `fetchAllPages` serves courses and students) and add `listTeachersPage({page, size, q, signal})` in `api/adminTeachers.ts`, returning `{items, total}`. `page` is 0-based on the wire and 1-based in the URL.
- URL state: `q` and `page` come from `useSearchParams`; the field keeps a local draft that is debounced (300 ms) into the URL, Enter commits at once and cancels the timer. `q` changes use replace and drop `page`; a pager press pushes. Reading the URL trims `q`, cuts it to 200 UTF-16 units (`.length`, the unit the backend's `@Size(max = 200)` and the field's `maxLength` count) without splitting a surrogate pair, so 199 letters and an emoji give the 199 letters; the lookup's "over 200" is also `.length`; an invalid `page` reads as 1, rewriting the URL with replace, and a valid `page` is 1 to 999999 in ASCII digits only (no sign, space, leading zero or other character: `+2`, `02`, ` 2`, `1e2` read as 1). The draft follows the URL on every location change the search did not make (Back, Forward, the rail link) and a commit of its own never rewrites the field. A location change the search did not make cancels the pending timer; a pager press cancels it and the field returns to the URL's `q` (decision 25). A commit with text equal to the URL's `q` does nothing (no request, the page kept), which also covers typing and restoring the text within the pause. The `q` is a name or an email and is in the URL and in API query strings (decision 23).
- Loading: `load()` reads the current view (`q` and page) from a ref updated on every URL change, not from the closure captured when a row action, create or Try again started (those loads end later, after the admin may have changed the view); `loadSeq` keeps newest-wins. A load that changes the view (different `q` or `page` from the last response) and fails clears rows and count; a reload of the same view that fails keeps them (R1-S8). A page past the end shows "Loading…" until the replace to the last page has loaded; past the end with `total` 0 replaces to page 1 and shows the empty or no-match state.
- Pin: `pinnedId` becomes state of the current view. After create the page sends one lookup with `q=<email>`, `page=0`, `size=100` and pins the item whose `id` equals the created id (the backend matches a substring of name or email, so other teachers may come back; the email is unique but the result is not). The lookup has its own sequence (`pinSeq`), never shares `loadSeq`, and is dropped if the URL's view differs from the view it was sent for when it answers (the 300 ms timer can commit while the create runs); "current" is the URL's `q` and page at the moment the lookup is sent. The pinned item is shown first in the current view, removed from the response rows if it is there. While the pin lasts, each reload of the view, Try again included, repeats the lookup so the row shows current data after a row action; a repeated lookup that fails or no longer finds the id ends the pin and the badge with no error, and focus that was on the pinned row goes to "Add teacher" (decision 26, R2-S22; when the reload came from a Try again press, focus was on Try again, which goes, and the Try again rule wins: focus goes to the search field, R3-S5; the issued link then shows above the list); if the pin is not in the view's response, its Deactivate, Reactivate or Reset link uses the lookup's row, and `refocusId` finds its buttons there (R2-S17). A lookup that is not sent (email over 200 characters, which the backend rejects as `TOO_LONG`), fails, finds no matching id or answers for another view leaves no pin, no badge and no error, except a 401, which ends the session as for any request; the issued link then shows above the list (decision 24). Try again repeats the lookup while a pin lasts and sends none when there is none (R3-S5, R3-S10). The pin ends on the next search or page change; the issued link stays (R3-S9). The count is the response `total` of the current view, so a pinned row does not change it. The outcomes of lookup and reload are covered by R2-S1, R2-S18, R3-S5 and R3-S10.
- App frame: the rule is in `web-client` R36 (a delta in this change, decision 22). `useFocusHeadingOnNavigation` (`AppFrame.tsx:36-47`) skips the h1 focus when the pathname equals the last handled one and the navigation is a POP (Back, Forward) or one the page marks as its own query-only change (a pager push; search commits already replace); a path change, and a link click to the same path such as the rail link from `/admin?page=3` to `/admin`, still focus the h1. The frame tracks the last handled pathname in a ref in addition to `handledKey`, so StrictMode's second effect run does not break it.
- Live status: one always-rendered visually hidden `role="status"` component; the page writes a message into it after the response of a search, "Clear search" or a page change only, and also after Back or Forward within the page, once after the response with the same message as the change they restore ("N teachers found" for a search view, "Page n of m" for a page change); not after the first load, a row action or a retry; it is cleared before each message (so equal text announces again) and after a failed load. "Clear search" says "N teachers found" for the whole list.
- Focus after a pager press: the rule applies only when the pressed button had focus (Safari, Firefox on macOS and touch do not focus a clicked button; with no focus nothing moves). Then focus stays on the pressed button; if it became disabled (at once, with the new "Page n of m"), focus goes to the other chevron of that pager; the same rule applies to Back and Forward while focus is in a pager. If the pager is gone because the load failed and focus was in the pager, focus goes to "Try again"; when "Try again" then succeeds and its alert and button go, focus goes to the search field (R1-S3, R6-S11, R6-S23; `ErrorWithRetry` gets no focus handling of its own, the page moves focus). If the pager unmounts because the answer is past the end ("Loading…" replaces the list) or the new total fits one page, and focus was in that pager, focus is moved to the search field when the pager goes (a press without focus moves nothing, so a phone's soft keyboard does not open) and does not move again after the replace (R6-S30). A bottom-pager press scrolls the list top into view with `behavior: 'auto'` (not smooth). "Clear search" focuses the field when pressed, because its button disappears when the results arrive. `aria-busy` is on the list area (the table, the no-match text or "Loading…"; the no-match state has no table), so the no-match state stays with its old query and "Clear search" while a new search loads.
- New `src/ui` pieces: `SearchField` (a labelled `type="search"` input with the icon inset, in a `<form role="search">`; the native cancel button is hidden), `Pager`, `LiveStatus`; a `useDebouncedCallback` hook. New token `--search-width: 22rem`.

- Request logging (decision 23): the search text, a name or an email, is in the page URL and in `GET /api/admin/teachers?q=` query strings, and the pin lookup sends the full email as `q`. Today nothing logs request URLs: `infra/Caddyfile` has no `log` directive and Tomcat has no access log. Whoever adds access logging must strip or redact `q` (constitution §5: no full personal data in logs). The admin's own browser history keeps the search text.
- Scenario titles: the validator refuses a renamed or dropped scenario in a MODIFIED requirement, so R2-S8 keeps the title "The new teacher stays first until a reload" and R3-S5 "Link stays when the list fails to reload"; their text is the current rule (the pin ends at the next search or page change; the list reload failing with the pin shown).
- `list-paging` is not changed in this change (naming the matched fields moved to #327); the other `web-admin-teachers` pieces are as in the proposal; `web-client` R24 follows the new token (93 names); R6 holds search and pager together because of the limit of 6 requirements (R7 of the first draft is now R6-S14 to R6-S24).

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
- Phone (360): everything stacks full width: label, full-width field, then the pager row (Previous at the start, "Page n of m" centred, Next at the end, each button `--control-height` high); the table as today; the bottom pager is the same row. The Russian label may wrap. Gutters `--space-group`.

### States per screen

- First load: header without count, toolbar with the field (no pager), "Loading…" where the table goes.
- Loaded, several pages: both pagers; Previous disabled on page 1, Next on the last page (native `disabled`, `--opacity-disabled`, no tooltip).
- Loaded, one page or a search with few results: no pager and no reserved space; the count is the response `total`.
- New view loading (search or page): old rows and count stay, `aria-busy="true"` on the list area, no spinner or dimming; a pager press shows the new "Page n of m" at once.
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
- Field: a real `<label>`, `type="search"`, `maxLength` 200, the icon `aria-hidden`; Enter submits the form (prevent default, no page reload); Escape behaviour is the browser's (in Chrome it clears the value and fires `input`, so it behaves as typing) and is live-checked.
- Pager buttons: native `<button>` with `aria-label` equal to the tooltip text ("Previous page", "Next page"); disabled ones use `disabled`. The text "Page n of m" is plain text, not live.
- Live status: visually hidden (`--size-visually-hidden`), always rendered, `role="status"`; filled only after a search or page response (Back and Forward within the page included): "N teachers found", "No teachers match the search" or "Page n of m"; never a bare number; the visible count and the no-match text are not live (no double announcement).
- Focus: typing or Enter keeps focus in the field; "Clear search" moves focus to the field; a pager press, and Back or Forward from a pager, keep focus on the button (when it had focus), or on the other chevron of the same pager if it became disabled; if the pager is gone and focus was in it, focus goes to "Try again" or the field, and after a successful "Try again" to the field (never `<body>`); `AppFrame` does not move focus to the h1 for the page's own query-only change, but does for a link to the same path. `aria-busy="true"` on the list area while a new view loads.
- Targets: the pager buttons and the field are `--control-height` (touch 2.75rem); WCAG 2.5.8 floor 24 px.

### Components and tokens

Reused: `PageHeader`, `DataTable`, `IssuedLink`, `ErrorWithRetry`, `IconButton` (with its tooltip), `Button`, `Text`, `StatusBadge`, icons `search`, `chevLeft`, `chevRight`, `Field` styles (the icon-inset pattern of `.selectWithIcon`). Pager notes: "Page n of m" and the count use `font-variant-numeric: tabular-nums` and `Intl.NumberFormat`. New components: `SearchField`, `Pager`, `LiveStatus`, `Toolbar` (the toolbar row) in `src/ui/`; the hook `useDebouncedCallback`. Tokens used: `--space-page`, `--space-group`, `--space-block`, `--space-adjacent`, `--space-inline`, `--list-gutter`, `--control-height`, `--icon-size`, `--color-control-border`, `--color-text-muted`, `--text-base`, `--opacity-disabled`, `--size-visually-hidden`. New token: `--search-width: 22rem`, role "width of a search field in a toolbar"; no existing token fits (`--form-width` is the login form's and `--content-width` is 40rem, too wide next to the pager).

### Visual plan

Page 1 of 5, wide 1280x800 (default state)
- Hierarchy: primary = h1 "Teachers" and the accent "Add teacher"; secondary = the table rows; tertiary = the toolbar (label 600, field, muted "Page 1 of 5", quiet chevrons).
- Layout: header; `--space-block`; toolbar (flex, space-between, `align-items: end`, header gutters): label and field left, pager right; `--space-block`; table; `--space-block`; bottom pager right-aligned.
- Density: as the table; no extra dividers or card around the toolbar.
- Pager: muted text "Page n of m" in `tabular-nums` between two quiet chevrons; the count beside the heading also uses `tabular-nums`.
- Field: height `--control-height`, `--color-control-border`, icon at `calc(--border-width + --space-group)`, text start `--space-group + --icon-size + --space-inline`.
Single page / search with few results
- Pager rows absent, no reserved space; count shows the match total; the field keeps the query.
Last page
- Next disabled (`--opacity-disabled`, no tooltip), Previous enabled; page 1 is the mirror.
Loading (first)
- Header without count; toolbar with the field; "Loading…" muted text where the table goes; no pager.
Loading (new view)
- Old rows and count unchanged, `aria-busy` on the list area; no dimming or spinner; the pager text already shows the new page.
No teachers match
- Muted `Text` "No teachers match “{{query}}”." (wraps anywhere) and a secondary "Clear search" button `--space-block` below it; no table, no pager; count 0.
No teachers yet
- The existing text; the field is present.
Error
- `ErrorWithRetry` under the toolbar; rows and count removed after a view change; the field stays.
Just added with a search active
- The row pinned first with the neutral badge and the issued-link row under it; the rows below as the response; the pager unchanged.
360 px (en and ru)
- Title bar; count and "Add teacher"; toolbar stacked (label may wrap in ru, full-width field); pager row full width with the chevrons at the ends and the text centred; table as today; bottom pager the same row; gutters `--space-group`.
Left out: dialogs and the deactivate flow (unchanged).

### Live-check items

1. `/admin?page=2` and `/admin?q=<name>`, admin, en and ru, 360 px: toolbar stack, the label may wrap, pager row, no horizontal scroll. Not a shot: phone width.
2. `/admin?q=<200+ characters>`, admin, ru, 360 px: the no-match text wraps; the field's `maxLength`. Not a shot: overflow case.
3. `/admin?page=abc`, `?page=0`, `?page=999`, `?q=%20%20`, admin, en: invalid, past-end and blank values normalise without a flash of "No teachers". Not a shot: transitional.
4. Back, Forward and reload after typing, Enter and Next, admin, en: URL, field and page agree; no history entry per keystroke; Back from a pager keeps focus in the pager; the rail link "Teachers" from `?page=3` focuses the h1.
5. Keyboard, admin, en: Tab order field, top pager, rows, bottom pager; Next to the last page keeps focus on a named button; Clear search moves focus to the field; Enter commits at once; Escape in the field.
6. Slow or held network, admin, en: stale rows stay without a jump; the error state then Try again.
7. VoiceOver or NVDA, admin, en and ru: one announcement per search or page change, none on first load or after a row action; ru plural forms for 1, 2, 5 and 21 teachers.
8. Widths 64rem to 72rem, admin, ru: the toolbar is still one row, the row actions wrap as today; 200% zoom.
9. Touch device (`hover: none`), admin: the chevrons have no tooltip, the target size holds.
10. WebKit and Firefox, admin: `type=search` without the native clear button, the icon inset, the focus ring; IME composition with the debounce.
11. `/admin` with the backend answering no teachers and no `q`, admin, en, 1280 and 360 px: the field with "No teachers yet" (no shot for this state).
12. `/admin` with several pages, admin, en, desktop mouse: hover and keyboard-focus tooltips on the right-aligned chevrons, their placement near the viewport edge with the 0.5rem inset, hidden when the button is disabled.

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
