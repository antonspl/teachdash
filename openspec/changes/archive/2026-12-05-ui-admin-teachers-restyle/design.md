# Design

## Context

`AdminTeachersPage` owns the list, pinned-teacher ordering, dialogs, in-flight row controls and the active issued link. `CabinetPage` currently supplies the old heading and switches the toolbar's placement at 64rem. Shared `PageHeader` and `DataTable` landed in #200. The existing `Page` centers and caps the entire main element at `--content-width`, which would prevent a table within it from using its full-width dividers and hover fill.

## Goals / Non-Goals

- Compose the real /admin page from existing UI components. Maintain the list reload, permission, keyboard and issued-link contracts while changing the layout.
- Keep the layout changes local to /admin and the shared features it opts into. The API and data model already support this view. There are no new dependencies or Flyway migrations.

## Decisions

1. **Full-width composition.** Reuse the existing main landmark, frame banner and AppFrame container. Give `Page` an explicit full-width composition in `src/ui/`. Let PageHeader and DataTable set their own gutters and cap. Align the page's non-table feedback with the same leading edge in a capped text area. Leave the existing cabinet layouts for the other views.
2. **Stable header action and count.** One Add teacher button uses PageHeader's CSS reflow, so changing widths keeps the opener connected. Keep `AppFrame` focus handling for frame controls. The count is the last successful list length, localized for the UI locale. It stays absent until the first successful list response, counts teacher rows only, and remains with retained rows on a refresh error.
3. **Follow row presentation.** Keep the link identity, copy status and focus memory in the admin page. Project it into the relevant teacher's follow slot when present, or the standalone box above list feedback when absent. Use the full-span cell and cap its contents at `--content-width`. Keep the link lifetime, one-link limit and dismissal destination as specified in R3. Preserve the existing reload sequencing and ignore results after unmount through the existing request path.
4. **Compact row opt-in.** Below the existing 64rem breakpoint, opt the /admin table into equal bounded two-column tracks with the existing gutter, gap and name basis. A single grid structure for all regular rows establishes a common status start. Keep the existing subgrid relationship between the name/email cell and status/time zone, and actions below. In this variant, let a badge label wrap between words when its available line is too short. Its icon stays decorative, fixed-size and beside the label's first line. Keep the current translations and default single-line treatment outside that scope. Clarify the narrow /admin exception in the design-code Badge and Data table paragraphs when implementing. The default DataTable fixture still satisfies web-client R39-S3 and retains its existing one-line badge assertion. The opt-in behavior is specified for /admin in web-admin-teachers R1 and R1-S9.
5. **Action and badge styling.** Reuse the existing quiet, danger-text and danger Button treatments with the row icons. Keep row actions at `--text-small`, with no extra top margin from a generic ButtonRow; scope this composition to /admin, leaving the general DataTable selector follow-up in #299. Align the visible wide badge word with the other row text by using its text as the baseline contributor. Preserve existing busy, error and replacement-focus paths when moving the controls into the table.

## Risks / Trade-offs

- Font metrics vary across platforms. At 360 px an equal split gives about 164 px per track, below the 182 px measured for the pinned Russian badge in #200. Explicit word wrapping adds height to an affected badge. A shared position avoids row-dependent movement, and the layout retains the existing email/time-zone alignment. Verify the actual Russian Just added and Waiting pairing with Linux Chromium and check reflow at 320 px.
- Moving the link box between the standalone position and a table cell changes its DOM container. Use the existing focus memory and copy state and exercise the transition through a held refresh as well as the failed reload.
- A table's body contains both teacher and follow rows. Tests identify teacher rows by data cells and test the follow cell separately, so count and row action assertions use the real teacher rows.

## UI design

### Screens touched

`/admin`, signed-in admin, uses the existing desktop rail or the current phone header from #201. The Add teacher and Deactivate native dialogs remain on that route. Before the first production change, take a baseline screenshot of the populated card list.

### Layout (desktop and 360 px)

Under the phone header and to the right of the desktop rail, a single PageHeader leads with Teachers / Учителя, unobtrusive localized count and accent Add teacher with plus. At 1920 px the header and content are left aligned beside the rail and capped at `--list-width`. Rows and dividers reach both edges of the main column at every width.

```text
Wide    rail | Teachers  12                         [+ Add teacher]
             | Name / email      Status     Time zone       Actions
             | Teacher           [badge]    Europe/Berlin   [actions]
             | email@example.org
             | [issued link, note, Copy and Close]
Phone        | Teachers
             | 12 [+ Add teacher]
             | Teacher [Just added]       [status]
             | email@example.org          time zone
             | [icon + action] [icon + action]
             | [issued link, note, Copy and Close]
```

English actions stay beside the name at 1024 px. Russian actions move under the name when the main container is at most 72rem in the wide layout. At 360 CSS px, the name leads in strong body text. The neutral check badge follows the pinned name and can move below it. The account-status badge starts at the same second-column edge in every row. The email and time zone begin on the same row even when the name, badge or time zone wraps. The separate actions row and the full-span follow row sit below.

### States per screen (empty, error, loading, disabled, success)

- **Loading and empty.** Keep the same page heading and add action while plain localized loading or empty text replaces the table. Count shows zero for a confirmed empty list.
- **Error.** Align the sign-out error, row-action error, list error and local retry to the header's leading edge in a capped text area. Keep list retry outside the alert and visually secondary. Preserve displayed rows and count on refresh failure. Preserve entered add-form values and modal focus on submit errors, and return focus to the available Deactivate opener on a failed confirmation.
- **Disabled.** Pending requests keep geometric stability, show the pressed action's busy label and disable that row's controls. An in-flight dialog action also keeps its dismissal actions disabled and its existing focus behavior.
- **Success.** The pinned teacher is the first teacher row, with the link in a following full-span row and no divider between the pair. The link box aligns to the name and is at most `--content-width`. Render the selectable URL, label, muted note and Copy/Close actions. Announce copied or manual-copy feedback using existing status tones. When the teacher is absent, show the same box above the table and list error. Preserve copy state when it moves, and restore focus to the equivalent link control if focus was inside the box at the time of the move.

### Copy (i18n keys and text)

| Key | EN | RU |
| --- | --- | --- |
| `rail.teachers` | Teachers | Учителя |
| `adminTeachers.add` | Add teacher | Добавить учителя |
| `adminTeachers.columns.name` | Name | Имя |
| `adminTeachers.columns.status` | Status | Статус |
| `adminTeachers.columns.timeZone` | Time zone | Часовой пояс |
| `adminTeachers.columns.actions` | Actions | Действия |
| `adminTeachers.status.ACTIVE` | Active | Активна |
| `adminTeachers.status.WAITING` | Waiting for password | Ожидает пароля |
| `adminTeachers.status.DEACTIVATED` | Deactivated | Деактивирована |
| `adminTeachers.justAdded` | Just added | Только что добавлена |
| `adminTeachers.deactivate.cancel` | Keep active | Оставить активной |
| `adminTeachers.deactivate.confirm` | Deactivate | Деактивировать |

Only the column keys are new. Preserve existing keys and text for loading, empty, retry, errors, row actions and their busy labels, form fields, warnings, link notes, and copy feedback. The table uses the localized Teachers name. Format the count as a decimal number in the active UI locale.

### A11y (focus order, keyboard and ARIA)

- The table keeps native table elements, its localized name, explicit roles, `th scope="col"`, and the header cells in the accessibility tree. Visually hide the table header row below 64rem and the Actions column header at every width. The follow row has its own row role and one cell spanning every column.
- Reuse the native add and deactivate dialogs, overlays, field labels, errors and busy semantics. Keep the Add form behavior and focus on Name. Keep active / Оставить активной is first and initially focused in the confirmation, with Deactivate / Деактивировать using the danger fill.
- Preserve focus while resizing with Add teacher focused. If its dialog is open at resize, preserve focus within the open dialog and return it to the same opener on dismissal. Preserve the current replacement Reactivate focus when required by web-client R32-S4, without stealing focus from another available control.
- Preserve link-close return to the issuing action and fallback to Add teacher. Preserve in-box focus across the standalone to follow transition when focus is still in the box. If the admin has moved focus to another available control, keep it there. Tab order within the page is header action, any feedback controls in their DOM order, row actions, that row's follow controls, then the next teacher row. Keep outlines unobscured at all sizes.
- Below 64rem the page remains operable at 360 px and in the 320 px reflow check. A badge keeps its full accessible label and its icon remains decorative. Keep native keyboard behavior and non-moving state feedback under reduced motion.

### Components and tokens (reused or new)

Reuse `Page`, `PageHeader`, `DataTable`, `StatusBadge`, `Button`, `IssuedLink`, `ErrorWithRetry`, `FrameBanner`, and the existing native dialog wrappers. CSS and layout belong in `src/ui/`. Reuse `--list-width`, `--list-gutter`, `--content-width`, `--name-min-width`, `--space-page`, `--space-block`, `--space-group`, `--space-inline`, `--space-adjacent`, `--text-small`, `--font-body`, `--control-height`, `--icon-size-small`, `--radius`, and the existing role, focus and motion tokens. No new tokens.

### Visual plan per screen and state

- **Table hierarchy and density.** Names use strong base text, detail and time zone use muted base text, column labels and icon-and-word actions use `--text-small`. Rows use `--color-surface`, `--color-divider` and hover-only `--color-surface-sunken`. Use `--space-page` wide and `--space-group` narrow, existing content gutters and `--control-height`. Keep full localized badge text. A wrapped label stays within one badge, next to its decorative icon. Use existing badge type, spacing and tone.
- **Statuses and row actions.** Active uses success/right, Waiting for password neutral/clock, Deactivated neutral/ban. The pinned row carries neutral/check Just added after the name. Link and Reactivate are quiet icon-led actions with link and userCheck. Deactivate uses userOff with danger text, with danger fill reserved for the confirmation. Existing palette, sizing, focus and motion apply.
- **Loading, empty and errors.** Keep the states quiet and aligned beneath the header. Use the existing banner or alert and body text. The secondary local retry leaves Add teacher as the main page action.
- **Issued link and success.** Keep existing surface and control roles. Copy is the primary action within the link group, Close is secondary and the note wraps within `--content-width`. Use dummy local link values in screenshots.
- **Dialogs.** Keep the native overlay hierarchy, focus ring and effective control size. The action language and variant distinguish safe dismissal from destructive confirmation. Existing dialog content, selectable values and state feedback remain legible at mobile widths.

### Live-check items

1. On /admin as a disposable local admin, check EN and RU at 1920, 1280, 1024 and 360 px in a populated list. At 1024 inspect inline EN and second-line RU actions. Check the 72rem main container boundary on both sides.
2. On /admin as a local admin at 360 px in Russian on Linux Chromium, create a waiting teacher with a long name, email and time zone beside ordinary Active and Deactivated rows. Check actual Just added word wrapping, that the complete labels and icons fit within their badges without clipping or overlap, and that both badges fit within their tracks. Check equal status starts, email/time-zone alignment and table and document widths. Check 360 English, 320 reflow and the single-line badge treatment on desktop. Use a wide system font environment and check the rendered Android case when available.
3. On /admin as a local admin at 360 px and a wide width, check VoiceOver/Safari table name, roles, and narrow hidden headers. With keyboard, resize in each direction while Add is focused and while its dialog is open, confirm and cancel, and check return focus. Check copy feedback and focus while a standalone link moves into its follow row, both with focus still in the box and after deliberately moving it to Add teacher. Use local disposable accounts and links.
4. On /admin as a disposable local admin at 360 px in EN and RU, exercise failed sign-out, a failed row action, a failed create submission, and a held deactivation confirmation separately. Check feedback alignment and reflow, retained form values and focus after create failure, and the confirmation's busy label, disabled actions and focus while the request is held.

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- “All colours, fonts, sizes, spacing, radii and shadows are tokens” and “pages in `frontend/src/pages/` import no CSS and set no `className`”. [project-rules.md § Base rules](../../../.agents/design/project-rules.md#base-rules)
- “one primary per group” and “only for the destructive confirmation inside a dialog” for danger fill. [design-code.md § Button roles](../../../.agents/design/design-code.md#button-roles)
- “Header cells stay `th` with `scope="col"`” and “the issued-link box sits in its own row directly after the teacher's row”. [design-code.md § Data table](../../../.agents/design/design-code.md#data-table)
- “Icon” plus word and “no wrapping” is the base badge style. Apply the approved exception only to narrow /admin table rows. [design-code.md § Badge](../../../.agents/design/design-code.md#badge)
- “Text and forms sit inside `--content-width`.” [frontend-design-copy.md § Line length](../../../.agents/design/frontend-design-copy.md#line-length)
- Compare alignment and density across rows and states. [visual-criteria.md § Alignment and Density](../../../.agents/design/visual-criteria.md#5-alignment)

### Shot list

Use desktop Chromium at 1280×800 in EN, on /admin with a disposable local admin. Follow `.agents/zshots.md`. The full screens are the before populated card-list baseline, the after mixed-status table to compare column hierarchy, the pinned row and issued link to compare grouping, and the empty page to compare the zero count and page action. Take crops of list error/retry (recovery hierarchy), held loading (quiet feedback), a busy row (width stability), copied/manual feedback (readability and focus), standalone link with reload error (order and cap), and add and deactivate dialogs (action hierarchy and focus). Also crop failed sign-out and failed row action separately (feedback alignment), a failed create submission (error placement and form values), and a held deactivation confirmation (busy label and disabled actions). The live checks cover responsive and keyboard transitions.
