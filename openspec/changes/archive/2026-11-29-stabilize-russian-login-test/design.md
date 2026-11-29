# Design

## Context

`ruPages.test.tsx` queues each login failure with `mockImplementationOnce`. The login page's reachability hook also uses `fetch` and issues `GET /api/me` when the browser comes online. If that request takes the queued response, the following login request receives the mock's default `INTERNAL_ERROR`.

## Goals / Non-Goals

Keep the existing Russian login-message coverage reliable when the reachability check runs. Limit the change to that test. There are no new dependencies or Flyway migrations.

## Decisions

- Use the existing `backend` helper to serve each simulated failure only for `POST /api/auth/login`.
- After arming the generic login failure, dispatch `online`. Wait until a new `GET /api/me` with `credentials: 'omit'` has occurred before submitting the form. Inspect calls made after recording the starting point so an earlier request cannot satisfy the wait.
- Preserve the test title and its existing assertions for Russian messages and the absence of English copy.

## Risks / Trade-offs

The regression trigger must run before form submission to exercise the competing request. Wait on the observed request to make the ordering independent of runner speed.

UI design: none, the change only isolates the login test's network mock and does not change rendered UI.
