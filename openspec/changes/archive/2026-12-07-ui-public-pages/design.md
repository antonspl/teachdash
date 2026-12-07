# Design

## Context

Login and set-password are siblings of the signed-in routes in `App.tsx`. Each renders `<Page><LanguageRow/><Title>`, so the select sits in `<main>` above the title. `*` is outside `AppFrame`, and `NotFoundPage` never reads auth. All tokens needed already exist in `tokens.css`. See proposal.md for the motivation and the engineer's decisions.

## Goals / Non-Goals

**Goals:** a shared public band and form column for login and set-password; not found inside the signed-in frame for a signed-in user; keep the banner gap; no new token, key or dependency.

**Non-Goals:** the submit width, copy, a tagline, a band on the signed-out not-found page, backend changes.

## Decisions

1. **Layout route.** `PublicFrame` is a layout route (the `AppFrame` pattern) around `/login` and `/set-password`: a `<header>` band, then the outlet. The band lives outside the pages, so it persists through the `AnonymousOnly` loading and startup error states and does not jump when the form replaces the loading text. Alternative: the band inside each page. Rejected: the band would appear only after loading, and a shared component is needed anyway. This narrows R20's loading sentence.
2. **Form layout in `Page`.** A third layout of `Page` carries `width: min(var(--form-width), 100% - 2 * var(--space-group))`, centred, and `padding-block-start`: `--space-section` below 40rem, `--login-top-offset` from 40rem, both measured from the band's bottom edge. `.page` is untouched (web-client/R24-S4 reads it). The new class joins the `:is(.page, .intro) > :is([role='status'], [role='alert'])` selector of `Page.module.css`, which keeps `--space-block` under banners placed directly after the title (measured 20 px on `main`). `max-width` on a `border-box` main with side padding would narrow the fields, so `min()` is used (the Dialog pattern). Alternative: offset from the window top. Rejected: 12vh is under the 56 px band below a 467 px window. Vertical centring is rejected: the form would jump when a banner appears.
3. **Band semantics.** A top-level `<header>` exposes the banner landmark; no heading in it, so the title stays the only heading and the Log out focus target. The wordmark is `app.name` as plain text with `translate="no"`, not a link (the rail's precedent). The select is first in DOM and Tab order (R20-S3). `flex-wrap: wrap` lets the select drop below the wordmark at 320 px or large text. `padding-block: var(--space-adjacent)` plus a 44 px select gives 52 px, so `min-height: var(--topbar-height)` sets the height exactly at touch size. The band is not capped in width: wordmark at the left gutter, select at the right gutter (`--space-page` from 40rem, `--space-group` below).
4. **Not found.** The `*` route moves inside the `AppFrame` route. The page reads auth: `loading` shows `ui.loading`; a user gets the framed page (`TitleBar`, `FrameBanner` for a failed Log out, focus on the h1 after navigation as `AppFrame` already does); a signed-in user whose Log out succeeds or whose session ends there is sent to `/login` with replace (the `*` route has no guard, so the page does it, as `RequireRole` and `RequireUser` do), so the `loggedOut` and session-ended rules of R36 hold; anonymous and startup `error` render the bare `Page`, so the page never depends on the backend (R11-S2). Alternative A: bare for everyone. Rejected by the engineer: a signed-in person loses the rail or tab bar on a dead link. Alternative C: a wordmark-only band when signed out. Rejected: a landmark with no action.
5. **Help line.** `text-wrap: pretty` on `Text` (design-code#Type). Measured in Chromium: removes the Russian one-word last line at 336 px, English unchanged. Progressive: browsers without support wrap as today.

## Risks / Trade-offs

- [Banner gap lost if the form class misses the selector] -> a scenario (R43-S6) reads the rule and an e2e measures the gap.
- [Not found while auth loads can flash the bare text, then the rail] -> only the plain loading text shows first (R44-S4), no rail or bar; the layout shift is accepted.
- [A logout failure on the signed-in not-found page is silent without a banner] -> `FrameBanner` shows it (R44-S2).
- [Short windows] -> the offset is below the band, never from the window top; the page scrolls.
- [`text-wrap: pretty` is not in every browser] -> the line wraps as before there; only Chromium is measured.

## Migration Plan

No Flyway migrations, dependencies, external services or deployment steps.

## UI design

### Screens touched

`/login` (idle, field error, failed login, unreachable, session ended, busy, loading, startup error), `/set-password` (idle, hints, form-level error, incomplete link, busy), and not found (signed in, signed out, loading).

### Layout (desktop and 360 px)

Desktop 1280: the band spans the width (wordmark at the left gutter, select at the right gutter); the form is a `--form-width` column, centred, its title `--login-top-offset` (12vh, 96 px at 800) below the band. Below 40rem (under 640 px), including 360: the same band row, the form `--space-section` below it, the column the screen minus `--space-group` on each side, the submit full width (R27-S9, below 64rem). Set-password is the same. Not found signed in: the rail (wide) or the title bar and tab bar (360) with the page at `--content-width`, left aligned like Profile. Not found signed out: the bare `Page` (centred, `--content-width`), as today.

```text
1280x800 /login                                  360 /login
+--------------------------------------------+   +------------------------+
| teachdash                    [globe English v]|   | teachdash [globe En v] |
+--------------------------------------------+   +------------------------+
|                                            |   |   (space-section)      |
|        (login-top-offset = 12vh)           |   |  Sign in               |
|            Sign in                         |   |  Email                 |
|            Email   [____________]          |   |  [__________________]  |
|            Password[____________][Show]    |   |  Password              |
|            [Sign in]                       |   |  [_____________][Show] |
|            No password, or forgot it?...   |   |  [     Sign in       ]|
+--------------------------------------------+   |  help line             |
                                                +------------------------+
```

### States per screen (empty, error, loading, disabled, success)

| Screen | States |
| --- | --- |
| Login | Idle as sketched. Field error: input danger border, icon and message under the field, focus on the topmost invalid field, position unchanged. Failed login: danger banner inside the form above the button (`role="alert"`); it never shows together with a field error, because a failure that maps to a field shows the field error only. Unreachable (danger alert) and session ended (neutral status): directly under the title, `--space-block` below each; both can stack. Busy: unchanged (busy label, `aria-busy`, minimum width kept). Loading and startup error: the band is shown, the body shows the loading text or the error with Try again. |
| Set-password | Idle: title, two password fields, one primary button. Hints: one under each field (at most two) and a form-level banner above the button; the form grows downward. Incomplete link: title and danger alert, no form. Busy as login. A used, expired or replaced link is an after-submit banner in the form (web-auth R5), not a separate page. |
| Not found | Signed in: framed page; failed Log out shows the alert under the h1; a successful Log out or a session end goes to `/login` (replace). Loading: plain loading text, no band. Signed out and startup error: bare page. No empty or disabled states. |

### Copy (i18n keys and text)

No new keys and no copy change. Used: `app.name` ("teachdash", `translate="no"`), `login.*` (title "Sign in", `linkHint` "No password, or forgot it? Ask your teacher or administrator for a new link."), `setPassword.*`, `notFound.title` ("Page not found" / «Страница не найдена»), `notFound.message` ("There is nothing at this address." / «По этому адресу ничего нет.»), `notFound.home` ("Go to the start page" / «Перейти на стартовую страницу»), `ui.loading`, `uiLanguage.*`, `header.logoutError`.

### A11y (focus order, keyboard, aria-*)

- DOM order: band, then `<main>`. Tab order on login: select, email, password, Show, submit. The band is a banner landmark with no heading; the title is the only heading (`tabindex="-1"` where it is a focus target).
- The select keeps its visually hidden "Language" label («Язык») and option `lang`s (R20-S4); its focus ring is not clipped by the band at 200% zoom.
- Log out focuses the login title as before (R36). Not found signed in: focus on the h1 after in-app navigation; the alert for a failed Log out is `role="alert"` under it.
- Field errors keep `aria-invalid` and `aria-describedby`; `autocomplete` tokens (`username`, `current-password`, `new-password`) stay.
- Reflow: no horizontal scroll at 360, and the band wraps at 320 (WCAG 1.4.10). Target size: the select stays 44 px at touch size.

### Components and tokens (reused or new)

Reused: `UiLanguageSelect`, `Page` (new `form` layout), `Title`, `Text`, `Form`, `StatusMessage`, `AppFrame`, `TitleBar`, `FrameBanner`. New: `PublicFrame` (a component, not a token). Removed: `LanguageRow`. New tokens: none. Used tokens: `--color-rail`, `--color-divider`, `--topbar-height`, `--lang-select-width`, `--form-width`, `--login-top-offset`, `--space-page`, `--space-group`, `--space-adjacent`, `--space-block`, `--space-section`, `--text-large`, `--content-width`.

### Visual plan per screen and state

Band (all public states): wordmark `--text-large` weight 600 `--color-text` at the left; the existing select (globe, chevron) at the right; `--color-rail` fill, 1 px `--color-divider` below, minimum height `--topbar-height`; no shadow.
- Login idle, desktop: title is the primary heading, one accent primary button is the primary action, the help line muted at `--text-base` below. Form `--form-width`, centred, top `--login-top-offset`; fields `--space-block` apart; the button keeps its natural width.
- Login idle, 360: same band row; form `--space-section` below it; full-width button; the help line wraps with `text-wrap: pretty`.
- Login field error and failed login (two separate states): field and banner treatments unchanged; the form position is fixed and only grows downward.
- Login unreachable and session ended: banners directly under the title, `--space-block` below each.
- Login busy: unchanged.
- Set-password: same frame and offset; hints under the fields, banner above the button; the page scrolls on short windows. Incomplete link: title and alert only.
- Not found signed in: wide, the rail, the title bar h1 at `--text-title`, the muted message, the accent link, `--content-width`, left aligned; at 360 the title bar (`--color-rail`, `--text-large`) and the tab bar with the same text.
- Not found signed out: `Page` reading layout, title, muted message, link, centred at `--content-width`.
Density: public pages stay sparse by nature; no card, shadow or new colour.

### Live-check items

| Route, account, state | Check |
| --- | --- |
| `/login`, anonymous, en and ru, 360 and 320 px | Band row has no overlap, overflow or horizontal scroll |
| `/login`, anonymous, ru, 360; en at 768 px | Help line has no one-word last line; at 768 the offset, the button fill and the centred 22rem column |
| `/login`, 1280x500, and 600x375 | Form top stays below the band; the submit is reachable; at 600 the title is `--space-section` below the band (640 px is the breakpoint) |
| `/login`, anonymous, held and then failed current-user request, en and ru, 360 | The band is shown over the loading text and over the error with Try again, and does not move when the form replaces them |
| `/login`, 200% zoom at 1280 and 400% | Band wraps without clipping; focus ring of the select not clipped |
| `/login`, session ended and unreachable together, en and ru, 360 | Two stacked banners, `--space-block` between and below |
| `/login`, WebKit | The native select in the band keeps only the two known CSP console messages |
| `/set-password#token=x`, ru, 360 | Both hints and a form-level alert; the page scrolls; submit reachable; `/set-password` with no token at 360 |
| `/no-such-page`, teacher, 360 and 1280, en and ru | Tab bar and title bar (rail); Profile menu opens; a failed Log out shows the alert under the h1; focus on the h1 after in-app navigation to a dead link (history push); a successful Log out goes to `/login` with focus on its h1 |
| `/no-such-page`, anonymous, 360, ru | Plain text page, no select, the link goes to `/` |
| `/login`, 1920 wide | Wordmark and select at the two gutters, the form centred |
| `/login`, keyboard | Tab order select, email, password, Show, Sign in; Log out from Profile lands focus on the login h1 |

### Design rules in play

Valid for this change only; on a conflict `design-code.md` wins.

- `design-code.md#Components/Login and set-password`: "A band at the top (`--color-rail`, `--topbar-height`, divider below): the wordmark in `--text-large` 600 on the left and the language select on the right. The form is centred, `--form-width` wide, with its top at `--login-top-offset` (in the chosen mockup `12vh`, fixed per window, so an error banner grows the form downward only; decided in the login issue, plan step 7); labelled fields, one primary button, the help line muted. On phones the tagline is hidden and the form starts `--space-section` below the band. Until #205, the public language select stays inside `<main>` on login and set-password."
- `design-code.md#Layout and screens`: "Forms and text pages (profile, not found) use `--content-width`; set-password uses `--form-width`, like login." / "A page whose content is narrow by nature (login, the short student list) is centred or left-aligned and capped on purpose." / "At 360 every page fits without horizontal scroll."
- `design-code.md#Tokens/Layout`: `--form-width` 22rem; `--topbar-height` 3.5rem "phone title bar, login band"; `--login-top-offset` 12vh; `--lang-select-width` 10.5rem; `--color-rail` "rail, phone title bar and tab bar, lesson tree pane, login band".
- `design-code.md#Components/Banner`: "padding `--space-group`, `--radius`, icon at `--icon-size` and text side by side, no shadow. Error banners are `role="alert"`; success and neutral banners are `role="status"`."
- `design-code.md#Components/Fields`: "fields in a form are `--space-block` apart"; "An input row (input + button) uses `--space-button-gap`."
- `design-code.md#Space and shape`: "Parents lay children out with `gap`; components do not carry outer margins." / "Buttons never touch fields, cards or each other."
- `design-code.md#States` (Error): "an input gets a `--border-width-strong` `--color-danger-text` border ..., an alert icon at `--icon-size-small` and the message below it in danger text at `--text-small`; `aria-invalid="true"` and `aria-describedby`. A form-level error is a banner." (Loading): "the button is disabled, its label becomes the progressive form ..., `aria-busy="true"`, and its minimum width is kept."
- `design-code.md#Type`: "Headings use `text-wrap: balance`, paragraphs `text-wrap: pretty`." / "Page title: `--text-title`, weight 600, `--line-height-tight`."
- `design-code.md#Components/Rail and phone tab bar`: wordmark "plain text, not a link", `translate="no"`; a title bar scrolls with the page, `--color-rail`, at least `--topbar-height`.
- `design-code.md#Accessibility`: "Log out opens the login page and focus goes to the login page's heading (h1, `tabindex="-1"`)"; "failure: the danger banner shows inside `<main>` under the h1."
- `design-code.md#Copy and languages`: neutral, sentence case, second person, no apologies; ru formal «вы», «Войти»/«Вход…»; no new keys are planned.
- `project-rules.md`: C3 tokens only, a new role-named token only when none fits; C7 native elements; C8 `autocomplete` tokens kept; C10 neutral copy; C14 no images.
- `visual-criteria.md` §1 hierarchy (one primary element), §2 spacing (space inside a group smaller than between groups; buttons and fields never touch), §6 density (empty, loading and error states keep the layout steady, with no jumps).
- `refactoring-ui.md#7. Layout and composition`: "Forms: one column, constrained width"; the login column is centred by design-code, its text stays left aligned.
- `visual-type.md#Line breaks`: `pretty` pulls a word beside a lone last word.
- `visual-layout.md#Layout assessment`: "Does DOM and focus order still agree with the visual order?"
- `accessibility.md` (focus visible 2.4.7, target size 2.5.8, accessible authentication 3.3.8 with `autocomplete`), `accessibility-wcag22.md` (1.4.10 reflow at 320 px, 2.4.3 focus order, 1.3.1 landmarks).
- `checklist.md` Forms, Focus States, Typography, Locale (`translate="no"` on the brand name).
- `web-client` R20-S3: the select comes before the page title in the DOM, is the first tab stop and is outside the form; R13-S5 gaps `--space-group`; R27-S9 full-width submit is for phones.

### Shot list

Desktop 1280x800, en, per `.agents/zshots.md`, in `frontend/screenshots/ui-public-pages/`; phone and ru are covered by assertions and the live check.

Full screens (5):
1. `login-idle.png`: the band, offset, form width and help line (main screen of the change).
2. `login-failed.png`: the failed-login banner in the form above the button (a wrong password); shows the form growing downward with the offset fixed.
3. `set-password-hints.png`: two hints on the narrowed form; the form-level alert is a separate crop, `set-password-form-error.png` (the hints follow the live field values and the alert clears on edit, so they never show together).
4. `not-found-signed-in.png`: a teacher with the rail (the new framed look).
5. `not-found-signed-out.png`: the bare text page.

Crops (11), by `locator.screenshot()` (or a `clip` where the crop spans the band and the body); all shots use `animations: 'disabled'`:
- `login-field-error.png`: the field error state (an empty or malformed email), input border, icon and message under the field, with the focus ring on the field whole (clip at least 4 px wider on each side); it cannot share a shot with the failed-login banner.
- `login-banner-unreachable.png`: band-to-form region with the danger banner and the email label (proves the gap).
- `login-banner-session-ended.png`: the neutral banner and the label.
- `set-password-incomplete-link.png`: title plus alert, no form.
- `login-loading.png`: band plus the loading text at the form's place (held current-user request).
- `login-startup-error.png`: band plus the startup error with Try again at the form's place (failed current-user request).
- `login-banners-stacked.png`: the unreachable and session-ended banners stacked, with the gap between them and above the first label.
- `not-found-logout-failed.png`: signed-in not found after a failed Log out, the alert under the title bar h1.
- `not-found-loading.png`: the plain loading text of not found while the session check is held.
- `public-band.png`: the band (wordmark, select, divider) for the component.
- `login-help-line-ru.png`: the Russian help line at 22rem; a ru crop on purpose, because the one-word last line that `text-wrap: pretty` fixes appears only in Russian.

Before set (the look changes; taken from `main` first, same method): `login-idle`, `set-password-idle` and `not-found` full screens (3), in `before/`.
