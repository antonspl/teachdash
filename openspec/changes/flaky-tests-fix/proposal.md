# Proposal

## Why

The owner's goals for CI are short tests, a green `main` after a merge, and every test running at least on `main`. After #751 (PR #769) the full backend suite and the 3-project e2e suite run on every push to `main` with no retries, so every flaky test turns `main` red and `main-red` opens or updates an issue. On 2026-12-18 31 open issues had "flaky" in the title. They are merged into #779 (each closed issue keeps its failure records). This change finds the root cause of each flaky test and fixes it, in one pull request stacked on `ci-fast-pr-pipeline` (PR #769).

## Scope

Part of #779 (or "Closes #779" if nothing is parked). `skip_specs: true`: no spec delta; no scenario is added, removed or changed. A product fix that an existing scenario already requires adds no scenario. If a fix turns out to need a changed THEN, the scenario is changed in the same PR and listed under "Engineer must look".

By group (details and causes in `design.md`):

- Backend (10 issues): #627 (echo checks hit hex or digit values inside the random UUID of `ProblemDetail.instance`), #654 and #722 (the same test, `NumericAnswerTest` R3-S3), #665, #728, #777, #764 (a 000 ms instant serialised without milliseconds: product defect), #721 (fixed sleeps), #729 and #730 (D24, already fixed in PR #769: verification only). Extra records from #779's comments: `InProcessLiveEventHubStateTest` (line 207, run 50182878927) and `JoinLinkLowestCountDroppedTest` R11-S7 (local `Connection reset`). The 6 failures of the `LiveEventClosingApiTest` split in PR #769 get a real attempt at the cause; if it is found it is fixed here, if not the split stays and the case is listed "not reproduced" (D-B3).
- Vitest (8 issues): #633, #669, #693, #714, #750, #756, #774, #775. Extra records: numeric Editor R1-S8 and matching R1-S6 (run 50204044363), `LessonPage` R16-S5 (same run), true-false Editor R2-S7, `ItemEditor` R7-S7, test Editor R1-S4, `CourseStudents.test.tsx:1031` and the latent copies of the same patterns. #624 stays its own issue; the PR says it is reduced, not closed. 
- Playwright (13 issues): #623, #647, #653, #664, #675, #680, #691 (with the sibling `items.spec.ts` R8-S27), #705, #711 (not reproduced), #745, #746, #759, #778.

## By the owner's written decision: rules set aside

By the owner's written decision (Clarifications, decision 3) this change sets aside, for this change only: the "one layer" rule, the tooling rule "touches nothing under `backend/src/main`, `frontend/src`" and the size limit. It may fix a product defect where that is the root cause (`frontend/src` or `backend/src/main`). Because it touches `frontend/src` beyond test files, the `frontend-spec-critic` reviews it. No scenario change is expected.

## Not allowed as a fix

Retries, a longer timeout alone without a named cause, a skip, fewer assertions, a changed THEN. A test that cannot be reproduced after a real attempt gets its most likely cause fixed (from the failure records) and is listed as "not reproduced" in Proofs.

## Clarifications

Engineer's messages (owner, 2026-12-18, word for word):

- "объедини все flaky тесты в одну таску и пофикси их, когда закончишь с этим. Завтра сутра вмёржу оба ПРа"
- "делай всё сам пожалуйста, даю тебе полные права на принятие любых решений."
- "я пойду спать, заранее accept на любые изменения воркфлоу, скриптов, агентов и всего вообще. Доведи до конца без остановок"
- His goals for CI, earlier in the session: "короткие тесты, зелёный мейн после билда, все тесты прогоняются как минимум на мейне".

Decided by the main agent on the engineer's delegation (unattended):

1. Unattended, no stops: every question is decided by the flow and logged in Clarifications and in the PR block "Decisions to check", "Engineer must look" first. Not delegated: the final review, merging, pushing to `main`, force-pushes. Reason: the engineer's messages above. Undo: n/a (process).
2. One issue (#779, 31 closed issues merged into it) and one pull request, stacked on `ci-fast-pr-pipeline` (`change-start flaky-tests-fix 779 --base ci-fast-pr-pipeline`). The parent's code gate is final (head 2e1c2c90). Undo: split by group.
3. `skip_specs: true`. The change mixes backend tests, Vitest and Playwright tests and may fix a product defect that is the root cause. The "one layer" rule, the tooling rule and the size limit are set aside by the owner's decision (see above). A product fix that an existing scenario requires adds no scenario; a fix that needs a changed THEN changes the scenario in the same PR and is listed under "Engineer must look". Undo: revert the product commits.
4. A fix makes the test deterministic and finds the root cause. Not allowed: retries, a longer timeout alone without a named cause, a skip, fewer assertions. An unreproducible test gets its likely cause fixed and is listed as "not reproduced". Undo: n/a.
5. Proof per the issue's "Proof" section (repeat counts locally, one `workflow_dispatch` run of `ci` on the branch with all three e2e jobs green, the PR's own run green).
6. Known from PR #769: #729 and #730 (D24) are fixed there; #675 (R9-S10) and #778 appeared in its runs; Vitest R16-S5, matching R1-S6 and numeric R1-S8 failed in its dispatch run 50204044363; the `LiveEventClosingApiTest` split showed 6 failures locally with no found cause (`.agents/reports/ci-fast-pr-pipeline/clarify-2.md`, R14).
7. Time: the engineer merges both PRs in the morning. Work is ordered by how often a test fails (most frequent first); anything left is listed in the PR block "Parked" and stays in #779 (the PR then says "Part of #779").

Decided by the orchestrator in the unattended run (each the option easiest to undo):

8. Research angles: (B) backend, (U) Vitest, (E1) Playwright test mechanics (#653, #664, #680, #705, #745, #759), (E2) focus, keyboard and product behaviour (#623, #647, #675, #691, #711, #746, #778). Routine.
- E2-a: R1-S25 (#711) is listed as "not reproduced" with the pending-focus fix as its likely fix. Reason: no failure line exists and 372 local runs passed. Routine. Undo: add a trace run.
- E2-b: the sibling `items.spec.ts` R8-S27 "saved" is fixed with the LeaveGuard change (same cause, same files). Routine. Undo: drop the test edit.
- D-B1 (Engineer must look): API `Instant` fields are serialised with exactly 3 fraction digits, because the spec already says "ISO-8601 instant with milliseconds" and a 000 ms instant came out as `...:05Z`. The API output format changes for instants at .000. Undo: revert the serializer configuration.
- D-B2 (Routine): #721 awaits an end state with a test-side latch counted down in the spied collaborator after the publish; a package-private observation hook in `backend/src/main` (no behaviour change) only if no test-side signal works, with the reason in Proofs. Not a reorder of `release()`/`removeEntry` (a behaviour change). Undo: remove the hook if one was added.
- D-U1 (Routine): Vitest class B (focus after Add lost to a stale passive-effect flush) is fixed in the product: the focus step moves to `useLayoutEffect` in the four item Editors with the pattern (matching, numeric, test, true-false; no other Editor has it), not a test-only `act` flush. No visible change. Undo: revert the hook type.
- D-U2 (Engineer must look if a test flow changes): class C (CPU cost: true-false R2-S3, test Editor R1-S4) lowers the test's cost without changing its THEN (a seeded list where the GIVEN allows); if the GIVEN does not allow it, an explicit per-test timeout with a comment naming the measured cost. Undo: revert the test.
- D-U3 (Routine): spies and probes in test files move to `useLayoutEffect`; focus asserts use `waitForFocus` on the named element.
- D-U4 (Routine): #624 stays its own issue; `CourseStudents.test.tsx:1031` gets the `waitForFocus` fix here; the PR says #624 is reduced, not closed.
- D-E1 (Routine): `frontend/src` is touched beyond tests (`LessonPage.tsx`, `LeaveGuard.tsx`, item Editors), so the `frontend-spec-critic` runs. UI design: none, no screenshots.
- D-B3 (Engineer must look): the 6 failures of the `LiveEventClosingApiTest` split (PR #769) need a real attempt at the cause (36 runs with the failure output and the pairing of the two forks kept). If none is found, the split is NOT reverted, because the engineer's written #769 decision was "разбить и распараллелить, выяснить причину падения и пофиксить"; the case is listed "not reproduced" in Proofs with the captured output and stays in #779. Reason: a revert would contradict that decision. Undo: revert the split in a later PR.
- D-S1 (Routine, from the spec critique): the `beforeunload` fix is `useLayoutEffect` with `[unsaved]`, not a listener mounted always (a page with nothing unsaved keeps no listener, so no back/forward-cache change). The pending-focus hook comes with a classification of the 19 assignment sites. The `instance` field stays in the compared text with its UUIDs replaced by a fixed token. API instants are truncated, not rounded, to 3 digits (a sub-millisecond test). Each inferred-cause fix records "fails N/M before, 0/M after" in Proofs or is listed "not reproduced". The load recipe is N CPU burners (`yes > /dev/null &`, N = cores). Undo: n/a (the artifacts).
- Review findings of PR #769: the engineer pasted 7 findings (verbatim in `.agents/reports/flaky-tests-fix/review-769.md`): F1 `EditorPane.tsx` `keepFieldClear` scrolls on pointer-down focus and can lose a click; F2 `ItemPicker.tsx` `pressingPanel` can stay true after press, drag out, release; F3 the window-focus-back guard relies on `document.hasFocus()` inside the blur event; F4 `scripts/flow/main-red` passes the test name as raw search syntax and can open duplicate issues; F5 `SseStream.readThroughComments` counts buffered keepalives, so "nothing came" checks end early; F6 the live tests' negative windows are much shorter and `readQuiet` returns silently on timeout; F7 `JobPollerGuardTest` "Shutdown does not interrupt a running handler" can pass without checking. Decided by the main agent on the engineer's delegation: fixed in #780 as their own slice (task group 10, done first) with commits prefixed `flaky-tests-fix: review of #769:`, so they can be cherry-picked onto `ci-fast-pr-pipeline`. Reason: #780 is a stacked child, a restack cannot handle a parent that moved, and one orchestrator works at a time. Each finding is first verified against the code; a wrong finding is not fixed and is listed with the reason. Making the live tests' negative windows correct makes the backend suite slower; accepted (correct negative checks before speed); the CI `Test` step time is measured and recorded in Proofs. Engineer must look. Undo: revert the slice commits.
  - Later the engineer decided, in his own words, "сделай правки в 769ю": the 7 fixes are made for PR #769 (branch `ci-fast-pr-pipeline`, commits 3807ce88, 85560112, 77686f0e, df56e579, pushed by the main agent) and arrive in #780 through the parent branch; #780 carries cherry-picks of the same commits until `origin/ci-fast-pr-pipeline` is merged into it. All 7 were confirmed and fixed (F4: `scripts/flow/flake` had the same defect and was fixed too). Engineer must look. Undo: revert the four commits.
- Code phase, 4.1 narrowed to focus after Add only: moving the whole `focusNext` effect to `useLayoutEffect` broke the Remove focus (true-false R2-S9, numeric R1-S9, test R1-S10) because the closing dialog hands focus back after a layout effect; a separate `focusAdded` slot and layout effect cover Add (and the test Editor's "Add option"). Routine. Undo: revert the `focusAdded` slot.
- Code phase, 7.1 and 6.4: per-test 30 s timeouts with the measured cost in a comment (D-U2) for true-false R2-S3, numeric R1-S4, matching R1-S4, LessonPage R17-S5, true-false R3-S12; no flow change. The last two were new records found in this run (commented on #779). Engineer must look (changed existing tests, timeouts). Undo: revert the timeouts.
- Code phase, R8-S9 regression of 3.1, found by the full Playwright run and fixed (60d7cf1a): a slot set from a passive effect while the delete dialog is open now runs in that effect pass (`setOnScreen`), only for the `unknownSelection` effect. Routine. Undo: revert 60d7cf1a.
- Code phase, 8.2: no hook in `backend/src/main` was needed (D-B2 fallback unused): the test waits for the publisher thread to be BLOCKED. Routine. Undo: revert the test change.
- Code phase, 8.4: cause found for local live-test failures: on macOS a test Tomcat bound to the wildcard address can get a port a Gradle daemon holds on 127.0.0.1, so `localhost` reaches the daemon ("header parser received no bytes"); fix `server.address=127.0.0.1` in `application-test.properties`; 36/36 after. Not shown that #769's original 6 failures were this cause; the split stays. JoinLink R11-S7 not reproduced, fixed by inference (same mechanism). Engineer must look (D-B3 resolved by a found cause, partly inferred). Undo: remove the property.
- Code phase, R36-S23: a first version repeated the swipe inside `toPass()`; the test-diff reviewer ruled it a retry (reviewer-1 F1), so it became one gesture per pass with a wait for the first swipe to finish (46f24cb3); that version hung on CI (code-gate-reviewer-1 F1: an unawaited `scrollend` listener raced the gesture) and was fixed again; see Proofs. Engineer must look. Undo: revert the rail.spec.ts commits.
- Any changed existing test is listed under "Engineer must look" in the PR (no fewer assertions, no changed THEN is checked by a fresh `reviewer` before the code gate).

## Out of Scope

- #624 (the full Vitest suite under load) stays open.
- A reorder of `release()` before `removeEntry` in `InProcessLiveEventHub`.
- Spring context merging (#732), the `ItemPicker.tsx` Escape scope (works only inside the picker; fine as is).
