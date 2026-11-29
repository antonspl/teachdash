# Proposal

## Clarifications

1. **Which checks should change?** The engineer agreed to fix the numeric no-echo checks in `CreateLessonTest` and `RenameCourseTest`. Both checks must still detect a rejected value echoed in the HTTP 400 response and tolerate `123` inside the course UUID.
2. **Is separate research needed?** The engineer agreed to proceed without a separate research phase.
3. **Is API behavior in scope?** The engineer agreed to a test-only fix. API behavior, production code, and existing scenario definitions are out of scope.

## Why

The two tests search the whole response for `123`. A course UUID can contain those digits in the Problem Details `instance` path, causing a valid response to fail the assertion. [Issue #180](https://github.com/antonspl/teachdash/issues/180)

## What Changes

- Stabilize the no-echo checks for `lessons/R1-S6` and `courses/R5-S11` and exercise the UUID collision deterministically.
- Retain the rejected `123` input, the checks for other rejected values, and the existing HTTP status, validation error, and stored-state assertions.

## Capabilities

This test tooling change uses `skip_specs: true` under constitution §1. The existing `lessons`, `courses`, and `api-errors` specs cover the behavior.

## Impact

Implementation is limited to `CreateLessonTest` and `RenameCourseTest`.
