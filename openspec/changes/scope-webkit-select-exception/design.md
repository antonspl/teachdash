# Design

## Context

The Playwright scenario collects console errors, HTTP failures, failed requests, and page errors from the login and not-found pages in one array. The existing anonymous `/api/me` exception is independent of the WebKit native-select exception.

## Goals / Non-Goals

Keep both pages under the existing final assertion. Preserve the listeners, security-header checks, and exact WebKit message allowlist. This change adds no dependencies or Flyway migrations.

## Decisions

- Record the length of the problem array immediately before navigating to `/no-such-page`, after the existing login checks and the native-select lookup. Apply the existing WebKit and native-select predicate only to messages recorded before that index. The login page owns the native-select exception, so one boundary suffices.
- Leave listeners active throughout both navigations so the final assertion sees all other problems, including every problem collected after the boundary.

## Risks / Trade-offs

If a login warning arrives after the boundary, the test reports it. Capture the boundary after the existing login rendering and icon checks to give login events time to reach the listener.
