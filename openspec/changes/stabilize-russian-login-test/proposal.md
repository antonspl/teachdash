# Proposal

## Clarifications

1. Should the login error mock use the existing route-aware helper? Yes. Scope the simulated error to `POST /api/auth/login`.
2. How should the test exercise the race? Dispatch `online` with the mock armed and wait for the reachability request `GET /api/me` with `credentials: 'omit'` before submitting the generic error case. Keep the localization assertions and the `web-client/R15-S3` scenario ID.
3. What is in scope? The login-message test in `frontend/src/ruPages.test.tsx`. Production code and the product specification are outside this change.

## Research

The agreed research angle was whether the reachability request could consume the one-shot response for login. Injecting an `online` event reproduced the CI assertion from #259 with the current mock. The same probe passed when the login response was scoped to its route.

## Why

In #261, a background request can consume the mocked login error and make the Russian login-message test report a false failure.

## What Changes

- Scope test responses to the login endpoint and reproduce the competing reachability request deterministically.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None.

## Impact

One frontend Vitest case.
