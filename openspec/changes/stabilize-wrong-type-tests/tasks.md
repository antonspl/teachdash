# Tasks

## 1. Stabilize backend wrong-type checks

- [ ] 1.1 Update `CreateLessonTest` (`lessons/R1-S6`) to use a fixed course UUID containing `123` and apply the numeric no-echo check described in the design. Run the scenario and verify that the numeric response has `123` in its `instance` path while its status, validation errors, no-echo and no-lesson checks pass. Keep the list and boolean checks.
- [ ] 1.2 Update `RenameCourseTest` (`courses/R5-S11`) the same way. Run the scenario and verify that the numeric rename response has `123` in its `instance` path, and that all four rename and create responses pass the existing status, validation error and boolean checks as well as the updated numeric check. Keep the course title and count checks.
- [ ] 1.3 Verify both numeric assertions reject an echoed value. Temporarily inject `123` into a non-`instance` property of the parsed test response, run the affected scenarios and confirm they fail at the no-echo assertion. Remove the probe and rerun the two test classes. Record both outcomes in the PR.
- [ ] 1.4 Run `cd backend && ./gradlew cleanTest test` with Docker available and run `scripts/check-scenario-coverage.sh` from the repository root. Record the results in the PR along with the targeted checks and the deterministic UUID used.

## Workflow follow-up

- Request the code review gate after independent review and record the verification results in the PR.
- Archive the change in the same PR after code approval.
- Mark the PR ready for final code owner review.
