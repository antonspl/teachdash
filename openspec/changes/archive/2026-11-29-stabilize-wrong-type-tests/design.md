# Design

## Context

`ApiExceptionHandler` returns a `ProblemDetail` with `code` and an exact list of field errors. Spring also includes the request path as `instance`. The rename and lesson creation paths contain a course UUID. The API error requirement forbids echoing the rejected value, and the two scenarios send the number `123`.

## Goals / Non-Goals

Keep the numeric no-echo assertions sensitive across the response payload and reproduce the UUID collision in the two existing scenarios. The design is limited to test data and assertions in the two classes.

## Decisions

- Parse the HTTP 400 response as JSON for the `123` assertion. Exclude only the top-level `instance` property when it matches the request path. Check all remaining content for `123`, including numeric, quoted, and embedded text forms. A field-specific `rejectedValue` check alone would miss echoes in `detail` or other properties.
- Use a fixed course UUID containing `123` in each affected scenario via the existing test fixture overload. The requests still send numeric `123`; the normal test run will exercise the same collision that made the previous assertion flaky.
- Reuse the test stack and fixture helpers. The change requires zero new dependencies and zero Flyway migrations.

## Risks / Trade-offs

The excluded value could itself contain an echo if altered. Limit the exclusion to an exact match of the expected route, and check the remaining payload, including nested fields, with the same numeric no-echo assertion.

## Migration Plan

The updated tests run through the existing backend test job. A revert restores the old test checks and fixtures.
