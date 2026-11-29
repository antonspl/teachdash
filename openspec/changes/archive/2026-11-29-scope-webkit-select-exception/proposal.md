# Proposal

## Clarifications

1. What is in scope? The engineer selected #210 as a small frontend change. Limit the change to the existing Playwright test, verify it in WebKit, and keep the `web-client/R8-S1` scenario ID. Product behavior and product specs are out of scope.

## Research

The agreed angle was how to scope the existing exception to login and prove that a CSP error on the not-found page still fails the test. The spec permits two exact WebKit messages when the login page has a native select. The test checks for the select only on login but applies the exception to the messages collected across both navigations. The login phase ends immediately before the test navigates to `/no-such-page`.

## Why

The shared exception can hide a CSP error on the not-found page when its text matches an expected WebKit message from login. [Issue #210](https://github.com/antonspl/teachdash/issues/210)

## What Changes

- Apply the WebKit native-select exception only to messages collected during the login phase.
- Verify in WebKit that the same message on the not-found page fails the existing assertion.

## Capabilities

This test tooling change uses `skip_specs: true` under constitution §1. The existing `web-client/R8-S1` scenario covers the behavior.

## Impact

One Playwright scenario in `frontend/e2e/skeleton.spec.ts`.
