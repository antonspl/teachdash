# Design

See `proposal.md` for the reasons and the decisions. "Confirmed" means read in the code or a log line; "inferred" means reasoned from the failure records and the code (nothing was reproduced by the researchers unless stated). Every cause marked inferred is checked first by the implementer (reproduce under load or by delaying the request, then fix); if it cannot be reproduced, the most likely cause is fixed and the test is listed as "not reproduced".

## Context

No spec delta. Rules in force for every fix: the test stays deterministic by construction (wait for the state it reads, or hold the state), the assertions and THEN stay, and no retry, skip or timeout-only change is used. Where the root cause is in the product, the product is fixed and a test proves it.

## Backend

### G1: whole-body echo checks hit the random UUID of `instance` (confirmed by code and a CI log line, test defect)

`ProblemDetail.instance` is the request path with random UUIDs (`ApiExceptionHandler.java:294`). Checks like `not(containsString(sent))` on the whole body fail when the sent value ("abc", "abcd", "1e3", "5731", "12026") occurs inside a UUID. Fix for all: compare the body with `instance` removed, in one shared helper (`AnswersApiTest.java` `assertErrors`, `bodyOf`/`tree`), move the ten `assertNoEcho` copies to one helper, and strip the request path in the log check. Grep the backend tests for other whole-body `not(containsString` checks.

| Test | Issue | Records | Cause | Files | Fix kind |
|---|---|---|---|---|---|
| `NumericAnswerTest` item-numeric R3-S3 (line 141 and the log-capture check) | #654, #722 | 7 CI | confirmed | `items/api/NumericAnswerTest`, `AnswersApiTest` helper | test |
| `SubmitAnswerTest` answers R2-S7 | #665 | 1 CI | confirmed (same pattern) | `SubmitAnswerTest` | test |
| `FreeTextAnswerTest` item-free-text R3-S4 (run 50174817627, line 137 "abcd") | #777 | 1 CI | confirmed | `FreeTextAnswerTest` | test |
| `HomeworkCreateApiTest` homework R1-S3 | #728 | 2 CI | confirmed (same pattern) | `HomeworkCreateApiTest` | test |
| latent copies: 10 `assertNoEcho` in `items/api/*PayloadTest`, `AudioPayloadTest:214,287`, `VoiceRecordingAnswerTest:200` | #627 | 0 (latent) | confirmed | those tests, one helper | test |

### G2: an instant at .000 ms is serialised without milliseconds (product defect)

| Test | Issue | Records | Cause | Files | Fix kind |
|---|---|---|---|---|---|
| `AnswerCommentReadApiTest` answers R13-S2 (line 32) | #764 | 1 CI | inferred from the failure and the serialiser behaviour (a 000 ms instant prints `...:05Z`) | Jackson/instant serialiser config under `backend/src/main`, `AnswerCommentReadApiTest` | product (D-B1) |
| `AnswerCheckedAtReadApiTest:210` (`checkedAt`) | none | 0 (latent) | same defect | same | product |

The spec (R13, R10) already says "ISO-8601 instant with milliseconds". Fix: serialise API `Instant` fields with exactly 3 fraction digits. A backend test pins an instant at .000 (and one with non-zero milliseconds) through the real endpoint.

### G3: late task of round N publishes into round N+1 (inferred, test defect)

| Test | Issue | Records | Cause | Files | Fix kind |
|---|---|---|---|---|---|
| `InProcessLiveEventHubStateTest` "The first state comes before any state-changed…" (line 207) | #779 comment, run 50182878927 | 1 CI | inferred: 20 rounds on one `sessionId` with async `stateChanged` | `InProcessLiveEventHubStateTest` | test |

Fix: an own `sessionId` per round (or a fresh hub per round). All assertions are kept.

### Hub tests with fixed sleeps

| Test | Issue | Records | Cause | Files | Fix kind |
|---|---|---|---|---|---|
| `InProcessLiveEventHubReconnectStateTest` R8-S8 (sleeps at lines 187, 197) | #721 | 0 (latent-risk fix) | confirmed: sleeps; `release()` unreserves before `removeEntry` (`InProcessLiveEventHub.java:555`) | the test, `InProcessLiveEventHub` hook | test plus a package-private hook (D-B2) |
| `InProcessLiveEventHubPresenceTickTest` D24 | #729, #730 | 7 of 12 local | confirmed and already fixed in PR #769 (c18c8c82, e6fb6e71: `doAnswer`/`doThrow`, `setUp` wait) | none | verification only (loop the class) |

For #721 the hook is an observable end state (a completed-publishes counter or the `lastSent` count) that the test awaits; no behaviour changes.

### G4: not found

| Test | Issue | Records | Cause | Files | Fix kind |
|---|---|---|---|---|---|
| `JoinLinkLowestCountDroppedTest` student-enrolment R11-S7 | #779 comment | 1 local (`Connection reset` 30 ms after Tomcat start) | not found; candidate: context close / Tomcat start ordering across `@DirtiesContext` | none unless found | "not reproduced" unless a cause appears |
| `LiveEventClosingApiTest` split (6 local failures, 36 runs) | R14 in clarify-2 | local | no new cause; candidate: fixed `Thread.sleep` waits in `LiveEventApiTest` / `LiveEventClosingOtherApiTest` under load | those, only if found | only if found while fixing |

## Vitest

Shared mechanism: RTL `findBy*` and `waitFor` end with `setTimeout(0)`; React 19 flushes the passive effects of a non-event commit in a separate task, so under load a test can read state before `useEffect` code ran.

### A: a passive effect read too early (test problems, plus one shared product fix)

| Test | Issue | Records | Cause | Files | Fix kind |
|---|---|---|---|---|---|
| `LessonPage.test.tsx:370` R9-S5 "A failed load can be retried" | #633 | 6 CI + 2 local (most frequent) | confirmed by code: `pendingFocus` passive effect (`LessonPage.tsx:2168-2171`), `retry()` (:351-364) does not `setSettled` | `LessonPage.test.tsx`, `LessonPage.tsx` | test: `waitForFocus` (`src/test-focus.ts`); product: the shared pending-focus fix below |
| `LessonPageActions.test.tsx:1301` R20-S22 | #669 | 3 CI | confirmed: `Probe` (:183-189) copies the location in `useEffect` | the test file | test: `useLayoutEffect` or `waitFor` |
| `LessonPage.test.tsx:3184` R16-S5 | #693 | 3 CI + run 50204044363 | confirmed: `DraftEditor` spy (:2439) in `useEffect` | the test file | test: `useLayoutEffect` like `commitRows` (:2431) |
| `ItemEditor.test.tsx:498` R7-S4 and R7-S7 | #714 | 2 CI | inferred: `StubView`/`StubEditor` (:208, :232) in `useEffect` | the test file | test: `useLayoutEffect` |
| `LessonPage.test.tsx:2407` R14-S8 | #750 | 1 CI | inferred: the region is also rendered in the prompt view (`EditorPane.tsx:634`) | the test file | test: `findAllByRole('link', {name: ru.items.editor.skip})`, keep `toHaveLength(2)` |
| `CourseStudents.test.tsx:1031` | #624 (reduced) | local, under load | inferred, same cause | the test file | test: `waitForFocus` (D-U4) |

Shared product fix (also e2e R9-S10 and R12-S3): the single-slot `pendingFocus` of `LessonPage.tsx` (`:287`, consumed by a no-deps passive effect at `:2169-2172`, 25 assignment sites) is consumed by a passive effect of an earlier commit, against the old DOM. Fix: a small `usePendingFocus()` hook whose setter records the commit counter (bumped in a `useLayoutEffect` per commit); the effect runs the slot only when the counter is greater than the recorded one. The 25 sites stay as written; `useLayoutEffect` for the whole effect is rejected (it breaks "Dialog cleanup returns focus first", `LessonPage.tsx:2299-2311`, `Dialog.tsx:58-68`). A Vitest sets the slot while an earlier commit's passive effect is pending.

### B: focus after Add lost to a stale passive-effect flush (small product defect, D-U1)

| Test | Issue | Records | Cause | Files | Fix kind |
|---|---|---|---|---|---|
| matching `Editor.test.tsx` R1-S6 | #756 | 1 CI + run 50204044363 attempt 2 | inferred from the failures and the pattern | `items/matching/Editor.tsx:95-100` | product |
| test `Editor.test.tsx` R1-S10 | #775 | 1 CI | inferred, same | `items/test/Editor.tsx:168-173` | product |
| numeric `Editor.test.tsx` R1-S8 | #779 comment | run 50204044363 attempt 2 | inferred, same | `items/numeric/Editor.tsx:153-158` | product |
| true-false `Editor.test.tsx` R2-S7 | none | reproduced in 1 of 3 loaded runs | confirmed (reproduced) | `items/true-false/Editor.tsx:172-177` | product |

Fix: the focus step after Add moves to `useLayoutEffect`, in these four and in every other item Editor with the same pattern (free-text and the others are searched, not yet checked). No visible change; a Vitest per Editor keeps the existing focus scenarios.

### C: CPU cost (D-U2)

| Test | Issue | Records | Cause | Files | Fix kind |
|---|---|---|---|---|---|
| true-false `Editor.test.tsx:460` R2-S3 | #774 | 1 CI | confirmed by timing: 25 clicks, 1.3-1.5 s alone, 5 s timeout on a slow runner | the test file | test: seeded list where the GIVEN allows; else a per-test timeout with a comment naming the measured cost |
| test `Editor.test.tsx` R1-S4 | none | exposed the same way | inferred | the test file | test, same rule |

## Playwright

### E2: passive-effect timing of focus or the leave guard (frontend-researcher-1; inferred, nothing run)

About 11 of 15 records. Details in `.agents/reports/flaky-tests-fix/frontend-researcher-1.md`.

| Test | Issue | Records | Cause | Files | Fix kind |
|---|---|---|---|---|---|
| `parts.spec.ts:139` R9-S10 | #675 (and #647, #771 phone-chrome) | 4 CI + 1 | inferred: the shared `pendingFocus` race (focus never arrives: `Received: inactive`, button resolved 14x) | `LessonPage.tsx` (shared fix above) | product |
| `parts.spec.ts:520` R12-S3 | #647 | 1 CI | inferred: same (the modal is still open, `Received: inactive`) | same | product |
| `items.spec.ts:3204` R2-S24 | #746 | 1 CI | inferred: Escape sent before the passive effect focuses the entry (`LessonPage.tsx:1118-1125`) | `items.spec.ts` | test: `await expect(pickerEntry(page)).toBeFocused()` before Escape |
| `itemDraft.spec.ts:243` R17-S6, sibling `items.spec.ts:6850` R8-S27 | #691 | 5 CI + 1 | confirmed by code, inferred interleaving: `beforeunload` is added and removed in a passive effect (`LeaveGuard.tsx:98-119`) | `LeaveGuard.tsx`, its Vitest, `itemDraft.spec.ts`, `items.spec.ts` | product: the listener is mounted once and reads a ref (`latestRef.current.unsaved`, set in a layout effect); test: wait for a rendered saved signal before the reload |
| `studentLesson.spec.ts:687` R4-S7 (phone-safari) | #778 | 1 CI (run 50174817627) | inferred: the disabled window of a fast PUT falls between polls | `studentLesson.spec.ts` | test: hold the second PUT with a route gate (as the block at :748-760), release after `toBeDisabled` |
| `publicFrame.spec.ts:360` R43-S6 (phone-safari) | #623 | 1 CI (48978046996) | inferred: `toHaveURL(/\/login$/)` is vacuous (the page is already on `/login`) | `publicFrame.spec.ts` | test: wait for the admin 401 first |
| `itemsPhone.spec.ts:226` R1-S25 (phone-safari) | #711 | 0 recorded, 372 local passes | not reproduced; likely cause: the Back focus is set in an every-commit passive effect (`LessonPage.tsx:1455-1480`) | covered by the shared fix | listed "not reproduced" |

The product fixes are checked by `--repeat-each=10` and by a Vitest; R9-S10 is reproduced by delaying the items route so that its commit lands at the click.

### E1: test mechanics (researcher; all inferred)

| Test | Issue | Records | Cause | Files | Fix kind |
|---|---|---|---|---|---|
| `rail.spec.ts:971` R36-S23 (phone-chrome); check R36-S24 `:1032` | #653 | 3 local | raw CDP touch swipe without frame sync; the menu never scrolls under load | `rail.spec.ts` | test: `Input.synthesizeScrollGesture` (or settle between touch events), then `expect.poll(scrollTop) > 0` |
| `studentCourses.spec.ts:103` R1-S2 (desktop-chromium) | #664 | 1 CI | the h1 focus effect (`AppFrame.tsx:42-57`) can steal focus after `goBack()`; `tab.url()` read right after the page event | `studentCourses.spec.ts` | test: after each `goBack` wait for `h1` focused and the link visible; `await expect(tab).toHaveURL(...)` |
| `items.spec.ts:114` R1-S3 (desktop-chromium) | #680 | 1 | two `boundingBox()` reads after `setViewportSize` without `settle()` | `items.spec.ts` | test: `settle(page)` and both rects in one `page.evaluate` |
| `adminTeachers.spec.ts:352` R2-S1 | #705 | 1 CI | the dialog closes after the POST answers; latency over 5 s on CI | `adminTeachers.spec.ts` | test: `Promise.all([waitForResponse(POST /api/admin/teachers), click])`, assert the status, then `toBeHidden()` |
| `lessonPreview.spec.ts:347` R21-S7 | #745 | 1 CI desktop-chromium, 1 CI phone-safari (50197669841), 2 local | the lesson load is still in flight at `clearCookies()`; a 401 sends the app to login (`AuthProvider.tsx:96`) and detaches the link | `lessonPreview.spec.ts` | test: wait for the lesson load to end (no loading text, "Warm-up" visible) before `clearCookies()`; do not use `networkidle` if SSE is open |
| `items.spec.ts:703` R9-S29 | #759 | 1 CI + 1 local | confirmed by code: `shownHeads` (`items.spec.ts:463`) is a one-shot read that lags `toBeFocused()` | `items.spec.ts` | test: `expect.poll(() => shownHeads(...)).toEqual([...])` |

## Proof method

Results go to the PR block "Proofs". A test not reproduced is listed as such there.

- Backend: each fixed class 20 times in a row locally with no failure, and the full suite 3 times. D24 (`InProcessLiveEventHubPresenceTickTest`) is only looped, since PR #769 fixed it.
- Vitest: each fixed file 20 times, and the full suite 3 times under load as in #624 (`npm test` while the machine is loaded; the load method of #624 is repeated and written to Proofs). #624 stays open; Proofs says whether its failure rate changed.
- Playwright: each fixed test `--repeat-each=10` on the project it failed on (R9-S10 also on phone-chrome), and one `workflow_dispatch` run of `ci` on the branch with all three e2e jobs green (`gh workflow run ci.yml --ref flaky-tests-fix`). The PR's own run is green.
- Every changed existing test is read by a fresh `reviewer` against its scenario (no fewer assertions, no changed THEN) before the code gate.

## UI design

None. No visible change: no token, layout, copy, state or accessibility change, only the timing of focus and of the leave guard, and test waits. No screenshots (`.agents/reports/flaky-tests-fix/frontend-researcher-1.md`, "Visual plan" and "Shot list"). Live-check items for the reviewer: on the lesson page at 1280 as a teacher, "Hide" then "Show lessons" ten times fast, focus lands on each target; delete three parts in a row, focus on the next head each time; itemDraft: Save (201) then reload at once shows no browser prompt, an edited draft reload shows the prompt.

Design rules in play: none (valid for this change only; on a conflict `design-code.md` wins).

## Risks

- The pending-focus hook changes when focus is applied at all 25 sites. A site that assigns the slot after the render it waits for was already racy. The existing `LessonPage` Vitest suite and the parts, items and itemDraft e2e with `--repeat-each=10` must stay green.
- The E2 diagnoses of R4-S7 and R43-S6 are inferred from timing; if the gate or wait does not remove the failure, the cause is in the product (Enter not submitting on WebKit, #622) and the implementer reports it.
- A three-digit-fraction instant format changes API output at .000 ms (D-B1); a client that parsed without a fraction already parsed an instant with one.
