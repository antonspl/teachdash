# Tasks

## 1. Failing tests

- [x] 1.1 Add stubs so the tests compile and fail at their THEN step: `EmbedPayload`, `EmbedStudentView` and `EmbedItemType` (code `embed`; `studentView` returns a placeholder marked STUB), `EmbedUrlParser` and the embed url constraint with a validator that accepts everything (STUB) in `items/domain/embed/`; no migration; verify with `./gradlew compileTestJava`. List the stubs (temporary) in the PR description
- [x] 1.2 Add the test helper `items/support/EmbedPayloads` (payload builders, the 2000-character urls, the 200-letter and emoji titles)
- [x] 1.3 Write tests for item-embed R1-S1 to R1-S7 and R1-S11 in `items/api/EmbedItemTest` (helpers of `ItemApiTest`, as in `VideoItemTest`) with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; verify each fails at its THEN step
- [x] 1.4 Write tests for item-embed R1-S8 to R1-S10 in `items/domain/embed/EmbedItemTypeTest` (unit level; the application JSON mapper for R1-S9); verify each fails at its THEN step
- [x] 1.5 Write tests for item-embed R2-S1 to R2-S13 in `items/api/EmbedPayloadTest` (as `VideoPayloadTest`); verify each fails at its THEN step
- [x] 1.6 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test whose behaviour is missing fails at its THEN step, not in setup (tests whose behaviour the generic code already provides are expected green on the stubs), and every scenario ID has a test

## 2. Test review

- [x] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [x] 3.1 `EmbedUrlParser` in `items/domain/embed/` (design D3: a string scan, no `java.net.URI`; the shared `HttpUrlValidator.hasForbiddenCharacter`; host, path, id and query rules per provider; self-contained) and the embed url constraint with its validator, reported as `INVALID_FORMAT`; no change to any shared class; verify that R2-S4 to R2-S8 pass
- [x] 3.2 `EmbedPayload` with `@NotBlank @Size(max = 2000) @HttpUrl` and the embed constraint on `url`, `@NotBlank @Size(max = 200)` on `title`; verify the blank-before-length order (R2-S2, R2-S9), the combined errors of R2-S12 and R2-S1 to R2-S3, R2-S10, R2-S11, R2-S13 and R1-S11 pass; `EmbedItemType` has no `extraChecks` rule
- [x] 3.3 `EmbedStudentView` (components `provider`, `embedId`, `title`) and `EmbedItemType.studentView` as an allowlist using the same parser and throwing `IllegalStateException` on corrupt data; verify R1-S8 to R1-S10 pass (one fixed message in R1-S10)
- [x] 3.4 Verify add, edit, list and scoping work with no other change (R1-S1 to R1-S7); check that no url or title is logged or fetched (constitution section 5) and that no `rejectedValue` carries the url
- [x] 3.5 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## 4. Access check (constitution section 10), before the final review

- [ ] 4.1 HARD STEP, manual, by the engineer (constitution section 10: Wordwall and LearningApps are other external services the browser must reach): for each provider, open a sample embed in an iframe from a Russian fixed-line connection and from the EU, and record the result per provider and place in the PR description. The same step confirms the real id formats (Wordwall 32 lowercase hex, LearningApps 4-32 letters and digits) and the Wordwall language-segment format (`/<lang>/embed/<id>`) and the iframe templates (design D5); a wrong bound is corrected in the spec, parser and tests. A provider that fails in either place is removed from the allowlist before the final review, with its host entry in the parser, its scenarios in the spec and its tests, and the PR says so. No final review before this step is recorded

## 5. Review fixes (PR #258)

Findings: Wordwall urls may carry a language segment (`/ru/embed/<id>`); the URL scanning shared by `YoutubeUrlParser` and `EmbedUrlParser` is extracted; `NotBlankIfPresent` text in the proposal fixed (the title is `@NotBlank`).

- [x] 5.1 Tests: add the Wordwall language-segment cases (R1-S8 sixth payload, R2-S4 `/ru/` and `/pt-br/`, R2-S7 `/RU/`, `/rus/`, `/ru/en/`, `//embed/`); verify they fail first
- [ ] 5.2 Code: accept one optional language segment (`[a-z]{2}` or `[a-z]{2}-[a-z]{2}`) before `/embed/` in `EmbedUrlParser`; verify the new tests pass
- [ ] 5.3 Code: extract the URL scanning shared by `YoutubeUrlParser` and `EmbedUrlParser` into one helper in `common/validation`; verify the YouTube and embed tests stay green and unchanged

## Workflow follow-up

- Code review gate: the `code-gate-reviewer` runs, then the engineer approves the code in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test and the access check of 4.1 is recorded. At archive, write the Purpose line of the new `item-embed` main spec.
- This PR is stacked on #257 (`item-video`) and #256 (`item-link`) and must merge after both.
- Mark the PR ready for the final review by a code owner other than the engineer.
