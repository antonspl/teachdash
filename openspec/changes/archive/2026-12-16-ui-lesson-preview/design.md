# Design

## Context

See proposal.md for the motivation and the decisions (D1-D24 and Q1, decided by the orchestrator in the unattended run and the main agent on the engineer's delegation). On `main` the frontend has the student lesson page (`pages/StudentLessonPage.tsx`, #135), the registry (`items/registry.ts`, #119) with the entries `theory` and `gap-fill`, and the lesson page (`pages/LessonPage.tsx`) whose outline head holds "Rename" (#386, `ui/BuilderHeader`). There is no single-lesson teacher GET; the lesson page reads the course, the lesson list and the parts with `Promise.allSettled` and one items request per part.

Backend contract (done; nothing to change): `getCourse`, `listLessons`, `listParts` and `listItems` per part return unpaginated arrays in `position` order (parts at most 20, items at most 50 per part); an item is `{id, type, title, payload}`; a 404 is problem+json; a 401 is handled in `api/client`.

## Goals / Non-Goals

- Goals: the preview route and page; the "Preview" link in the outline head with the leave guard and the way back; a shared `LessonItemView`; `en` and `ru`; 360 px.
- Non-goals: an answer frame, Send or a check; the share-link preview (#378); a shuffle seed; a per-page `document.title` (D10; the page pins no `document.title` in a scenario, WCAG 2.4.2 is a later fix); a backend change; edits to `.agents/design/` (D18).

## Decisions

1. **Shared `LessonItemView`.** The body of `StudentLessonPage.renderItem` (the registry entry lookup, `ItemBoundary` with its reset keys, `LessonItem`, the unsupported line) is extracted into `LessonItemView` in `src/ui/`. The student page passes the answer frame as a render prop (or mode) around the `View`; the preview passes none. The student DOM is unchanged, which the existing `StudentLessonPage` tests and R3 scenarios of `web-student-content` prove, so no `web-student-content` requirement is modified. Reason: one reading body for #135, #136 and #378, and the smallest refactor that keeps the student page as it is.
2. **A bare `View`.** The preview mounts `entry.View` with `content = entry.project(payload)`, `lang` and no `onAnswer` (`registry.ts`: without `onAnswer` a View keeps its own state and sends nothing). `AnswerFrame` is not mounted, so there is no `form`, no Send, no result and no live region. `project(payload)` runs inside the boundary child, so a throwing `project` is the same muted line as a throwing `View` (R22-S7).
3. **Own loader hook.** `useLessonPreview(courseId, lessonId)` in `pages/` reads the course, the lesson list, the parts and one items request per part (D8). The first three are read together as the lesson page does (`Promise.allSettled`): a 404 of any is not-found; a failure of the lessons or the parts other than 404 is a page load failure; a failure of the course alone other than 404 is tolerated (D16: the lesson shows, the parent line reads the generic course name `tree.course`, the content language falls back to the UI language and the content carries no `lang` of its own); a 401 goes to the session-ended flow of `api/client`. The items requests are per part, each with its own loading, error and retry; a 404 of one part's items re-reads the parts list as the lesson page does (R1-S38, D17): the lesson gone is not-found, else that part is dropped. `useItems` is editor-specific (rows, selection, drafts) and is not reused. The lesson title comes from the lesson list; a lesson missing from it is not found.
4. **A link in the Button look.** A new `src/ui` component (`ButtonLink`) renders a react-router `Link` with the classes of `Button.module.css` (quiet role, icon and word, `--control-height`, the hover fill under `@media (hover: hover)`, the global focus ring). No new token, radius, shadow or dependency. It is a link and not a `button` that calls `navigate`, so Cmd, Ctrl and middle clicks open a new tab (checklist: `<a>` for navigation).
5. **The leave guard.** The link's click handler uses the lesson page's `leaveItem(proceed, opener)` for a plain click (`ui/LeaveGuard.tsx` `isPlainClick`): it calls `preventDefault` and asks "Discard changes?" when there are unsaved changes, a draft or a Save in flight, and navigates in `proceed`; with nothing to discard it still navigates through the router. A modified click is not intercepted. "Keep editing" returns focus to the opener, the link. The dialog and its copy are unchanged.
6. **Route and guard.** `App.tsx` gets `/teacher/courses/:courseId/lessons/:lessonId/preview` next to the lesson route, inside `<AppFrame>` and `<RequireRole role="TEACHER">`; the rail item "Courses" stays current.
7. **Page title and focus.** The `h1` is the router-state title when it is a non-empty string, else the lesson title, else "Lesson" while loading (as web-student-content R3-S7); a router-state title that is not a non-empty string is ignored; the back label and the parent line use the lesson page's own rule (the loaded value first, the router state only while the request is unanswered, else "Lesson" and `tree.course`); `Title` has `tabIndex={-1}` and a link move focuses it (web-client R36-S9); a first load moves no focus.
8. **Content language.** `lang` is the course's `targetLanguage`, else its `instructionLanguage` (as `LessonPage` and `StudentLessonPage`); when the course read failed (D16) the `View` receives the UI language and the content wrapper carries no `lang` attribute of its own; the code names no language (constitution section 9). Part and item titles carry the UI language, as on the student page.
9. **No new dependency; no migration.** Nothing under `backend/` changes and no Flyway migration is added. No constitution section other than 3 (architecture: frontend only), 8 (the teacher's own lessons are read through teacher endpoints, which are scoped by teacher), 9 and 10 (no third-party host) applies.

## Existing tests this change edits

No assertion is dropped and no THEN of a scenario that stays true is weakened; the only edit is one more Tab (or one more expected stop) where a test tabs from "Rename". A fresh `reviewer` checks the test diff against the scenarios after the last slice.

Tests are named by their titles, not by line numbers.

- `frontend/e2e/items.spec.ts` "[web-content-items/R14-S1] The first link is the first stop of the part list and shows only while focused" and `frontend/e2e/itemDraft.spec.ts` "[web-content-items/R14-S9] The links serve a draft": the tab from "Rename" reaches "Preview" before the first skip link; the test presses one more Tab. The comment of `items.spec.ts` that says "the order is the one of R1-S27" stays true.
- `frontend/e2e/lessonMarks.spec.ts` "[web-content-structure/R20-S24] Keyboard order with "Add lesson" and "Rename"" (D14): the three runs get "Preview: Greetings" right after "Rename: Greetings" (one more Tab or expected stop at 80rem, 1024 px and 360 px); the other assertions stay. `frontend/e2e/itemsPhone.spec.ts` was checked: its tab-order test (R3-S3, "Back, Delete, Up, Down") does not tab from "Rename" and does not change.
- `frontend/src/pages/LessonPage.test.tsx` "[web-content-items/R14-S1] The first link is the first stop of the part list, before the first part head" and "[web-content-items/R14-S9] The links serve a draft", and any tab-order assertion of R1-S27 or R9-S15 in `frontend/e2e/partsPhone.spec.ts` ("[web-content-structure/R9-S15] The lesson page works by keyboard in Russian and fits at 200% zoom"), `frontend/e2e/russianFit.spec.ts` (the two "[web-content-items/R1-S27]" tests that walk the Russian page by keyboard) and `frontend/src/ruPages.test.tsx` ("[web-content-structure/R9-S15] The lesson page reads in Russian"): the same one more stop wherever the test walks from "Rename". The implementer lists each changed test and what changed in the slice report.
- Tests of `web-content-structure` R20-S14 ("[web-content-structure/R20-S14] "Rename" waits for the page, keeps its row ..." in `LessonPageActions.test.tsx` and `e2e/lessonMarks.spec.ts`) say "no `Rename` while loading, on error and on not-found" and stay true when "Preview" is added to the wording of the assertion: they are checked, and a changed line is named in the slice report.
- Found in the code phase (D23), the same one-more-Tab edit because they walk from "Rename": `frontend/e2e/items.spec.ts` "[web-content-items/R14-S2] Enter on the first link focuses..." (one more Tab), "[web-content-items/R14-S6] No skip link without an editor head to go to" (the walk is 13 steps instead of 12) and "[web-content-items/R14-S7] The links stay while the selected item is gone" (one more Tab at both places that tab from "Rename"). No assertion or THEN is dropped; the fresh test-diff `reviewer` checks them (task 4.2).
- `frontend/src/pages/StudentLessonPage.test.tsx`: none changes; it is the proof that the extraction leaves the student DOM as it was.
- `frontend/src/i18n/busyLabels.test.ts` and the `copyRules` tests: they read the new keys and the new `ru` strings; a rule they enforce that the new strings break is fixed in the strings, not in the test.

## Stale design-source lines

`.agents/design/index.md` (Precedence) asks for a same-PR edit of a design source that a change contradicts, and says that sentence "counts as a requested change". This PR does NOT edit `.agents/design/`: the run's standing engineer decision says stale design lines are only listed for the engineer (D18, logged under "Engineer must look"). No task edits `.agents/design/`. The lines are listed in the PR block "Decisions to check":

- `design-code.md:358` (Components, Builder): "'Rename' and 'Preview' quiet buttons (icon + word)". "Preview" is a link in the quiet button look (D4). It would need: "'Rename' (a quiet button) and 'Preview' (a link in the quiet button look), icon + word".
- `design-code.md:396` (Copy and languages, Russian): "action buttons are verbs in the infinitive ... The exception: «Отмена», «Новое приглашение» and «Ссылка для сброса пароля» are named by a noun". The change follows the rule («Посмотреть», D5), so this line needs no edit; only if the engineer picks «Предпросмотр» for the link, that word would be added to the noun exceptions.
- `design-code.md:442` (Redesign plan): "The builder, student home, lesson and homework are not built (#115-#120, #134-#136, #56, #126)". It would need #136 dropped from that list, as the preview is built here.

## UI design

### Screens touched

- The new preview page `/teacher/courses/<courseId>/lessons/<lessonId>/preview`: back link or title bar, `h1`, one notice, parts and items through their `View`, and the page states.
- The lesson page `/teacher/courses/<courseId>/lessons/<lessonId>`: the outline head's row gains the "Preview" link beside "Rename"; the existing "Discard changes?" dialog opens from it. No other change.
- No new dialog; no change to the rail or the tab bar.

### Layout (desktop and 360 px)

The preview page is the student lesson page's layout (D1): `Page layout="lesson"`, a white reading area, a centred `--reading-width` (40rem) column, `--text-reading` on `--line-height-reading`. From 64rem a `BackLink` "Back: <lesson>" stands above the `h1`; below 64rem the title bar holds the back button, the muted course line and the `h1`. Order in the column: back link, `h1`, notice, parts (`--space-section` apart), items (`--space-block` apart). No tree, side panel or progress. The lesson page's head row is the existing `.actions` row (flex, wrap, `--space-button-gap`): "Rename", then "Preview".

```
 wide (1280)                                narrow (360)
+------+-----------------------------+    +--------------------------+
| rail |        Back: Present Simple  |    | <  English B1            |
|      |        Present Simple       |    |    Present Simple        |
|      |        (i) Preview: this is |    +--------------------------+
|      |        how students see the |    | (i) Preview: this is how |
|      |        lesson. What you ... |    | students see the lesson. |
|      |        Warm-up              |    | What you enter ...       |
|      |        Hello                |    | Warm-up                  |
|      |        Say hello.           |    | Hello                    |
|      |        Practice             |    | Say hello.               |
|      |        I have a [Gap 1__].  |    | Practice                 |
+------+-----------------------------+    | I have a [Gap 1__].      |
                                           | tab bar                  |
 lesson page head (80rem)                  +--------------------------+
   Present Simple
   [pencil Rename] [eye Preview]
```

At 360 px the gutters are `--space-group`, the notice wraps with its text, the inputs wrap with the text, and the last element clears the tab bar as on the student page. The head row wraps when the two labels do not fit (Russian), never clipping or truncating.

### States per screen (empty, error, loading, disabled, success)

- Loading: the `h1` (the state title, else "Lesson") with the notice and "Loading…" under it, no skeleton, no part.
- Load error: the `h1`, the notice and `ErrorWithRetry` "The parts could not be loaded." with a secondary "Try again"; a pending retry keeps its label, is `aria-disabled` and keeps focus; success focuses the `h1`.
- Course request failed other than 404 (D16): the lesson shows as loaded, no alert; the phone parent line reads "Course"; the `View` gets the UI language and the content has no `lang` of its own.
- Direct load, before the lesson list and the course answer: the `h1` "Lesson", the phone back button "Back: Lesson" and the parent line "Course"; a router-state title that is not a non-empty string is ignored.
- Not found (404, or the lesson missing from the list): the `h1` "Lesson", a danger `StatusMessage` with `parts.lessonNotFound` and a `TextLink` "Go to the course"; no notice, no part; the back link stays on wide screens.
- Empty lesson: "This lesson has no content yet."; empty part: its `h2` and "Nothing in this part yet."
- Part loading or failed: the part's `h2` with "Loading…", or `ErrorWithRetry` "The items could not be loaded." with its own "Try again"; a pending part retry keeps its label, is `aria-disabled` and keeps focus; a successful one focuses that part's `h2` (D15). A 404 of a part's items re-reads the parts list: the part is dropped, or the page is not-found when the lesson is gone (D17).
- Unregistered type or a throwing `project` or `View`: the `h3` and the muted line "This item cannot be shown yet."
- Typing: the inputs take text; nothing else changes; there is no disabled, busy or success state of the page (no Send).
- The "Preview" link: default, hover (hover-capable devices), focus ring; no disabled state; absent while the page loads, on error and on not-found.

### Copy (i18n keys and text)

New keys in `en` and `ru`; neutral tone, sentence case, no apologies. Every other string is an existing key reused: `studentLesson.empty`, `studentLesson.partEmpty`, `studentLesson.unsupported`, `parts.loadFailed`, `parts.lessonNotFound`, `parts.toCourse`, `parts.pageTitleFallback`, `items.loadFailed`, `ui.loading`, `ui.tryAgain` and `titleBar.back`.

| Key | en | ru |
|---|---|---|
| `lessonPreview.action` | Preview | Посмотреть |
| `lessonPreview.actionFor` | Preview: {{title}} | Посмотреть: {{title}} |
| `lessonPreview.back` | Back: {{lesson}} | Назад: {{lesson}} |
| `lessonPreview.notice` | Preview: this is how students see the lesson. What you enter here is not saved or sent. | Предпросмотр: так урок видят ученики. Всё, что вы вводите здесь, не сохраняется и не отправляется. |

The accessible name starts with the visible word (WCAG 2.5.3) and ends with the object, as "Rename: Greetings" does.

### A11y (focus order, keyboard, aria-*)

- Tab order on the lesson page: the tree, "Rename", "Preview", the skip link "Go to the item editor", the part list (R21-S3). On the preview page: the back link (wide) or the back button (narrow), then the content's controls in order.
- "Preview" is an `a` with `href`; Enter follows it; the icon has `aria-hidden="true"`; the name is "Preview: <title>".
- After a successful per-part "Try again" the pressed button is gone: focus goes to that part's `h2` (`tabindex="-1"`), never to `<body>` (D15). When the part is then gone from the re-read parts list, focus goes to the page `h1` (D20). A part retry answered 404 while the re-read list still holds the part leaves the part failed with no focus move; its "Try again" keeps focus (D21).
- A link move focuses the destination `h1` (`tabIndex={-1}`); a first load and a reload move no focus. A dialog that closes returns focus to the opener ("Keep editing" to "Preview").
- The notice is `role="status"` inside the one `main`; the failure banners are `role="alert"`; the heading levels are `h1`, `h2`, `h3`, with theory headings from `h4`, as the student page.
- Content blocks carry the course `lang`; the UI text carries the UI language.

### Components and tokens (reused or new)

- Reused: `Page layout="lesson"`, `BackLink`, `TitleBar`, `StatusMessage`, `ErrorWithRetry`, `TextLink`, `Section`, `LessonItem`, `ItemBoundary`, `Text`, the existing discard dialog and `LeaveGuard`.
- New: `ButtonLink` in `src/ui` (a link in the Button look; its CSS reuses the classes of `Button.module.css`); `LessonItemView` in `src/ui` (the extraction, D3); the page `LessonPreviewPage` and its loader hook.
- New tokens, radii, shadows and dependencies: none. Tokens in play: `--control-height`, `--space-button-gap`, `--space-group`, `--space-section`, `--space-block`, `--reading-width`, `--text-reading`, `--line-height-reading`, `--text-title`, `--text-large`, `--text-base`, `--color-surface`, `--color-surface-sunken`, `--color-text`, `--color-accent`, `--color-neutral-background` and `--color-neutral-text`, `--radius`, `--icon-size`.

### Visual plan per screen and state

- Lesson page head (modified), ready, desktop and phone: primary the `h1` (`--text-title`); secondary the quiet buttons "Rename" and "Preview" (`--text-base`, 600, `--color-text`, icons at `--icon-size`); the existing `.actions` row, "Preview" after "Rename", both `--control-height`, icon-led padding as "Rename"; hover `--color-surface-sunken` on hover-capable devices; the global focus ring; density as today plus one control. While the page loads the row is kept empty (R20-S14).
- Preview page, ready, desktop: primary the lesson content (`--text-reading`); secondary the `h1` (`--text-title`) and the part `h2` (`--text-large`); tertiary the back link (`--text-base`, accent) and the notice (neutral fill, `--text-base`, `--space-group` padding, `--radius`, no shadow). Density as the student page plus the one notice.
- Preview page, ready, phone 360: the title bar with the back icon button (name "Back: <lesson>"), the muted parent line (course title, `--text-small`) and the `h1` (`--text-large`, wraps, no ellipsis); then the notice and the parts; gutters `--space-group`; clearance above the tab bar.
- Loading: the `h1`, the notice and the muted "Loading…" line. Load error: the `h1`, the notice and the danger banner with the secondary "Try again". Not found: the `h1` "Lesson", the danger message and the link, no notice. Empty lesson or part: the muted `--text-base` line, no box and no button. Item states: the `h3` and the muted line. Typing: no visual change beyond the inputs.
- The discard dialog from "Preview": the existing dialog (`--dialog-width`, `--shadow-overlay`), "Keep editing" first and focused, the danger "Discard changes" second, stacked on phones; no new copy.

### Live-check items

Each item names route, account and state; none is a shot (phone, `ru` and browser behaviour are never shot).

1. `/teacher/courses/<c>/lessons/<l>`, teacher, `ru`, 360 and 320 px: the head row «Переименовать» and «Посмотреть» wraps or fits; the content below does not jump when the buttons appear.
2. `/teacher/courses/<c>/lessons/<l>/preview`, teacher, `ru`, 360 and 320 px: the title bar (back, parent line, wrapping `h1`), the notice wrap, a 200-character lesson title and a 100-character part title, a gap-fill of 25 gaps; a focused gap is not hidden by the tab bar.
3. Same route, `en` and `ru`, 1280 and 1920 px: the white reading area, the notice and the back link; `ru` desktop is not shot.
4. Cmd or Ctrl click and middle click on "Preview" with unsaved changes in the editor: a new tab opens with the saved version, no dialog, the first tab keeps its edits.
5. A plain click on "Preview" with unsaved changes at 1280 px, `ru`: the discard dialog with its `ru` copy; "Keep editing" returns focus to "Preview" (the stacked phone buttons are not reachable from "Preview": below 64rem the link is only in the outline view, which has no unsaved changes, R8-S26, R8-S28).
6. The preview URL opened directly and by reload, teacher: the `h1` "Lesson" and then the title; a first load does not move focus, a link click does.
7. Slow and partly failing requests (parts answered, one part's items fail): the per-part loading and "Try again".
8. A student, an admin and a teacher whose session ended on the page open the preview URL: the redirect and the "session ended" message.
9. A theory item with Markdown and a KaTeX formula, a very long word and a wide table, at 360 px in the preview: no horizontal scroll.
10. Safari/WebKit keyboard pass: the tab order "Rename", "Preview", the skip link; the ring on the link is whole and not clipped by the head row.
11. Lesson page, teacher, `en`, 1280 px: hover on "Preview" shows the sunken fill like "Rename", the pointer is the link pointer, and the ring does not appear on hover.

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins. Quotes are shortened; `file#Heading` as `.agents/design/index.md` names them.

- design-code.md#Direction: "One accent, petrol `#155770`, used rarely, for actions and place, never for status ... Everything else is text colour, muted text and neutral fills." / "Status is never colour alone: success, neutral and danger always carry an icon and a word." / "Dark mode is out of scope."
- design-code.md#Space and shape: "One radius, one border width, one focus ring. A box is a surface fill plus a divider ... Shadow only on overlays: dialog, tooltip, menu, picker." / "Buttons never touch fields, cards or each other (`--space-button-gap` between buttons ...)." / "Disabled = `--opacity-disabled`, `cursor: not-allowed` and the native `disabled` attribute."
- design-code.md#States: "Focus: `:focus-visible` shows a `--border-width-strong` outline in `--color-focus-ring` at `--focus-offset` ... `outline: none` is never used." / "Hover is applied only under `@media (hover: hover)`." / "Page loading is the text "Loading…" in the page body, with the layout space kept: no spinner or skeleton." / "Empty: text that says what is missing and, where there is one, a `src/ui/` action; no image assets." / "Error: ... A form-level error is a banner." / the focus-keeping pending retry: "`aria-disabled="true"` and no native `disabled`, so focus stays on it".
- design-code.md#Buttons, icons and tooltips/Button roles: "Quiet: transparent, text colour, hover fill." / "Create and page-level quiet actions are icon + word in text colour." / "Height `--control-height`, padding `0 var(--space-group)`, weight 600, `--space-inline` between icon and word."
- design-code.md#Buttons, icons and tooltips/Icons: "`eye` is 'Preview as student'"; "`chev-left` is the back button"; icons carry `aria-hidden="true"`; no emoji.
- design-code.md#Buttons, icons and tooltips/Tooltips and icon-only buttons: "At 360 px, use an icon-only button only for close, chevrons, back, pager, play, pause, menu ... Other buttons show their label." / the aria-label is the visible text plus the object (WCAG 2.5.3).
- design-code.md#Components/Banner: "A block with the tone's fill and text, padding `--space-group`, `--radius`, icon at `--icon-size` and text side by side, no shadow. Error banners are `role="alert"`; success and neutral banners are `role="status"`."
- design-code.md#Components/Builder: "Outline head: the lesson title ... and "Rename" and "Preview" quiet buttons (icon + word)." / "Focus: ... a view change focuses the new view's heading unless a rule names another target."
- design-code.md#Components/Lesson and homework (student): "The text column is `--reading-width`, centred in a white reading area, `--text-reading` on `--line-height-reading`; headings `--text-large`".
- design-code.md#Layout and screens: "Wide is `64rem` and up (rail); narrow is below (tab bar, title bar)." / "At 360 every page fits without horizontal scroll." / "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping ... not by truncating."
- design-code.md#Copy and languages: "UI copy is neutral, sentence case, second person, no apologies." / Russian: formal «вы» lower case, "action buttons are verbs in the infinitive ... The exception: «Отмена», «Новое приглашение» and «Ссылка для сброса пароля» are named by a noun." / "No «пожалуйста»", always ё, «…» for the ellipsis, "text wraps and is never truncated".
- design-code.md#Accessibility: "Focus after actions ... a view change focuses the new view's heading (h1, `tabindex="-1"`)" / "When the pressed control disappears, focus moves to a named target, never to `<body>`." / "Content blocks in a lesson carry the course's `lang`; the UI carries the UI language." / "A dialog that closes returns focus to the element that opened it."
- project-rules.md: C3 "Tokens only. Reuse an existing token first"; C7 "Native elements first ... Never add key handlers to a `<button>`"; C9 touch floor 24 px with `--control-height` controls; C10 "Copy is neutral, in the second person, with no apologies. A message says what happened and how to fix it."; C14 "Empty states are text plus a `src/ui/` action. No image assets."; base rules: pages import no CSS and set no `className`; UI copy through i18n.
- checklist.md#Accessibility: "`<button>` for actions, `<a>`/`<Link>` for navigation"; #Navigation & State: "Links use `<a>`/`<Link>` (Cmd/Ctrl+click, middle-click support)"; #Forms: "Warn before navigation with unsaved changes"; #Anti-patterns: "Inline `onClick` navigation without `<a>`".
- visual-criteria.md#1 Hierarchy to #7: "one clearly primary element per screen"; "Do empty, loading and error states keep the layout steady, with no jumps?"; "no decoration with no meaning".
- frontend-design-copy.md#Writing in the interface: "Let each piece of text do exactly one job." / "An action keeps the same name through the whole flow."
- accessibility.md#Operable: "Prefer native interactive elements"; #Focus not obscured (2.4.11): a sticky bar must not cover a focused element (the phone tab bar, `scroll-padding-bottom`); #Target size: 24 px floor; #Page language (3.1.1, 3.1.2).

### Shot list

Desktop 1280x800, `en`, teacher; only these shots (no phone, no `ru`); each with its reason.

Full screens (4):

1. F1 Preview page, ready: lesson "Present Simple" with the parts "Warm-up" (a theory item with a Markdown heading) and "Practice" (a gap-fill with two typed gaps), back link, notice. Reason: the main new screen.
2. F2 Lesson page, outline head with "Rename" and "Preview", an item selected. Reason: the modified screen, the placement of the new link beside "Rename" and its relation to the `h1`.
3. F3 Preview page, item edge states: a part with no items, a part with an unregistered-type item and an item whose `View` throws, then a normal item. Reason: the fallback line and the empty-part line in context.
4. F4 Preview page, empty lesson (back link, `h1`, notice, empty line). Reason: the only state with no part sections; the notice stands alone.

Element crops (each one state of a changed component):

- C0 BEFORE: the outline head row of the lesson page on `main` ("Rename" alone). Reason: the look changes.
- C1 head row after, default; C2 head row with "Preview" keyboard-focused. Reason: the ring on the link in the button look.
- C3 Preview page, loading (`h1`, notice, "Loading…"). C4 load error with "Try again". C5 not found (`h1`, danger message, "Go to the course"). C6 one part with items failed to load (per-part retry). C7 the discard dialog opened from "Preview" (focus on "Keep editing"). C8 one part loading (its `h2` with "Loading…" under it, the other parts shown). Reason: each is a state the page can be in.
- C9 head row with "Preview" hovered. Reason: the hover state named in "States per screen", seen and not only read by computed style. C10 the pending "Try again" (dimmed label, `aria-disabled`, ring kept) on the page load error; the per-part retry uses the same `ErrorWithRetry`, so one crop. Reason: a state of the retry that is not the idle one. C11 the lesson page head row kept empty while the page loads (no "Rename", no "Preview"). Reason: the row keeps its height and shows no half-state.

## Risks / Trade-offs

- The ru 360 px head row «Переименовать» and «Посмотреть» may wrap to two lines; the kept row height is one control, so the content may move down once when the buttons appear. Not measured; live-check item 1 (D11).
- Reusing `studentLesson.*` strings couples teacher copy to student copy; "This item cannot be shown yet." reads as a future feature for a teacher with a corrupt item. Accepted for parity.
- A Cmd-click opens a second tab with the saved version while the first tab keeps unsaved changes; the notice does not say so. Accepted.
- A lesson of 20 parts is 20 items requests; a partial failure shows per part and never takes the page down.
- Only 2 of the 19 catalogue types have a registry entry; the others show the unsupported line until their entries land.
- The white reading area is the student's; the teacher cues are the rail, the back link and the notice.

## Migration Plan

None: no data, no backend, no Flyway migration.
