# Tasks

## 1. Failing tests

- [ ] 1.1 Add stubs so the tests compile and fail at their THEN step: `LinkPayload`, `LinkStudentView` and `LinkItemType` (code `link`; `studentView` and `extraChecks` return a placeholder, each marked STUB), and the URL constraint with a validator that accepts everything (STUB) in `common/validation/`; no migration; verify with `./gradlew compileTestJava`. List the stubs (temporary) in the PR description
- [ ] 1.2 Add the test helper `items/support/LinkPayloads` (payload builders, the 2000-character URL, the 200- and 1000-letter and emoji values)
- [ ] 1.3 Write tests for item-link R1-S1 to R1-S7 in `items/api/LinkItemTest` (helpers of `ItemApiTest`, as in `FreeTextItemTest`) with the scenario ID in `@DisplayName` and `// given`, `// when`, `// then`; verify each fails at its THEN step
- [ ] 1.4 Write tests for item-link R1-S8 to R1-S10 in `items/domain/link/LinkItemTypeTest` (unit level; the application JSON mapper for R1-S8); verify each fails at its THEN step
- [ ] 1.5 Write tests for item-link R2-S1 to R2-S14 in `items/api/LinkPayloadTest` (as `FreeTextPayloadTest`); verify each fails at its THEN step
- [ ] 1.6 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test whose behaviour is missing fails at its THEN step, not in setup (tests whose behaviour the generic code already provides are expected green on the stubs), and every scenario ID has a test

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation (backend)

- [ ] 3.1 The URL constraint and validator in `common/validation/` (design D3: a string scan over code points, no `java.net.URI`) and the blank-when-present constraint for `note` (design D2, reported as `REQUIRED`); `LinkPayload` with `@NotBlank @Size(max = 2000)` and the URL constraint on `url`, `@NotBlank @Size(max = 200)` on `title`, the blank constraint and `@Size(max = 1000)` on `note`; verify that the scenarios whose errors come only from Bean Validation or JSON reading pass
- [ ] 3.2 Verify the blank-before-length order (R2-S2, R2-S9, R2-S10) and the combined errors of R2-S13 pass; `LinkItemType` has no `extraChecks` rule
- [ ] 3.3 `LinkStudentView` (`@JsonInclude(NON_NULL)`, key order `url`, `title`, `note`) and `LinkItemType.studentView` as an allowlist throwing `IllegalStateException` on corrupt data; verify R1-S8 to R1-S10 pass
- [ ] 3.4 Verify add, edit, list and scoping work with no other change (R1-S1 to R1-S7); check that no URL, title or note is logged or fetched (constitution section 5) and that no `rejectedValue` carries the URL
- [ ] 3.5 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## Workflow follow-up

- Code review gate: the `code-gate-reviewer` runs, then the engineer approves the code in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test. At archive, write the Purpose line of the new `item-link` main spec.
- Mark the PR ready for the final review by a code owner other than the engineer.
