# Tasks

## 1. Failing tests

- [ ] 1.1 Write the test for accounts R26-S1 with a test-only controller and a test-only `@ExceptionHandler` that throws (design D6); `@DisplayName("[accounts/R26-S1] ...")`
- [ ] 1.2 Write the test for accounts R26-S2 with a trigger failing only the first session update (as in #23), asserting the error log line;  `@DisplayName("[accounts/R26-S2] ...")`
- [ ] 1.3 Write the tests for accounts R27-S1 and R27-S2 (design D6); `@DisplayName("[accounts/R27-Sn] ...")`
- [ ] 1.4 Write the tests for accounts R28-S1 to R28-S4 on the endpoints each scenario names
- [ ] 1.5 Run `./gradlew test` and `scripts/check-scenario-coverage.sh`; verify every new test fails at its THEN step, not in setup. Apply the pass-1 rule (design D7): a test green before the fix drops its scenario and requirement part from the change and is logged in the PR

## 2. Test review

- [ ] 2.1 Engineer approves tests in the PR. HARD STOP: no production code before approval

## 3. Implementation

- [ ] 3.1 Catch `ServletException` in `LastResortErrorFilter` (design D1) and answer the coded 500 in `handleExceptionInternal` for every status-500 response without `detail` and log it at error level (design D2); verify R26 tests pass
- [ ] 3.2 Anchor `SessionRevocationFilter` after `CsrfFilter` in `SecurityConfig` (design D3) and state the 403-before-401 consequence in a code comment only if non-obvious (design D4); verify R27 tests and the accounts R4 and R6 tests pass
- [ ] 3.3 Add `@MinCodePoints` and its validator, use it in `BcryptPassword` in place of `@Size(min = 8)`, and map its violation to `TOO_SHORT` (design D5); verify R28 tests and the existing R7-S5 and join tests pass
- [ ] 3.4 Run `./gradlew cleanTest test` and `scripts/check-scenario-coverage.sh`; verify the full suite is green and the approved tests are unchanged

## Workflow follow-up

- Code review gate: the Opus review runs, then the engineer approves the code in the PR.
- Archive in the same PR, after confirming every scenario ID has a matching test.
- Mark the PR ready for the final review by a code owner other than the engineer.
