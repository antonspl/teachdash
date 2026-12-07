# Public pages: login, set-password and not found

## Clarifications

Answers of the engineer to the questions of the research and clarify step (issue #205):

1. **Scope.** #246 and #247 are out of scope. #87 and #89 are closed, so nothing is folded from them.
2. **Band mount.** The band is a layout route (`PublicFrame`) around `/login` and `/set-password`. It also shows during the `/login` loading and startup error states. This narrows R20's "loading pages SHALL NOT show the select".
3. **Login top offset.** `padding-block-start: var(--login-top-offset)`, measured from the band's bottom edge, from `@media (min-width: 40rem)`; `--space-section` below 40rem (40rem is the phone breakpoint for this layout). No vertical centring, so the form does not jump when a banner appears. Set-password uses the same offset.
4. **Set-password.** It gets the band, the language select and the offset (the same design-code component as login).
5. **Not found, signed in.** Option B: inside `AppFrame` (rail or tab bar, `TitleBar`, `--content-width`, `FrameBanner` for a failed Log out). This departs from R36-S27. While auth loads it shows the Loading text; anonymous and startup error show the bare page, so not found never depends on the backend.
6. **Not found, signed out.** No band. R20 keeps not found select-free.
7. **Submit width (R27-S9).** Option A: keep as today (full width below 64rem, natural width from 64rem).
8. **"Login subtitle" and "tagline".** Read as the help line `login.linkHint` at 22rem. The fix is `text-wrap: pretty` on `Text`, with no copy change. The tagline item is dropped (neither exists in code or i18n).
9. **Band semantics.** A banner landmark before `<main>`; the select is the first tab stop; no heading in the band; the wordmark is plain text with `translate="no"`. `flex-wrap` on the band for 320 px and large text; `padding-block: var(--space-adjacent)` so the band is exactly `--topbar-height` at touch size.
10. **Design sources.** Edit `.agents/design/design-code.md` in this PR: the sentence "Until #205 ... inside `<main>`", the `--login-top-offset` row (record decision 3) and Redesign plan item 7. Update `.agents/design/index.md` only if a heading changes.
11. **Banner gap comment.** It is covered by a guarded scenario in R43 (the new form layout keeps the `Page` banner spacing rule), not as new work.
12. **Screenshots.** Follow the role (desktop 1280x800, en; phone and ru are covered by assertions and the live check), plus one ru crop of the login help line. The reason: the line-break fix in decision 8 is about a Russian one-word last line, which an en shot cannot show.
13. **Signed-in not found, Log out and session end (frontend-spec-critic F1).** A successful Log out or a session end on the signed-in not-found page goes to `/login` with replace, as the other signed-in pages do, so the `loggedOut` and session-ended messages show on login and focus lands on its h1 (R36). Covered by R44-S5.

## Research

One angle, `frontend-researcher-1` (report `.agents/reports/ui-public-pages/frontend-researcher-1.md`):

- **Public frame, tokens, not found.** All named tokens exist (`--login-top-offset`, `--form-width`, `--topbar-height`, `--color-rail`, `--lang-select-width`), so no token is added. The banner-gap defect from the issue comment is already fixed on `main` by the `Page.module.css` banner rule (measured 20 px = `--space-block`); the change must keep that rule when login leaves `Page`. Today `NotFoundPage` is a bare `Page` for everyone and never reads auth. The Russian help line has a one-word last line at 336 px; `text-wrap: pretty` removes it (measured in Chromium).

## Why

Issue #205 is step 7 of the redesign plan. Login and set-password still keep the language select inside `<main>` above the title, with the form at the reading width and no band; the design code defines a band with the wordmark and the select, and a `--form-width` column at `--login-top-offset`. Not found is a bare page even for a signed-in person, who loses the rail or tab bar on a dead link.

## What Changes

- Add a public frame (a layout route) around `/login` and `/set-password`: a rail-coloured band with the wordmark and the language select, before `<main>`, kept during loading and startup error on `/login`.
- Lay the login and set-password forms out in a `--form-width` column, `--login-top-offset` below the band from 40rem and `--space-section` below it; keep the banner spacing above the first field.
- Set `text-wrap: pretty` on paragraph text so the Russian help line has no lone last word.
- Show not found inside the signed-in frame for a signed-in user; keep it a bare text page for an anonymous user and for a failed session check.
- Update the permanent design rules (`design-code.md`) for these decisions.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-client` — new R43 (public frame and form layout) and R44 (not-found page); modified R20 (placement of the select, loading states), R13 (S5 wording) and R36 (S27 not-found clause). Five requirements.

`web-auth` and `web-profile` do not change: login, set-password and logout behaviour (web-auth R1, R5) is untouched.

## Impact

React routes (`App.tsx`), a new `PublicFrame`, `Page` form layout, `Text`, the three pages, removal of `LanguageRow`, and frontend tests (Vitest and Playwright). `design-code.md` is updated. No API, storage, migration, dependency or i18n key changes.

## Out of scope

- #246 and #247 (including the Show/Hide button at 336 px in Russian).
- A tagline, new copy or new i18n keys; a change of the submit button width (R27-S9 stays).
- A wordmark band on the signed-out not-found page; vertical centring of the form.
- Backend, `web-auth` and `web-profile` behaviour.
