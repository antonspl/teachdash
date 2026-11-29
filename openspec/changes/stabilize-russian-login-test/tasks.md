# Tasks

## 1. Russian login-message test

- [ ] 1.1 Scope the failure mock to `POST /api/auth/login` in the existing `web-client/R15-S3` login-message test. For its generic error case, dispatch `online` and observe a new reachability `GET /api/me` with credentials omitted before submitting. Keep the localization assertions and scenario ID. Verify that the probe reproduces the failure with the original one-shot mock and that the updated `ruPages.test.tsx` passes. Record the results in the PR.

## Workflow follow-up

- Ask the engineer to approve the spec gate before changing the test.
- Request the code gate after implementation and verification.
- Archive the change in the same PR and mark it ready for final code-owner review after code approval.
