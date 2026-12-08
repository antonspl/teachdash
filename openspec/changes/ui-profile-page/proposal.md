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
8. Screenshots: desktop 1280x800, teacher, en: `/profile` default; the password form after an empty submit; a crop of the profile form after a save with the success banner and focus on Save; plus one full-screen 360 ru `/profile` shot. Other 360 and ru coverage goes to tests and the live check. No "before" set. (Two crops are added by decision 12.)

Fix round after the spec critic (`.agents/reports/ui-profile-page/frontend-spec-critic-1.md`), the engineer's decisions:

9. Focus restore (F1, F2, F9): an effect-based restore (in the forms, or by extending `useFieldErrors`, which already has `submitActive`) that runs once the fields are enabled again, not in the `finally`; a pending R17 focus wins whatever the effect order. When no form control had focus at the start of the request (Safari and Firefox on macOS and touch do not focus a clicked button), the submit button is remembered as the target. A phone-safari click scenario is added. No restore when the form is no longer connected (`isConnected` guard), after a 401 or a navigation in the middle of the request; one sentence in R5.
10. Password form errors (F3): an empty field always shows `fieldErrors.REQUIRED`, which takes precedence over the "passwords don't match" hint in the shared repeat slot; `repeat` is added to the `useFieldErrors` keys of the password form. After a submit, focus goes to the first field from the top that has any error (R6 or R14). Example scenario: current password filled, new password too short, repeat empty: focus on the new password field (existing R14-S12 behaviour) and the repeat field shows REQUIRED.
11. Toggle width (F4, option A): the Button's stacked-labels technique (today only in the busy branch) is generalised into a shared `Button` option that reserves the width of the widest label, and `PasswordInput` uses it for the Show/Hide toggle. The `Button` change and its tests are in Impact, design and tasks. R45-S1 and R45-S2 must fail on current main in ru (the red-before proof), with the measurement stated in the scenario and the task.
12. Evidence and docs (F5-F8): the shot list gets two more crops (the toggle in its Hide state in ru; the password form after a successful change with the focus ring and the banner); the R5 end-state assertions run on phone-safari as well as Chromium; a task updates `design-code.md` (Accessibility "Focus after actions", Fields) and `accessibility-patterns.md` for the new focus and toggle-width rules; R46-S1, R46-S2 and R6-S3 are reworded so each is testable.

Fix round after the code gate (`.agents/reports/ui-profile-page/code-gate-reviewer-1.md`), the engineer's decisions:

13. Code-gate F1: web-client R46-S2 is reworded to say what the test proves, in two parts: (a) at the natural 360 width a long Russian title has computed `text-wrap-style: balance`, no horizontal scroll and no truncation; (b) in a heading narrowed by the test to a width where `text-wrap: wrap` gives a 2-line uneven wrap, the balanced lines are strictly more even (shortest-to-longest ratio greater) than with `text-wrap: wrap`. Design Decision 4 and task 1.2 match.
14. Code-gate F4: web-profile R5 gains the exception "unless the person moved focus to another control during the request" (the restore then leaves focus where the person put it); added to the R5 text, design Decision 1 and task 3.3; new scenario R5-S8 (focus moved to the Name field during a password change stays on Name).
15. Code-gate F6: the R5-S7 test gets a case where the hook stays mounted but the remembered element is gone, so the `isConnected` guard is reached; R5-S7 has a second AND line and task 2.1 says so.
16. Code-gate F3: the focus-restore rule in `design-code.md` and `accessibility-patterns.md` is limited to the forms that opt in (the two profile forms, web-profile R5); the other forms (login, set-password, admin teachers, dialogs) are a follow-up issue. Task 3.3 says so. Task 3.1 notes that the R46-S2 spec runs on phone-chrome and phone-safari (code-gate F5).

## Research

- **frontend-researcher-1 (profile page against the design code).** The page already follows the design code (title bar, intro, banners, labels, fields, select, buttons, busy labels, spacing, width, no horizontal scroll at 360 in en and ru). Real gaps: G1 focus falls to `<body>` in Chromium during and after Save and Change password because both forms disable their fields while sending; G2 `PasswordForm` has no `noValidate`, so an empty submit shows the browser bubble instead of the inline `fieldErrors.REQUIRED` that `ProfileForm` shows; G3 `Title` and the `Section` heading have no `text-wrap: balance`. Report: `.agents/reports/ui-profile-page/frontend-researcher-1.md`.
- **Fold research (no report file).** Fold #247 only: the password Show/Hide toggle (`frontend/src/ui/PasswordInput.tsx`) changes width when its label switches and shifts the input; `PasswordInput` is shared with the login and set-password pages, so one component fix covers all three; the merged #197 has the Button stacked-label technique, which exists only in the busy branch and is generalised by decision 11. #246, #165 (except the profile part), #213, #154, #44, #244 and #212 stay separate. The researcher listed the toggle as compliant without pressing it; by the code the input must shift in ru (the toggle has no min-width and the input is `flex: 1`). R45-S1 and R45-S2 must fail on current main in ru before the fix (decision 11); if the shift does not reproduce in en, R45 still pins the constant width with a test.

## Why

Issue #206 asks for the profile page to follow `design-code.md` on desktop and at 360, in en and ru, with screenshots in the PR. The page is almost compliant; the three gaps above are the remaining departures. #247 is the same toggle that the profile page shows.

## What Changes

- After Save or Change password ends, focus returns to a named control instead of `<body>`: the control that had it, else the submit button (web-profile R5).
- The password form validates inline: an empty field always shows the translated `fieldErrors.REQUIRED` under it (also in the repeat slot, ahead of the mismatch hint) and the first field with an error takes focus; no browser bubble (web-profile R6).
- The Show/Hide toggle keeps one width and the input does not shift, on the profile, login and set-password pages, through a shared `Button` option that reserves the widest label (web-client R45).
- `Title` and the `Section` heading get `text-wrap: balance` (web-client R46).

## Capabilities

### New Capabilities

- `web-profile` R5 (focus after a request ends) and R6 (empty password fields).
- `web-client` R45 (steady password toggle) and R46 (balanced headings).

### Modified Capabilities

None. R3 (Change password), R2, web-client R13-S4, R14-S12, R17-S3, R17-S8, R29-S7 and R30-S8 keep their text; see design.md for the scenarios and tests that touch them.

## Impact

Frontend only: `ProfileForm.tsx`, `PasswordForm.tsx`, `PasswordInput.tsx`, the shared `Button.tsx` / `Button.module.css` (a reserve-width option) and `Button.test.tsx`, `useFieldErrors.ts` and its test (if the focus restore is built there), `Title.module.css`, `Section.module.css`, their tests and Playwright specs, and `.agents/design/design-code.md` and `accessibility-patterns.md` (focus and toggle-width rules). No backend, API, migration, dependency, i18n key or design token change. `FRONTEND_CAPABILITIES` already lists `web-profile` and `web-client`. Closes #206 and #247; #165 stays open for login and set-password.

## Out of scope

- Converting outer margins to `gap` in shared components; a persistent password-rule hint; the #212 language-name sort.
- Widening `.page` or changing the column width.
- Stopping the fields from being disabled while sending.
- Inline REQUIRED errors on login and set-password (#165).
- #246, #213, #154, #44 and #244.
