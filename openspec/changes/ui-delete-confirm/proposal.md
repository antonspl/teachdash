# Proposal

## Clarifications

Issue #137 (`ui-delete-confirm`). Unattended run (orchestrator mode): the engineer delegated every question of #137 to the main agent. No engineer answers exist beyond the issue text; every answer below is marked "decided by the main agent on the engineer's delegation". Sources: `.agents/reports/ui-delete-confirm/clarify.md` and `.agents/reports/ui-delete-confirm/frontend-researcher-1.md` (option letters D1-D7 and O1-O3 are that report's).

1. Q (stop-list decision; departs from the issue's written Scope): The issue names four delete dialogs (course, lesson, part, item), but the course delete dialog does not exist in the frontend: no Delete control for a course, no dialog, no `deleteCourse` in `frontend/src/api/courses.ts`, no requirement in `web-content-structure`. Options: (A) narrow #137 to the three dialogs that exist (lesson, part, item) and file a follow-up; (B) build the whole course delete flow here (a new destructive control with an undecided placement, over the size limit); (C) wait for a separate issue. A: option A. Reason: easiest to undo, keeps the size limit, the same decision as on #121. The PR still says `Closes #137`; closing #137 leaves the course dialog and its count to the follow-up issue #651 "[FE] ui-course-delete" (filed; depends on #137). How to undo: nothing to undo; #651 adds the course dialog with the count. [decided by the main agent on the engineer's delegation]
2. Q: Can the course dialog of #651 reuse this change's count? A: Yes. The shared count part (a `useDeleteImpact(read)` hook and a `DeleteImpactLine` in `frontend/src/pages/`) is written so that a fourth dialog (course) reuses it without change, passing its own reader and its own plural key (design.md). [decided by the main agent on the engineer's delegation]
3. Q: The item dialog's spec is in `web-content-items` R3, not in the issue's capability. Which capability takes the new requirements? A: Keep the issue's capability. All ADDED requirements go to `web-content-structure` R13-R15 (free on `main`; the last is R12), the item dialog's behaviour too, referring to the item dialog of `web-content-items` R3. The coverage script matches test titles by `[id]` only, so `web-content-structure/R13..R15-S*` tests may live in item test files. [decided by the main agent on the engineer's delegation]
4. Q: Existing scenarios say "no request is sent" when the dialog opens or is closed, which the count read makes false. A: MODIFIED `web-content-structure` R7 and R12 and MODIFIED `web-content-items` R3, each copied whole from `main`; only what the count read makes false changes, and every scenario ID is kept: "no request is sent" becomes "no `DELETE` is sent" in R7-S6, R7-S7, R12-S1, R12-S2, R3-S14, R3-S15 and R3-S16, and "the request is `DELETE …`" becomes "the delete request is `DELETE …`" in R7-S8 and R12-S3 (the dialog now also sends the count `GET`). The scenario titles of R7-S7, R12-S2, R3-S15 and R3-S16 ("… without a request") stay as on `main`, because `openspec validate` matches a MODIFIED requirement's scenarios by their full header; their THEN lines carry the change. MODIFIED requirements do not count to the size limit. [decided by the main agent on the engineer's delegation]
5. Q (O1): How are the requirements split? Options: (A) one requirement per dialog; (B) by concern. A: B. R13: the count line's states, copy and announcement in the three dialogs; R14: timing; R15: a count answered 404 or 401, per dialog. 3 ADDED requirements. Reason: the shared part is specified once, and the per-dialog differences (the 404 paths) stay in R15. How to undo: split by dialog. [decided by the main agent on the engineer's delegation]
6. Q (D1): Where does the line sit? Options: (a) its own paragraph after the body text; (b) before the body. A: (a). The item dialog reads position line, body, count line; then the delete-failure banner and the buttons as today. Reason: the body says what is deleted, the line who else it affects; easiest to undo. How to undo: move the line above the body. [decided by the main agent on the engineer's delegation]
7. Q (D2, D3): How does the line look? Options: (D2a) muted `Text`, (D2b) `Text strong`; (D3a) the failure as the same muted text, (D3b) a neutral banner, (D3c) danger text. A: D2a and D3a: muted existing `Text` for loading, count and failure; the failure is not a banner and not danger; the dialog's destructive button stays the only danger element. No new dependency, no token, radius or shadow change. Reason: calm, no reflow from a weight change, the failure does not block. How to undo: one prop on the line's `Text`. [decided by the main agent on the engineer's delegation]
8. Q (D4): The dialog is centred, so it shrinks when the loading line goes for n = 0 and the buttons move. Options: (J1) accept the shift; (J2) always reserve one line; (J4) a 400 ms delay before "Counting students…". A: J1. J2 leaves a blank gap of about 43 px in every n = 0 dialog; J4 conflicts with the issue's Contract ("While the count loads the dialog shows 'Counting students…'"), a stop-list item, so it is not taken. This departs from `visual-criteria.md#6. Density` ("no jumps") because the issue's contract (loading text shown, no line at n = 0) outranks it. How to undo: reserve the line (J2). [decided by the main agent on the engineer's delegation]
9. Q (D5): What does the line say? A: Per-kind plural keys with the exact `en` and `ru` strings of D5 (design.md "Copy"); a shared "Counting students…" («Подсчёт учеников…»); the failure "Could not count the students who see this." (the issue's text with a full stop; «Не удалось подсчитать учеников, которые это видят.»), with no "how to fix" sentence. Neutral tone in both languages. The count sentence states that the counted students lose access to the content and that their answers to it are deleted. How to undo: change the strings. [decided by the main agent on the engineer's delegation]
10. Q (D6): How is the line announced? Options: (a) a polite `role="status"` region; (b) `aria-describedby` on body and line; (c) `role="alert"` for the failure. A: (a): a polite `role="status"` region present from the first frame; the count and the failure are each announced once; no `aria-describedby`; focus and keyboard unchanged (focus on the safe button on open). Reason: consistent with ui-removal-warnings decision 6; easiest to undo. [decided by the main agent on the engineer's delegation]
11. Q (D7): Where does the region live? Options: (a) an optional `live` prop on `frontend/src/ui/Text`; (b) a `<p role="status">` rendered empty for n = 0; (c) a new `src/ui` component. A: (a): an always-present status wrapper, with the `<p>` only when there is text, so the exact paragraph lists stay true for n = 0. How to undo: drop the prop. [decided by the main agent on the engineer's delegation]
12. Q (O2, O3): Timing. A: The count is read on every open, never cached, and its read is aborted when the dialog closes; a stale answer never shows in another dialog or in a reopened one. Delete stays enabled while the count loads. Once Delete is pressed, the count's answer is held while the delete runs: if the delete succeeds or the dialog closes, it is dropped; if the delete fails and the dialog stays open, it is applied (a held 404 then runs the gone path). Two gone flows never run for one dialog. A malformed 200, a 403, a 500 or a network failure shows the failure line, with Delete enabled. A 401 leaves the line and the existing session-ended flow runs. This refines clarify's earlier "ignored after the press" (O2 H). How to undo: drop the held answer after the press (O2 L). [decided by the main agent on the engineer's delegation]
13. Q: What does a 404 on the count do? A: The same as the delete's own 404 per dialog: the lesson as R7-S10, the part as R12-S7, the item as `web-content-items` R3-S21 and R3-S28. The item dialog gets an `onGone` path that reuses the page's existing gone branch of `deleteOpenItem` (design.md). [decided by the main agent on the engineer's delegation]

Research angles (agreed by the main agent on the engineer's delegation) and conclusions:

- Contract (researcher, returned in the session, summarised in clarify.md): the lesson, part and item `delete-impact` endpoints answer 200 `{affectedStudents: n}`, 401 without a session, 403 for a non-teacher and 404 `NOT_FOUND` for any unknown, foreign, malformed or misplaced id at any level, never saying which level; a part's and an item's count is their lesson's (students with the lesson open). Today a delete 404 runs `onGone` for the lesson (R7-S10), `onPartGone` for the part (R12-S7) and the page's gone branch inside `deleteOpenItem` for the item (R3-S21, R3-S28); `DeleteItemDialog` has no `onGone`. R7-S6, R12-S1 and R3-S14 (borderline R7-S7, R12-S2, R3-S15, R3-S16) say "no request is sent" and become false (decision 4). Existing tests to edit are listed in tasks.md. Patterns to reuse: GET functions take a `signal` (`useLanguages`), i18next plurals `_one/_other` (`en`) and `_one/_few/_many/_other` (`ru`) with `{{count, number}}` and U+00A0.
- UI (frontend-researcher-1, `.agents/reports/ui-delete-confirm/frontend-researcher-1.md`): the place, look, copy, announcement and component options decided above (decisions 5-12), the visual plan, the shot list, the live-check items and the design-rule excerpt used in design.md "UI design".

## Why

Deleting a lesson, a part or an item removes the access of every student the lesson is open for and deletes their answers in it, but the delete dialogs do not say who is affected. The backend count exists (`content-delete-impact` R1, R2); the teacher should see it before confirming.

## What Changes

- The lesson, part and item delete dialogs read the affected-student count from the content's `delete-impact` endpoint when they open and show it in one muted line after the body text: "Counting students…" while it loads, a plural sentence for n ≥ 1, nothing for n = 0, a failure line when the read fails. Delete stays enabled in every state.
- The line is a polite status region; focus and keyboard behaviour do not change.
- The read is aborted when the dialog closes, never cached, and held while a delete runs (R14).
- A count answered 404 runs the dialog's existing gone path; a 401 runs the session-ended flow (R15).
- Existing scenarios that said "no request is sent" now say "no `DELETE` is sent" (decision 4).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-content-structure`: ADDED R13 (the count line in the three delete dialogs), R14 (timing of the count read), R15 (a count answered 404 or 401); MODIFIED R7 (R7-S6, R7-S7, R7-S8 wording) and R12 (R12-S1, R12-S2, R12-S3 wording).
- `web-content-items`: MODIFIED R3 (R3-S14, R3-S15, R3-S16 wording).

## Impact

- Frontend only. New: `frontend/src/api/deleteImpact.ts`, `frontend/src/pages/useDeleteImpact.ts`, `frontend/src/pages/DeleteImpactLine.tsx`. Changed: `frontend/src/ui/Text.tsx` (optional `live` prop), `frontend/src/pages/LessonDialogs.tsx` (`DeleteDialog`, `DeleteLessonDialog`), `frontend/src/pages/PartDialogs.tsx`, `frontend/src/pages/ItemDialogs.tsx`, `frontend/src/pages/LessonPage.tsx` (the item `onGone` path), `frontend/src/i18n/en.json` and `ru.json`. `CoursePage.tsx` is not expected to change.
- No backend, no API change, no dependency, no Flyway migration, no token.
- Size: 3 ADDED frontend requirements (limit 4), 3 MODIFIED.
- Existing test files edited (each with its reason): listed in tasks.md.

## Out of scope

- The course delete dialog and its count: #651 (decision 1).
- A retry control for a failed count (the failure line has no "how to fix" sentence; decision 9).
- An optional `Dialog` `aria-describedby` prop (#564).
- Any backend change; the count endpoints exist.
