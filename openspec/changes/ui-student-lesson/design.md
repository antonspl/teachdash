# Design

## Context

See proposal.md for the motivation and the decisions (D1-D9, decided by the main agent on the engineer's delegation). On `main` the frontend stops at `/student/courses/:courseId` (`frontend/src/App.tsx`); the open lesson row there is a non-link `ShortLinkStatusRow` (`pages/StudentCoursePage.tsx`); `api/studentCourses.ts` reads only `id` and `title` of a course; there is no lesson or answers client. The registry (`items/registry.ts`) already types `ViewProps` (`answer?`, `onAnswer?`, `disabled?`) and `AnswerResultProps` (`marks: unknown`, `acceptedAnswers: unknown`, "typed by #135") and defaults `answerBody` to `{answer: value}`; the gap-fill `View` keeps its values in its own state (`items/gapFill/entry.tsx`) and `InlineAnswerInput` has `disabled` but no invalid state.

Backend contract (done, confirmed in code; nothing to change):

- `GET /api/student/courses/{c}/lessons/{l}`: `{id, title, parts: [{id, title, items: [{id, type, title, content}]}]}` in order; gap-fill `content` is projected (a gap is `{type: "gap"}`, no answers); one 404 problem+json `NOT_FOUND` for a closed, unknown, unassigned or removed lesson.
- `GET /api/student/courses`: `[{id, title, instructionLanguage, targetLanguage}]` (`targetLanguage` may be null).
- `GET /api/student/courses/{c}/lessons/{l}/answers`: 200 `[]` for an open lesson with no answers, else entries `{itemId, result, answer, submittedAt, itemChanged, acceptedAnswers, marks, ...}`; `marks` is one `"correct"` or `"wrong"` per gap, `acceptedAnswers` one list of strings per gap (also for a correct answer), both from the snapshot at submit (the old version when `itemChanged`); a gap-fill result is never `unchecked`.
- `PUT .../items/{i}/answer` with `{answer: [...]}`: 200 `{itemId, result, submittedAt}`; 400 `VALIDATION_FAILED` with `errors: [{field, code}]`, `answer` (`REQUIRED`, `INVALID_TYPE`, `TOO_SHORT`, `TOO_LONG`) or `answer[i]` (`REQUIRED`, `INVALID_TYPE`, `TOO_LONG` over 200 UTF-16 units, `INVALID_FORMAT`), `""` valid; one identical 404 (closed lesson, removed student, type not answerable); 409 `HOMEWORK_LOCKED`; 413 `FILE_TOO_LARGE` (the proxy cap above it may send a body that is not problem+json, so the frame reads the status first).
- The client (`api/client.ts`) throws `ApiError {status, code, fieldErrors, isProblem}`; the bundle has no `errors.*` text for `FILE_TOO_LARGE`, `HOMEWORK_LOCKED` or `NOT_FOUND`, and the frame uses its own copy for each.

## Goals / Non-Goals

- Goals: the lesson page and route; the generic answer frame that every answerable type reuses (each later type adds only its `answerBody` and `AnswerResult`); gap fill's controlled `View` and `AnswerResult`; the R2 link; `en` and `ru`; 360 px.
- Non-goals: the side panel, progress and the student tree (#697); homework, `locked` and due dates (#422); other types' answer bodies and result views; a backend change; edits to `.agents/design/`.

## Decisions

1. **Client.** `api/studentLessons.ts` holds `getLesson`, `listAnswers` and `submitAnswer` over `apiRequest`; `api/studentCourses.ts` also returns `instructionLanguage` and `targetLanguage` (`null` or a string). Reads are parsed defensively: a lesson that is not an object with a `parts` list, or an answers body that is not a list, is a load error (never an empty lesson); an item entry of an unknown shape is kept as an unregistered item, not dropped. The answers are matched to items by `itemId`; an entry whose item is not in the lesson is ignored.
2. **Page state.** One effect reads the lesson and the answers together (both must answer before the lessons show, R3-S8) and, separately, `GET /api/student/courses` for the languages and the course title; the lookup never blocks and its failure shows nothing (R3-S6). A 404 of the lesson or of the answers is the not-available state (R3-S9); another failure of the lesson is the load error with "Try again" (R3-S10); a failed answers read with a good lesson shows the lesson with the frames held (R4-S14); a 404 on the retry of that read is the not-available state, as a 404 of that read on a first open (R4-S14, R4-S9). "Reload" of R4-S11 and "Try again" run the same load again and focus the h1 afterwards. Requests are aborted on unmount and on a change of ids.
3. **Registry contract (web-content-items R7-S8).** `ViewProps` gains `errors?: Readonly<Record<number, readonly string[]>>`, the error codes of each unit by its index, as `EditorProps.errors` does by path. The `View` draws the unit messages under its text and marks the units (`aria-invalid`, `aria-describedby`); the frame maps `answer[i]` to `i` and moves focus to the first `[aria-invalid="true"]` of its form in document order. `AnswerResultProps` keeps `marks` and `acceptedAnswers` as `unknown`: each type checks its own shapes. Precedence of a 400 (R4-S10, R4-S11, R4-S16, R4-S17): an `answer` code wins, whatever else the body holds (the "This item changed" banner and "Reload", no unit marks); otherwise unit marks and messages only for an `answer[i]` with `i` below the current gap count; a 400 left with nothing to show, an `answer[i]` at or past the gap count or no `errors` list, gets the generic "could not be sent" banner. Typed answers are kept in every case.
4. **The answer frame** (new component in `src/ui/`, with the page passing the entry, content, `lang`, the stored entry and the send and re-read functions). It owns the typed value, the busy flag, the banner, the unit errors, the stored entry shown and the live status; `onSubmit` is the one place a send starts and is guarded by a ref, so a second submit in flight is ignored (`useSubmit`'s `inFlight` pattern); the button is natively disabled while busy and Enter in a gap submits natively (R4-S5, R4-S6); a 404 on send re-reads the lesson, and a re-read that fails with anything but 404 gives the "could not be sent" banner with the typed answers kept and focus on "Send" (R4-S12). A held frame (answers read failed) has its "Send" natively `disabled`: no pending retry keeps focus on it, so the exception of design-code "States / Disabled" does not apply (R4-S14). After a 200 it reads the answers again and replaces the stored entry, result, marks, right answers and note together; busy lasts until that read has answered (R4-S5, R4-S9). The frame never reads `locked`.
5. **Focus.** At submit the frame records `document.activeElement` if it is inside the form; when the request ends it focuses that control, else "Send", never `<body>`, and does nothing when the student moved focus to another control meanwhile; Safari gives a clicked button no focus, so the record is taken at submit, not at the click. A 400 with unit errors focuses the first invalid input instead; a banner leaves focus on "Send".
6. **Live status.** One always-rendered `LiveStatus` per answerable item; it is cleared and then written with the result word after the re-read, so an identical result is announced again (accessibility-patterns, live regions). Field messages carry no `role="alert"`; banners do.
7. **Item boundary.** An error boundary (`src/ui/ItemBoundary`) wraps each item's `View` and, separately, each `AnswerResult`; it resets on a change of the item id or content and logs nothing (constitution section 5: no student text in logs). A throwing `View` shows the "cannot be shown yet" line under the item's title; a throwing `AnswerResult` drops only the per-unit result.
8. **Controlled gap-fill `View` (R4-S2).** With `onAnswer` the inputs show `answer` fitted to the gap count and keep no state of their own; a change calls `onAnswer` with the whole fitted array. With `answer` missing or of another length the `View` reports the fitted array once on mount and again when the gap count changes, because the generic frame cannot know the gap count for a send with nothing typed. Without `onAnswer` it is the preview of R11 unchanged. The body is the default `{answer: value}`; no `answerBody`.
9. **Gap-fill `AnswerResult` (R5-S2..S4).** It checks, over the current content, that `marks`, `acceptedAnswers` and `answer` are arrays of the gap count and that each element has the right type (`"correct"` or `"wrong"`, an array of strings, a string); otherwise it renders `null`. The right answers are joined with `Intl.ListFormat(lang, {type: "disjunction"})` inside a `lang` span; a `RangeError` for a malformed `lang` falls back to the UI language.
10. **Content language.** `lang` is the course's `targetLanguage`, else its `instructionLanguage`, else the UI language (R3-S5, R3-S6). Code does not name a language (constitution section 9).
11. **R2 link.** `ShortLinkStatusRow` gets a link variant (`to`, `state`): the name in accent at weight 600 underlined, the word "Open" inside the link, muted at regular weight; the link passes `state: {title, courseTitle}`. Closed rows are unchanged.
12. **No new dependency.** `Intl.ListFormat` is a browser built-in; the error boundary is a small class component. No new design token (see "Components and tokens").

## Risks / Trade-offs

- Silent overwrite: if the answers read failed and the frames stayed live, a blank send would replace a stored correct answer (a new submit replaces the old). The frames are held (R4-S14).
- An identical second result gives no announcement from a visible-text region: the status is cleared before it is written (R4-S7).
- Stale marks: showing the new `result` with the old `marks` would disagree; the old block stays, `aria-busy`, until the re-read returns (R4-S5, R4-S8).
- A teacher edits the item while the page is open: the next send is a 400 at `answer`; the banner says "Reload" (R4-S11); typed answers of the item are lost on Reload (accepted: the content they answered changed).
- A 404 on send is ambiguous (closed lesson, removed student, type not answerable): the lesson is read again and decides (R4-S12); the typed answers of a closed lesson are lost (accepted).
- Enter in a gap sends the exercise; a half-filled send replaces the stored answer. Accepted: the native form keeps the keyboard path (decision Q12); the result shows what was sent.
- A `View` or `AnswerResult` that throws on bad content: the boundary of decision 7 (R3-S4).
- Known limit (D8): the markdown headings of an untitled theory item start at h4 (`TheoryView` fixes `headingLevel={4}`), so under an h2 part heading the outline jumps to h4. No issue filed.
- An unknown `result` string in an answers entry shows no result line (never throws); the backend sends only the three values.
- `locked` and `previous` of an answers entry are not read; the answers read of #135 does not depend on them.

## Migration Plan

No Flyway migration: frontend only. Nothing is stored by this change.

## Existing tests this change edits

No assertion is dropped and no THEN of a scenario that stays true is weakened; the reworded scenarios are the ones D2 and the R2 change name. A fresh `reviewer` checks the test diff against the scenarios after the last slice.

- `frontend/src/items/registry.test.tsx` (R7-S8): the exact `View` props type gains `errors`.
- `frontend/src/items/gapFill/entry.test.tsx` (R9-S3): the last assertion "no `answerBody`, no `AnswerResult`" becomes "no `answerBody`, an `AnswerResult`" (line 89-90 today).
- The R7-S7 and R11-S1 tests that list the props the preview does not receive: `errors` is added to the list.
- `frontend/src/pages/StudentCoursePage.test.tsx` and `frontend/e2e/studentCourses.spec.ts` (R2-S1, R2-S2): an open row is a link, one tab stop, and the accessible name is "Greetings Open"; the closed row assertions stay.
- `frontend/src/i18n/busyLabels.test.ts`: the list of busy-label keys gains `studentLesson.sending`.

## Stale design-source lines

`.agents/design/index.md` (Precedence) asks for a same-PR edit when the change contradicts a design source; the change's spec outranks `design-code.md`, and AGENTS.md says not to edit `.agents/design/` unless the task requires it. Nothing under `.agents/design/` is edited here (D1); the lines are listed for the engineer in the PR block "Decisions to check", with the proposed wording:

- `design-code.md:324` (Short link list): "a lesson row is a plain non-link row in regular weight (the open row is not a link until #135)". Proposed: "an open lesson row is a link in the same style as a course link, with the word 'Open' inside it in muted regular weight; a closed lesson has a `lock` icon, muted text and 'Closed' and is not a link".
- `design-code.md:355` (Lesson and homework, student, first bullet): "#135 uses the tree from #116/#117 and covers only the lesson panel". Proposed: "#135 builds the reading column only; the lesson panel with the student tree is #697".
- `design-code.md:357` (Side panel paragraph): the panel beside the text and the progress and what's next. Proposed: add "deferred to #697 (lesson panel) and to the homework issues (homework panel)".
- `design-code.md:359` (Homework: "Result lines are icon + word: right (success), not quite (danger), waiting for the teacher (neutral)"). Proposed: "Correct (success), Not correct (danger), Waiting for the teacher (neutral)", the words of #135 (D3, neutral tone of #102).
- `design-code.md:419-420` (Deferred): "The right answer after a wrong pick, blank answers on send, the transcript: #126, #135" and "The homework concept and due dates: #56, #135". Proposed: gap fill's right answer after a wrong gap and blank answers on send are built in #135; the transcript stays with #126; homework and due dates stay with #56 and #422.
- `design-code.md:456` (Redesign plan, small review items): "the checked result shown three times" is resolved in #135 by showing the item result once (D3); the "lesson and homework page title inconsistency" is read as "both pages use the item's own title as the h1 and the same title bar" (the researcher could not confirm it).
- `design-code.md:15` (Direction, No dead space): "a text page has a text column and a side panel". Proposed: "a text page has a text column; the side panel of the lesson page is #697".
- `design-code.md:368` (Layout and screens): "a text page is a text column plus a side panel". Proposed: "a text page is a text column; the lesson page has no side panel until #697".
- `design-code.md:428` (Redesign plan): "The builder, student home, lesson and homework are not built (#115-#120, #134-#136, #56, #126)". Proposed: drop #134 and #135 from that list, as the student home and the lesson page are built.
- `product-brief.md:42-43` ("student course and lesson views (#134, #135)" planned; "only gap fill is scheduled so far, #120, #135"). Proposed: the student lesson view and gap fill's student side built in #135.

## UI design

### Screens touched

- The new lesson page `/student/courses/<courseId>/lessons/<lessonId>`: back link, title, parts, items (theory and gap fill through their `View`), the answer frame and the result block of a gap-fill item, and the page states (loading, not available, load error, empty lesson, empty part, answers read failed).
- The course page `/student/courses/<courseId>`: the open lesson row becomes a link; the closed row is unchanged.
- No dialog; no change to the rail or the tab bar.

### Layout (desktop and 360 px)

One text column, `--reading-width` (40rem), centred in a white reading area (`--color-surface`) that fills the main container beside the rail, at every width; no side panel and no tree (D1). `--text-reading` on `--line-height-reading`. At 64rem and wider a `TextLink` "Back: {course}" at `--text-base` sits above the h1; below 64rem the phone title bar (on `--color-rail`) holds the back button, the course title as the muted parent line and the lesson title at `--text-large`, and the white area follows it with `--space-block` by `--space-group` padding. At 360 "Send" is full width and the result rows wrap; at 1280 "Send" is start-aligned at its natural width. At 1920 the white space around the column stays (design-code Direction).

```
 wide (1280)                                  narrow (360)
+------+-------------------------------+    +--------------------------+
| rail |            Back: English B1    |    | <  English B1            |
|      |            Greetings           |    |    Greetings             |
|      |            Warm-up             |    +--------------------------+
|      |            Hello               |    | Warm-up                  |
|      |            Say hello.          |    | Hello                    |
|      |            Colours             |    | Say hello.               |
|      |            I have a [Gap 1__]. |    | Colours                  |
|      |            [ Send ]            |    | I have a [Gap 1__].      |
|      |            (x) Not correct     |    | [        Send          ] |
|      |            1 (x) Gap 1 cat     |    | (x) Not correct          |
|      |              Right answer: ... |    | 1 (x) Gap 1 cat          |
+------+-------------------------------+    | tab bar                  |
                                              +--------------------------+
```

Order in an answerable item: title (h3), the `View` (text with inputs), the unit messages, the banner, the send row, the result block (the note, the item result, the per-gap list). Gaps inside an item `--space-group`; items in a part `--space-block` apart; the send row to the result `--space-block`. Density is the reading density: no cards, no dividers between items.

### States per screen (empty, error, loading, disabled, success)

- Loading: the h1 (state title or "Lesson") with "Loading…" under it, no skeleton, the layout space kept.
- Not available (404 of the lesson or the answers, also from a 404 on send): h1 "Lesson", a danger `StatusMessage` and a link "Go to the course".
- Load error: `ErrorWithRetry` "The lesson could not be loaded." with a secondary "Try again"; a retry keeps focus on the button while pending.
- Empty lesson: "This lesson has no content yet."; empty part: its h2 and the muted line "Nothing in this part yet.".
- Unregistered type or a throwing `View`: the title, then the muted `--text-base` line "This item cannot be shown yet.", no send button.
- Answers read failed: `ErrorWithRetry` above the parts; every frame held (View disabled, Send natively `disabled`, no busy label).
- Idle and typed: inputs as the preview, "Send" always enabled. Busy: View disabled (`--opacity-disabled`), button natively disabled and "Sending…" with its width kept, the old result block `aria-busy` without dimming.
- Unit error (400 at `answer[i]`): the input has the strong danger border, `aria-invalid`, `aria-describedby`; under the text one message per gap (alert icon, `--text-small`, danger text); focus on the first invalid input.
- Frame error (400 at `answer`, 400 mapping to no unit, 404 when the lesson is still there or its re-read failed, 409, 413, other): a danger banner (`role="alert"`) between the View and the send row; focus stays on "Send"; typed text kept.
- Result: the optional note (neutral, `info` icon, `role="status"`), the item result line (icon and word), and for gap fill the list of rows, one per gap, each with its mark icon, "Gap n", the sent answer and, under a wrong gap, the right answers. `marks` null or misaligned: the item result alone (and the note).
- Re-read failed: the item result of the `PUT` alone with "Your answer was sent, but the details of the result could not be loaded." and a secondary "Try again".

### Copy (i18n keys and text)

New keys in `en` and `ru`; neutral tone, sentence case, no apologies, `…` for the ellipsis, non-breaking space between a number and its unit. The report's two gap-fill keys sit under `items.gapFill` because the `AnswerResult` and the unit messages belong to the type.

| Key | en | ru |
|---|---|---|
| `studentLesson.back` | Back: {{course}} | Назад: {{course}} |
| `studentLesson.notFound` | This lesson is not available. It may be closed or removed. | Этот урок недоступен. Возможно, он закрыт или удалён. |
| `studentLesson.toCourse` | Go to the course | К курсу |
| `studentLesson.loadFailed` | The lesson could not be loaded. | Не удалось загрузить урок. |
| `studentLesson.empty` | This lesson has no content yet. | В этом уроке пока нет материалов. |
| `studentLesson.partEmpty` | Nothing in this part yet. | В этой части пока ничего нет. |
| `studentLesson.unsupported` | This item cannot be shown yet. | Этот элемент пока нельзя показать. |
| `studentLesson.answersFailed` | Your earlier answers could not be loaded. | Не удалось загрузить ваши прежние ответы. |
| `studentLesson.send` / `.sending` | Send / Sending… | Отправить / Отправка… |
| `studentLesson.sendFailed` | The answer could not be sent. Try again. | Не удалось отправить ответ. Попробуйте ещё раз. |
| `studentLesson.tooLarge` | The answer is too large to send. Shorten it and send again. | Ответ слишком большой для отправки. Сократите его и отправьте снова. |
| `studentLesson.locked` | This answer can no longer be changed. | Этот ответ больше нельзя изменить. |
| `studentLesson.answerInvalid` / `.reload` | This item changed. Reload the lesson and answer again. / Reload | Элемент изменился. Загрузите урок заново и ответьте снова. / Загрузить заново |
| `studentLesson.resultLoadFailed` | Your answer was sent, but the details of the result could not be loaded. | Ответ отправлен, но подробности результата не удалось загрузить. |
| `studentLesson.itemChanged` | The teacher changed this item after your answer. | Учитель изменил этот элемент после вашего ответа. |
| `studentLesson.result.correct` | Correct | Верно |
| `studentLesson.result.wrong` | Not correct | Неверно |
| `studentLesson.result.unchecked` | Waiting for the teacher | Ждёт проверки учителем |
| `items.gapFill.result.perGap` | Result per gap | Результат по пропускам |
| `items.gapFill.result.rightAnswer` | Right answer: {{answers}} | Правильный ответ: {{answers}} |
| `items.gapFill.unitErrors.TOO_LONG` | Gap {{number}}: the answer is too long: at most {{max}} characters. | Пропуск {{number}}: ответ слишком длинный: не больше {{max}} символов. |
| `items.gapFill.unitErrors.other` | Gap {{number}}: {{message}} | Пропуск {{number}}: {{message}} |

`{{max}}` is 200, formatted by `Intl.NumberFormat` with U+00A0 before «символов» in ru. The copy keeps the user-facing word "characters" («символов»); the backend counts the limit in UTF-16 units (`String.length()`), as the editor messages of web-content-items do, so a text of astral characters (an emoji counts 2) can hit it earlier than 200 visible characters. No copy change. `{{message}}` is the existing `fieldErrors.<code>` text. Reused: `ui.loading`, `ui.tryAgain`, `items.gapFill.gapLabel`, `lessonAccess.state.open`, `lessonAccess.state.closed`, `parts.pageTitleFallback` ("Lesson", the h1 fallback), `lessons.pageTitleFallback` ("Course", the back label fallback), `titleBar.back`, `fieldErrors.*`. `copyRules.test.ts` denies «учетн», «пожалуйста» and «преподавател»; the parity test needs both bundles.

### A11y (focus order, keyboard, aria-*)

- Tab order: the back link (wide only), then per answerable item its inputs in the order of the text and its "Send"; no result row, message or live region is a tab stop; no key handler on a button; the form is native (R4-S6, R4-S15).
- Each gap input has the accessible name "Gap n" (`aria-label`, as the preview); the unit message is its description (`aria-describedby`), the input `aria-invalid`; field messages carry no `role="alert"`; banners are `role="alert"`, the note and the "no content" lines are `role="status"` or plain text.
- Focus: after a request to the control that had it, else "Send"; after a 400 with unit errors the first invalid input; after "Reload", "Try again" success or a navigation the h1; a pending retry keeps focus on its `aria-disabled` button.
- The result is announced by the item's hidden live region (cleared and then written); the result list is a named `<ol>` ("Result per gap"), each row's mark icon `aria-hidden` and its word visually hidden; colour is never the only carrier (icon and word).
- Content carries the course's `lang` (inputs, item text, right answers); the page text carries the UI language; the unsupported line carries the UI language.
- The sticky tab bar must not hide a focused input or "Send" (2.4.11); target size 24 px floor, controls `--control-height`.

### Components and tokens (reused or new)

- Reused: `Section` (h2), `StatusMessage` (danger is `role="alert"`, the others `role="status"`), `ErrorWithRetry`, `FieldError`'s look, `LiveStatus`, `Button` (`busy`, `busyLabel`, `reserveLabel`), `TitleBar` (`reading`, `back`), `TextLink`, `Page`, `Text`, `InlineAnswerInput`, `Content`, the icons `right`, `wrong`, `clock`, `alert`, `info`, `chevLeft`, `lock`, `ShortLinkList`.
- New components (not tokens), in `src/ui/`: a reading-area `Page` layout (white `--color-surface` area filling the main container, a centred `--reading-width` column; pages set no class), `ResultLine` (icon and word), `AnswerFrame` (the form, banner, send row and result block), `ItemBoundary`; `InlineAnswerInput` gets `invalid` and `describedBy`; `ShortLinkStatusRow` gets the link variant.
- Tokens used, all existing: `--reading-width`, `--text-reading`, `--line-height-reading`, `--text-title`, `--text-large`, `--text-base`, `--text-small`, `--line-height-large`, `--line-height-tight`, `--answer-width`, `--control-height`, `--icon-size`, `--icon-size-small`, `--space-page`, `--space-section`, `--space-block`, `--space-group`, `--space-adjacent`, `--space-inline`, `--color-surface`, `--color-surface-sunken`, `--color-rail`, `--color-text-muted`, `--color-success-text`, `--color-danger-text`, `--color-neutral-text`, `--color-focus-ring`, `--border-width-strong`, `--opacity-disabled`, `--radius`, `--underline-offset`.
- New tokens: none. Reason: every value exists; the contrast of the result words on `--color-surface` is success 8.29:1, danger 8.33:1, neutral 12.14:1, muted 6.96:1, accent 7.99:1 (all above 4.5:1). No new dependency.

### Visual plan per screen and state

Lesson page, loaded, at 1280 and 360 (en and ru). Hierarchy: primary = the exercise text and its inputs; secondary = the part headings, "Send" and the result line; tertiary = the back link and the muted lines.

- Frame: the white reading area fills the main container, the column is `--reading-width` and centred, with `--space-page` padding wide and `--space-block` by `--space-group` narrow; no side panel. Narrow: the title bar on `--color-rail` (back chevron, the course title as the parent line at `--text-small` muted, the h1 at `--text-large`), then the area.
- Wide header: a `TextLink` "Back: {course}" at `--text-base`, `--space-group` above the h1 (`--text-title` 600, `--line-height-tight`, balanced), `--space-block` below the h1.
- Part: `Section` h2 (`--text-large` 600, `--line-height-large`), `--space-section` above and `--space-group` below. Items in a part `--space-block` apart.
- Item: the h3 title (`--text-reading` 600, balanced) when it is not null, then the `View` (theory through `Content` with `headingLevel` 4; gap fill as pre-wrap text with inputs `--answer-width` wide and `--control-height` high); an unregistered type is a muted `--text-base` line. No cards and no dividers.
- Answer frame (gap fill): the form is the View, the unit messages, the banner, the send row and the result block. Idle: primary "Send" (accent, `--control-height`, text only), start-aligned wide and full width narrow. Busy: the View disabled, the button native-disabled with "Sending…", width kept, the old result block `aria-busy`. Unit error: the strong danger border on the input, one `FieldError` row per gap under the text (alert icon `--icon-size-small`, `--text-small`, danger text). Frame error: a danger `StatusMessage` between the View and the send row. Stored answer after a reload: the inputs filled, the result block as stored, no "unsaved" marker. Answers read failed: `ErrorWithRetry` above the parts, the frames held ("Send" natively `disabled`, at `--opacity-disabled`).
- Result block, `--space-block` under the send row: the note (neutral `StatusMessage`, `info` icon) when `itemChanged`; the item result line: icon at `--icon-size` and the word at `--text-base` 600 in the tone's text colour on the surface, no fill (`right` and `--color-success-text` "Correct"; `wrong` and `--color-danger-text` "Not correct"; `clock` and `--color-neutral-text` "Waiting for the teacher"), `--space-inline` between icon and word; under it the `<ol>` named "Result per gap", rows `--space-adjacent` apart: the mark icon (`right` or `wrong` at `--icon-size-small`, `aria-hidden`) with its visually hidden word, "Gap n" at 600 and the sent answer, and under a wrong gap "Right answer: …" at `--text-base` muted. `marks` null or misaligned: the item result line alone.
- Course page row (R2): an icon slot, the name (accent, 600, underlined, `--underline-offset`), the word "Open" muted regular `--text-base` inside the link; the hover fill `--color-surface-sunken` from `(hover: hover)`; the closed row unchanged. At 360 the name wraps first and the word stays whole (R2-S10).
- Page states: all in the reading area with the h1 kept: loading text, not available (alert and link), load error (alert and a secondary "Try again"), the empty-lesson text, the empty-part line.
- New tokens: none. New components in `src/ui/`: the reading-area `Page` layout, `ResultLine`, `AnswerFrame`, `ItemBoundary`, the invalid state of `InlineAnswerInput`, the link variant of the status row.

### Live-check items

All with the real backend and a student account "Student A" assigned to a course holding a gap-fill and a theory item; `en` and `ru` unless noted. Route `/student/courses/<c>/lessons/<l>` unless noted.

| # | State | Why not a shot |
|---|---|---|
| L1 | 360 px, en and ru: no horizontal scroll, the title-bar back button and parent line, "Send" full width, the result rows wrap | phone is not shot |
| L2 | 360 px with a gap-fill of 25 gaps and a 500-letter word (the R11-S4 case) in the controlled mode: the inputs wrap, the focused input is not under the tab bar (2.4.11) | extreme content |
| L3 | 1280 ru: «Правильный ответ: …», «Ждёт проверки учителем», «Отправка…» wrap and the button width is kept | locale not shot |
| L4 | The resend flow end to end: wrong, edit, send again: the old result stays with `aria-busy` until the new one returns; focus returns to "Send"; VoiceOver or NVDA announces an identical second result | needs a screen reader |
| L5 | Enter in a gap sends once; Enter while busy sends nothing; Safari (no focus on click) restores focus to "Send" | browser behaviour |
| L6 | A teacher adds a gap while the page is open: the send gives the 400 at `answer` and the "Reload" banner; reopening shows the `itemChanged` note and the item result alone | needs a second session |
| L7 | A lesson closed while it is open: the send gives the not-available state; a direct open of a closed lesson gives the 404 state (Student A) | needs a second session |
| L8 | The 64rem boundary (1023 and 1024 px): the title-bar back button against the wide back link, never both | width not shot |
| L9 | `GET .../answers` blocked in DevTools: the frames are held and "Try again" works | needs request blocking |
| L10 | A keyboard pass: the Tab order is the back link, then per item its inputs and "Send"; no tab stop in the result rows; 200% zoom; reduced motion (nothing animates) | keyboard and zoom |
| L11 | `/student/courses/<c>` at 360 and 1280: the open rows are links (Cmd or middle click opens a tab), the closed rows are not focusable | phone; interaction |
| L13 | The re-read failed block (the `PUT` item result, the text and the secondary "Try again", en and ru, 360 and 1280), blocking `GET .../answers` after a send; and the `PUT` answering 404 with the lesson re-read failing | needs request blocking |
| L14 | The page states in ru and at 360: loading, the lesson load error with `ErrorWithRetry`, the empty lesson and the not-available state: the h1 kept, no layout jump, the text wraps | locale and phone are not shot |
| L12 | An untitled theory item with a markdown heading: the outline jumps from h2 to h4 (the known limit of D8) | not visible |

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins. Quotes are from the files named. Two departures from the text of `design-code.md` are decisions of this change (proposal D1 and D3): no side panel and no tree, and the result words "Correct / Not correct / Waiting for the teacher"; both are listed under "Stale design-source lines".

- `design-code.md#Direction`: "One accent, petrol `#155770`, used rarely, for actions and place, never for status"; "Status is never colour alone: success, neutral and danger always carry an icon and a word."; "a text page has a text column and a side panel. The one exception is the white space around lesson text at 1920: it stays." (the side-panel half is not built here, D1; `design-code.md:15` is a stale line)
- `design-code.md#Components/Lesson and homework (student)`: "The text column is `--reading-width`, centred in a white reading area, `--text-reading` on `--line-height-reading`; headings `--text-large`"; "Result lines are icon + word: right (success), not quite (danger), waiting for the teacher (neutral)" (the words differ, D3); "#135 uses the tree from #116/#117 and covers only the lesson panel" (not built here, D1).
- `design-code.md#Components/Short link list`: "A course link has its name in accent and weight 600; a lesson row is a plain non-link row ... (the open row is not a link until #135); a closed lesson has a `lock` icon, muted text and 'Closed'." (the open row becomes a link here).
- `design-code.md#Type`: "Student reading text ... `--text-reading` with `--line-height-reading`"; "Never below `--text-small` ... student content is never small"; "Headings use `text-wrap: balance`, paragraphs `text-wrap: pretty`."
- `design-code.md#Space and shape`: "A box is a surface fill plus a divider; a card is not wrapped around everything"; "Parents lay children out with `gap`"; "Buttons never touch fields, cards or each other."
- `design-code.md#States`: "Loading (a request in flight): the button is disabled, its label becomes the progressive form ('Saving…', 'Sending…'), `aria-busy="true"`, and its minimum width is kept ... Page loading is the text 'Loading…' in the page body, with the layout space kept: no spinner or skeleton"; "Error: an input gets a `--border-width-strong` `--color-danger-text` border ..., an alert icon at `--icon-size-small` and the message below it in danger text at `--text-small`; `aria-invalid="true"` and `aria-describedby`. A form-level error is a banner."; "Empty: text that says what is missing ... no image assets."; "Disabled: ... the native `disabled` attribute (the focus-keeping pending retry ... is the one exception)."
- `design-code.md#Buttons, icons and tooltips/Button roles`: "Primary: accent fill, on-accent text; one primary per group."; "Do not append arrows to button text."; the icons `right`, `wrong`, `clock` "are answer results"; `alert`, `info` are banner icons.
- `design-code.md#Components/Banner`: "Error banners are `role="alert"`; success and neutral banners are `role="status"`."
- `design-code.md#Components/Data table` (search and paging): "While a new view loads the old rows stay and the list area has `aria-busy="true"` (no spinner, no dimming)"; a hidden always-rendered `role="status"` region announces the result.
- `design-code.md#Accessibility`: "When the pressed control disappears, focus moves to a named target, never to `<body>`; a view change focuses the new view's heading"; the restore after a request: "focus returns to the control that had it when the request started ... else to the submit button ... a field error keeps the focus on that field ... nothing is restored when the person moved focus to another control during the request"; "Content blocks in a lesson carry the course's `lang`; the UI carries the UI language."
- `design-code.md#Copy and languages`: "UI copy is neutral, sentence case, second person, no apologies"; Russian: formal «вы», `…` for the ellipsis, the busy label is a noun («Отправка…»), no «пожалуйста», always ё, a non-breaking space between a number and its unit, text wraps and is never truncated.
- `design-code.md#Layout and screens`: "At 360 every page fits without horizontal scroll"; "Russian runs 20 to 40 percent longer: layouts absorb it with wrapping".
- `design-code.md#Redesign plan` (small review items): "#134 and #135: ... the lesson and homework page title inconsistency, the checked result shown three times".
- `design-code.md#Deferred`: "The right answer after a wrong pick, blank answers on send, the transcript: #126, #135."
- `project-rules.md`: the base rules (tokens only, pages in `src/pages` set no `className`, copy through i18n); C3 ("Reuse an existing token first"; none new here); C7 ("Never add key handlers to a `<button>`"); C10 ("A message says what happened and how to fix it"); C12 (focus on error follows web-client R14-S12 and R17-S3); C14 (empty states are text plus a `src/ui/` action); C18 (24 px floor, `--control-height`).
- `accessibility-patterns.md#Live regions and notifications`: "Clear the container before writing to ensure the same message triggers a new announcement."; `accessibility-wcag22.md#Error states`: focus moves to the field, "a `role="alert"` on the message as well would announce it twice."
- `accessibility.md#Perceivable` (1.4.1): "Don't rely on color alone ... Color + text"; target size 24 px (2.5.8); focus not obscured (2.4.11) with the sticky tab bar.
- `visual-passes.md#Distill`: "If it is said elsewhere, do not repeat it here."; `critique-rubric.md#Nielsen's 10 heuristics` 5: "work kept when something fails (no wiped form)"; 9: "the user's input kept."
- `visual-criteria.md` section 1 (hierarchy: one primary per screen group) and section 6 (density: "empty, loading and error states keep the layout steady, with no jumps").
- `index.md`: "In this project only desktop is shot (1280x800 and state crops)"; precedence "the change's spec > design code > `project-rules.md` > `visual-criteria.md` > vendored sources".

### Shot list

Desktop-chromium 1280x800, `en` only, by `.agents/zshots.md`, one capture method; no phone or `ru` shots (the 360 Playwright runs check the numbers, L1 to L3 and L11 the look). Full screens (5):

1. S1 `lesson-unanswered`: back link, h1, two parts, a titled theory item and a gap-fill with "Send" (the main look, the reading area, the hierarchy).
2. S2 `lesson-wrong-result`: the same page after a wrong send: the item result line and the per-gap rows with the right answers (the result view).
3. S3 `lesson-item-changed`: the `itemChanged` note with the item-result-only block (the misaligned case).
4. S4 `lesson-not-available`: the not-available state with the link to the course.
5. S5 `course-link-rows`: `/student/courses/<c>` with open link rows and a closed row (the R2 change).

Element crops (reason each): C1 "Send" idle and C2 busy ("Sending…", the states of the changed button); C3 a gap input invalid with its `FieldError` (the unit error); C4 the frame error banner; C5 the correct result (all rows correct); C6 the `unchecked` result line (a test registry entry; all three result states with S2 and C5); C7 the unregistered-type muted line; C8 the answers-read-failed block with "Try again" and the held (disabled) "Send"; C9 the empty-part line; C10 a link row hover and focus (the R2 link states); C11 the re-read-failed block (the item result of the `PUT`, the text and the secondary "Try again", R4-S9); C12 the busy item, the whole `View` with disabled inputs, the disabled button and the old result block (the disabled `View`, beyond C2); C13 the loading page (h1 and "Loading…"); C14 the lesson load error (`ErrorWithRetry` under the h1); C15 the empty lesson (h1 and the line). The page states of C13 to C15 are crops, so the full-screen count stays at 5. "Before" shot: the lesson-row crop of the course page on `main` (the plain row becomes a link). Pages with an unchanged look need no before shot.
