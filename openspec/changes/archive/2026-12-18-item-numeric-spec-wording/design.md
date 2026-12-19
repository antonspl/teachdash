# Design

## Context

Issue #754. See proposal.md for the motivation and the decisions. The change edits spec text only: 14 MODIFIED requirements, no code.

The code is the source of truth for `item-numeric` R2: `NumericQuestion.java` has only `@Pattern` on `answer` and `tolerance` (1-15 integer digits, 1-10 fraction digits), so a number with too many digits fails as `INVALID_FORMAT`, as R2-S8 and R2-S9 already say. `TOO_LONG` comes from the length checks on `text` and `unit` and from the question count. The student lesson endpoint serves `studentView` for every item type (`StudentLessonService.java:97-110`), so the sentence "No student endpoint yet (#125): unit scenarios only." is wrong everywhere it stands.

## Decisions

1. **R2 wording.** `item-numeric` R2 keeps its rules and says that a bad number and a number with too many digits are `INVALID_FORMAT`, and that `TOO_LONG` is for `text`, `unit` and the question count (the statement is 495 characters, under the 500 limit that `--strict` checks). To stay under 500 the statement is shortened in other places without changing a rule ("1 to 25" to "1-25", "when present non-blank" to "non-blank if present", the digit rule written as "1-15 digits, optional "." and 1-10 digits", "-0" of the tolerance "fails"). All R2 scenarios stay as they are.
2. **The stale sentence.** In 13 requirements the sentence is deleted and the one GIVEN with "(unit level: there is no student endpoint yet)" says "(unit level)". The scenarios still test `studentView` at unit level, which is true.
3. **Copy safety.** Each delta block is the whole requirement from `main`, built by a script from the main spec; a diff per requirement shows only the edits above (two changed lines per requirement, one for `item-numeric` R2).
4. **Tests: none (option A).** No scenario ID is added or removed and no THEN changes; the existing tests already cover the scenarios (R2-S8 and R2-S9 for `INVALID_FORMAT`). Constitution §2 Red needs missing behaviour, so no test can be red: there is no pass 1, no stubs, no migrations, no Tests gate request and no pass-1 reviewer, and existing tests are not touched. The PR template Tests box stays unticked, as in #628. `gate-check archived` asks for a tests approval only if a Tests request or approval exists or the diff touches `backend/`, so the diff must stay under `openspec/` (and `.agents/reports/`).
5. **Flow.** Spec gate, then the code phase (phase (b) tests is skipped; no production code), code gate, archive (the deltas are synced into `openspec/specs/`).
6. **Proof in the code phase.** `openspec validate item-numeric-spec-wording --strict` and `scripts/check-scenario-coverage.sh` pass; `git diff --stat origin/main...HEAD` shows nothing outside `openspec/`; the `code-gate-reviewer` reviews the PR.

## Risks / Trade-offs

- A MODIFIED requirement replaces the whole one at archive, so a changed word in a copy would silently change `main`: the per-requirement diff against `main` guards this. A concurrent change to the same requirements would conflict at archive; none is open.
- No migrations, no new dependency, no new stub.
