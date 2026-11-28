# Tasks

## 1. Failing tests

- [x] 1.1 Add stubs so the tests compile and fail at their THEN step: `VideoPayload`, `VideoStudentView` and `VideoItemType` (code `video`; `studentView` returns a placeholder marked STUB; an `extraChecks` stub was not needed: the type has no such rule), the YouTube parser and the YouTube url constraint with a validator that accepts everything (STUB) in `items/domain/video/`; no migration; verify with `./gradlew compileTestJava`. List the stubs (temporary) in the PR description
- [x] 1.2 Add the test helper `items/support/VideoPayloads` (payload builders, the 2000-character URLs, the 200-letter and emoji titles)
- [x] 1.3 Write tests for item-video R1-S1 to R1-S7 in `items/api/VideoItemTest` (helpers of `ItemApiTest`, as in `LinkItemTest`) with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; verify each fails at its THEN step
- [x] 1.4 Write tests for item-video R1-S8 to R1-S11 in `items/domain/video/VideoItemTypeTest` (unit level; the application JSON mapper for R1-S10); verify each fails at its THEN step
- [x] 1.5 Write tests for item-video R2-S1 to R2-S13 in `items/api/VideoPayloadTest` (as `LinkPayloadTest`); verify each fails at its THEN step
- [x] 1.6 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test whose behaviour is missing fails at its THEN step, not in setup (tests whose behaviour the generic code already provides are expected green on the stubs), and every scenario ID has a test

## 2. Test review

- [x] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [x] 3.1 Extract the forbidden-character check of `HttpUrlValidator` into a public static helper (no behaviour change; the item-link tests stay green), then `YoutubeUrlParser` in `items/domain/video/` (design D3 and D4: a string scan, no `java.net.URI`; host, path, `v`, id and start time rules; self-contained) and the YouTube url constraint with its validator, reported as `INVALID_FORMAT`; verify that R2-S4 to R2-S8 pass
- [x] 3.2 `VideoPayload` with `@NotBlank @Size(max = 2000) @HttpUrl` and the YouTube constraint on `url`, `@NotBlankIfPresent @Size(max = 200)` on `title`; verify the blank-before-length order (R2-S2, R2-S9), the combined errors of R2-S12 and R2-S1 to R2-S3, R2-S10, R2-S11 and R2-S13 pass; `VideoItemType` has no `extraChecks` rule
- [x] 3.3 `VideoStudentView` (`@JsonInclude(NON_NULL)`, components `provider`, `videoId`, `startSeconds`, `title`) and `VideoItemType.studentView` as an allowlist using the same parser and throwing `IllegalStateException` on corrupt data; verify R1-S8 to R1-S11 pass
- [x] 3.4 Verify add, edit, list and scoping work with no other change (R1-S1 to R1-S7); check that no URL or title is logged or fetched (constitution section 5) and that no `rejectedValue` carries the URL
- [x] 3.5 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## Workflow follow-up

- Code review gate: the `code-gate-reviewer` runs, then the engineer approves the code in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test. At archive, write the Purpose line of the new `item-video` main spec.
- This PR is stacked on #256 (`item-link`) and must merge after it.
- Mark the PR ready for the final review by a code owner other than the engineer.
