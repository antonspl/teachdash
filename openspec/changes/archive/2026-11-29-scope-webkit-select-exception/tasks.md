# Tasks

## 1. Scope the Playwright exception

- [x] 1.1 Apply the existing WebKit native-select exception only to problems collected before the not-found navigation in `frontend/e2e/skeleton.spec.ts`. Preserve the scenario ID, listeners, allowlist, and assertions. With the stack running, run `npm run test:e2e -- e2e/skeleton.spec.ts -g 'web-client/R8-S1' --project=phone-safari --project=desktop-chromium` from `frontend/`.
- [x] 1.2 Temporarily emit one exact allowlisted message as a console error on the not-found page and wait for the listener to receive it. In `phone-safari`, verify that the original filter passes with the probe and the updated filter fails at the final problem assertion. Remove the probe, rerun the targeted scenario on both projects, and record the results in the PR. Run the standard Playwright suite and scenario coverage check for the code gate.

## Workflow follow-up

- Obtain spec gate approval before editing the Playwright test.
- Request the code gate with the recorded verification results.
- Archive the change in the same PR after code approval and mark it ready for final code owner review.
