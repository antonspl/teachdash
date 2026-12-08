# Profile page: focus after a request, inline password errors, steady Show/Hide toggle

## Clarifications

Source: issue #206 (redesign step 8) and `.agents/reports/ui-profile-page/frontend-researcher-1.md`. The engineer's decisions, as given:

1. G1 is in scope for #206. Focus after Save / Change password: option C. When the request ends, focus returns to the control that had it when the request started, or to the submit button after a successful password change; the focus that web-client R17 puts on a field with an error is not overridden. Fields stay disabled while sending (web-client R13-S4 and `selectArrow.spec.ts` stay as they are).
2. Empty password fields: option B. `noValidate` on the password form and an inline `fieldErrors.REQUIRED` under each empty field, the first empty field focused; no new i18n keys. Login and set-password keep the browser bubble until #165. This covers the profile part of #165; #165 stays open.
3. Save and Change password both stay primary: `design-code#Button roles`, one primary per group (the design code wins over refactoring-ui's one per view).
4. Column width: keep as is (576px from `.page`; `.page` is not widened).
5. Add `text-wrap: balance` to `Title` and the `Section` heading (shared CSS; it reaches every page that uses them).
6. Out of scope: converting outer margins to gap in shared components; a persistent password-rule hint; the #212 language-name sort.
7. Fold #247: the Show/Hide toggle keeps a constant width and the input does not shift when it switches, in en and ru, desktop and 360; scenarios cover the profile page and also login and set-password (shared `PasswordInput`). This change closes #247 as well as #206.
8. Screenshots: desktop 1280x800, teacher, en: `/profile` default; the password form after an empty submit; a crop of the profile form after a save with the success banner and focus on Save; plus one full-screen 360 ru `/profile` shot. Other 360 and ru coverage goes to tests and the live check. No "before" set.

## Research

- **frontend-researcher-1 (profile page against the design code).** The page already follows the design code (title bar, intro, banners, labels, fields, select, buttons, busy labels, spacing, width, no horizontal scroll at 360 in en and ru). Real gaps: G1 focus falls to `<body>` in Chromium during and after Save and Change password because both forms disable their fields while sending; G2 `PasswordForm` has no `noValidate`, so an empty submit shows the browser bubble instead of the inline `fieldErrors.REQUIRED` that `ProfileForm` shows; G3 `Title` and the `Section` heading have no `text-wrap: balance`. Report: `.agents/reports/ui-profile-page/frontend-researcher-1.md`.
- **Fold research (no report file).** Fold #247 only: the password Show/Hide toggle (`frontend/src/ui/PasswordInput.tsx`) changes width when its label switches and shifts the input; `PasswordInput` is shared with the login and set-password pages, so one component fix covers all three; the merged #197 has the Button stacked-label technique the fix can reuse. #246, #165 (except the profile part), #213, #154, #44, #244 and #212 stay separate. The researcher saw no shift on the page while the issue claims one: the implementer first confirms the shift on current main (en and ru, desktop and 360); if it does not reproduce, requirement web-client R45 still pins the constant width with a test.

## Why

Issue #206 asks for the profile page to follow `design-code.md` on desktop and at 360, in en and ru, with screenshots in the PR. The page is almost compliant; the three gaps above are the remaining departures. #247 is the same toggle that the profile page shows.

## What Changes

- After Save or Change password ends, focus returns to a named control instead of `<body>` (web-profile R5).
- The password form validates inline: an empty field shows the translated `fieldErrors.REQUIRED` under it and the first empty field takes focus; no browser bubble (web-profile R6).
- The Show/Hide toggle keeps one width and the input does not shift, on the profile, login and set-password pages (web-client R45).
- `Title` and the `Section` heading get `text-wrap: balance` (web-client R46).

## Capabilities

### New Capabilities

- `web-profile` R5 (focus after a request ends) and R6 (empty password fields).
- `web-client` R45 (steady password toggle) and R46 (balanced headings).

### Modified Capabilities

None. R3 (Change password), R2, web-client R13-S4, R14-S12, R17-S3, R17-S8, R29-S7 and R30-S8 keep their text; see design.md for the scenarios and tests that touch them.

## Impact

Frontend only: `ProfileForm.tsx`, `PasswordForm.tsx`, `PasswordInput.tsx` (and a small CSS rule), `Title.module.css`, `Section.module.css`, their tests and Playwright specs. No backend, API, migration, dependency, i18n key or design token change. `FRONTEND_CAPABILITIES` already lists `web-profile` and `web-client`. Closes #206 and #247; #165 stays open for login and set-password.

## Out of scope

- Converting outer margins to `gap` in shared components; a persistent password-rule hint; the #212 language-name sort.
- Widening `.page` or changing the column width.
- Stopping the fields from being disabled while sending.
- Inline REQUIRED errors on login and set-password (#165).
- #246, #213, #154, #44 and #244.
