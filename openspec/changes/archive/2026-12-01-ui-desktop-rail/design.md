# Design

## Context

Redesign step 5a. There is no shared shell: `CabinetPage.tsx` and `ProfilePage.tsx` each render `<AppHeader>` then `<Page>`; `<main>` comes from `ui/Page.tsx`; routes live in `App.tsx` (`RequireRole`, `RequireUser`, `cabinetPath` in `auth/guards.tsx`). The logout failure is a local `logoutFailed` plus `StatusMessage` in both pages. `ui/Menu.tsx` (#199) is not yet used in the app. `ui/Title.tsx` renders an h1 with no ref or `tabIndex`. The name and role are already in `useAuth().state.user`, so no backend call is added. The CSP (`infra/Caddyfile`) blocks inline style attributes; `Menu` positions through CSSOM (`watchOverlayPosition`), which stays.

## Goals / Non-Goals

- Goals: one shared frame, the rail and the Profile menu at 64rem and wider, the language choice in the menu, focus after each view change, `container: main` on the main area.
- Non-goals: the phone tab bar and title bar and removing the header below 64rem (#202), other rail tabs, the admin page header (step 6a), the hidden-label select below 64rem.

## Decisions

1. **One frame as a layout route.** `AppFrame` is the element of a parent `<Route>` that wraps `/admin`, `/teacher`, `/student` and `/profile` and renders `<Outlet />`. Guards stay on the child routes. The frame always renders the same tree: a conditional sibling before the content column (the rail when wide and a user is known, `AppHeader` when narrow and a user is known, `null` otherwise) and then the column wrapper holding the outlet, at a fixed child position. So the page does not remount when the rail or header appears after the startup check or when the layout switches (no double fetch, no lost state). While the auth state is not `user` the column holds only the outlet, so the guard's loading, error and redirect states look as today. Pages stop rendering `AppHeader`. The admin toolbar (`CabinetPage`'s `toolbar`) moves inside the page's `<main>`, above the content (Clarification 15): at 64rem and wider it is right-aligned and has none of the old bar styling; below 64rem it renders as today.
2. **The 64rem split in JavaScript (Clarification 9).** A `useIsWide()` hook reads `matchMedia('(min-width: 64rem)')` through `useSyncExternalStore`, as `frontend/e2e/fixtures/menu.tsx` does, and returns `false` where `matchMedia` is missing, as `Tooltip.tsx` guards it. The frame mounts the rail when wide and `AppHeader` otherwise. CSS media queries style each branch. `test-setup.ts` gets a `matchMedia` stub that answers only the `(min-width: 64rem)` query, default narrow (the header), so the existing narrow-path tests keep working; every other query reports no match and never changes. `matchMedia` therefore exists in unit tests, so `Tooltip`'s hover logic (`Tooltip.tsx:54-58`) runs and sees `(hover: hover)` as false (no hover); wide tests stub it to report a match and fire the change event.
3. **Frame geometry.** Wide: a grid with `--rail-width` and `minmax(0, 1fr)`; the rail is sticky, full viewport height. The second column is a wrapper `div` with `container: main / inline-size`; it holds the page's own `<main>`, so there is one `<main>`. Narrow: the header, then the same wrapper. The container is set at every width and is inert below the `59rem` queries. Nothing reads `--list-gutter` or `--side-panel-now` yet.
4. **Logout state in the frame.** The frame owns `logoutFailed` and the logout handler for the menu and for the header's Log out. It supplies the banner to pages through a context (`FrameBanner`): `CabinetPage` and `ProfilePage` render `<FrameBanner />` under their `<Title>` in place of their local `StatusMessage`, so the banner sits inside `<main>` under the h1 (Clarification 13, `web-client` R31-S2 unchanged). The handler hides the banner, then calls `logout()`. At 64rem and wider choosing Log out moves focus to the Profile trigger at once (the `Menu` passes the opener to `onSelect`; Clarification 20), and on failure the banner shows and focus stays there. The frame clears `logoutFailed` on every location change and on a layout switch (an effect on `location.key` and `useIsWide()`), so a stale banner does not follow the person to another page. The per-page state is deleted.
5. **Focus on the h1 after a view change, at every width (Clarification 21).** `Title` accepts `tabIndex` through a prop and forwards a ref. The frame calls a `useFocusHeadingOnNavigation` effect on the location. It skips only the effect run on mount (a ref set on the first run, not a module flag, so StrictMode's double effect is harmless), then focuses the first h1 in the column wrapper on every `PUSH` and every `POP` (a rail link, the Profile link, the header's "Back to cabinet" and "Profile", browser back and forward; going Back to the entry location still focuses its h1, because the page the person left was unmounted). It never focuses on `REPLACE`: every guard redirect (`<Navigate replace>`, `guards.tsx:49,52,67,90,104,106`), signing in (`LoginPage.tsx:63-65`) and set-password (`SetPasswordPage.tsx:71`) use `replace`, so a redirect such as a student opening `/admin`, signing in (Clarification 16) and a first load do not move focus. The h1 gets `tabindex="-1"` in framed pages. The Profile item's `onClick` only closes the menu; the navigation is the link's own. Below 64rem the header's buttons navigate the same way, so they focus the h1 too; nothing else changes there.
6. **Focus on the login h1 after Log out.** `RequireRole` redirects to `/login` through `<Navigate>`, so router state from `logout()` is not available. `logout()` sets `{ status: 'anonymous', loggedOut: true }` in the auth state (a new optional field, beside `sessionEnded`), on success and on the 401 path alike (Clarification 14). `LoginPage` focuses its h1 in an effect when `loggedOut` is set and then clears the flag through a new auth method (consumed once), so returning to `/login` later in the same session does not focus again; the focus call is idempotent, so StrictMode's double effect is safe. A session that ended elsewhere sets `sessionEnded`, not `loggedOut`, and does not move focus. The login `Title` gets `tabindex="-1"`.
7. **Menu extensions in `ui/Menu.tsx`.** (a) `menuitemradio` items with `aria-checked`, with `menuItems()` querying `menuitem` and `menuitemradio`; (b) a visible group label line with an id that a `role="group"` wrapper uses as `aria-labelledby` (the wrapper sits between separators; the label is not focusable and not `aria-hidden`); (c) a `renderTrigger` or `trigger` prop so the rail passes its own opener, which stays a native `<button>` (web-client R35 requires a native opener), while the shared button stays the default for the e2e fixture; the opener keeps `aria-haspopup`, `aria-expanded`, `aria-controls`; (d) a per-item `lang`. The head sits inside `role="menu"` today and is referenced by `aria-labelledby`; if the accessibility check flags a non-item child, move the head outside the `role="menu"` element and keep the reference. A link item (`Profile`) is an `<a>` with `role="menuitem"` and `href`; its select handler ignores events with Cmd, Ctrl, Shift, Alt or a non-primary button, so the browser handles them, and otherwise calls `navigate`. Activation by Enter on the link is the browser's click.
   These additions extend the R35 behaviour (the arrow keys, Home and End also visit radio items; Enter and Space on a radio choose it); R35-S1 to R35-S6 stay as they are.
8. **Language radios.** They use the same list as `UiLanguageSelect` (`Object.keys(i18n.options.resources)`, labels `uiLanguage.name.<code>` rendered with `lng: code`) and the same `setUiLanguage` (storage and `<html lang>`). Selection closes the menu and focuses the trigger through `onSelect`'s opener argument (R35-S6 is the base). The select stays in `AppHeader` below 64rem.
9. **Rail, items and Profile trigger.** The nav is `<nav aria-label={t('rail.label')}>` with links (React Router `NavLink` or a link with `aria-current` set by the path): a teacher or student item reuses `cabinet.teacher` / `cabinet.student`, icon `home`, to `cabinetPath[role]`; the admin item uses `rail.teachers`, icon `people`, to `/admin`. The Profile trigger is a button directly under the nav, with the `profile` icon and the word `header.profile`; on `/profile` it carries `aria-current="page"` and the current look. The Profile trigger's states: closed, hover, pressed, focus, current (on `/profile`), open (sunken fill), and current plus open: the 3px accent bar stays and the background is the open fill (Clarification 18). The trigger shows a chevron next to its icon (Clarification 31): the existing `ChevRightIcon` at `--icon-size-small`, muted, in the icon row to the right of the `profile` icon with `--space-adjacent` between, `aria-hidden`; the word stays centred under the icon as on the other items, needs no `nowrap` and fits in every language, and the arrow points where the menu opens. This departs from the r3 mockup. Items show a visible word, so they have no tooltip. `aria-current="page"` on a button that also has `aria-haspopup` is exposed differently by screen readers, so the screen-reader pass (task 5.2) checks how it is announced.
10. **Copy.** New keys `rail.label`, `rail.teachers`, `uiLanguage.menuLabel` in `en.json` and `ru.json` (parity test). The wordmark uses `app.name`. No other new keys.
11. **Resizing across 64rem.** The rail and the header never mount together, so the menu is unmounted with the layout it belongs to (there is no menu below 64rem). On a switch the frame moves focus so it never falls to `<body>` (Clarifications 19, 26, 29): wide to narrow with the menu open, the menu closes and focus goes to the header's "Profile" button (or "Back to cabinet" on `/profile`); narrow to wide, focus on the header's Profile button (or "Back to cabinet") goes to the rail's Profile trigger; focus on any other frame control (the header's Log out and language select, the rail item link) goes to the Profile button of the layout now shown. If the "Add teacher" dialog is open during the switch, closing it returns focus to the "Add teacher" button of the new layout, as a fallback when the original opener is disconnected. The logout banner is cleared (decision 4).
12. **Spec reading.** At 64rem and wider the Profile menu takes over the header's name, Profile, Log out and language select (R36). Header readings are checked below 64rem (R36-S21): at 64rem and wider the opened menu's head shows the name and role on separate lines where the header showed them. So `web-auth` R5-S10, `web-profile` R2, `web-client` R17-S6, R17-S7, R15-S4 and R31-S2 keep their text, and each test states its viewport (tasks 3.1). R13-S5 is the exception: it is modified, because the header select does not exist at 64rem and wider.

## Risks / Trade-offs

- `container-type: inline-size` makes the main column a containing block for `position: fixed` descendants only if it also sets layout containment; inline-size alone does not, but verify in the browser that `Menu` and `Tooltip` (viewport coordinates) still place correctly and are not clipped.
- Showing `cabinet.teacher` in the rail and as the h1 repeats text, so `findByText(en.cabinet.*)` finds two nodes; tests use role queries (`getByRole('heading')`, `getByRole('link')`).
- The JavaScript split means a unit test that does not stub `matchMedia` gets the header layout; wide tests must stub it explicitly.
- A `useSyncExternalStore` read and the first paint: the first client render already reads `matchMedia`, so there is no flash of the wrong layout.

## UI design

### Screens touched

- `/admin`, `/teacher`, `/student` and `/profile` at 64rem and wider (the frame, the rail and the Profile menu); below 64rem the same pages are unchanged.
- The login page for its h1 focus after Log out (no visual change).

### Layout (desktop and 360 px)

At 64rem and wider the page is a two-column grid: the rail, then the main column, which holds the logged-in page in its `--content-width`, left aligned. At 360 px the header layout is unchanged and the main column is the page.

```text
Desktop (64rem and wider)                      360 px
+--------+-------------------------------+     +-----------------------+
| teachd |  Teacher cabinet (h1)         |     | header (as today)     |
|  ash   |                               |     +-----------------------+
|        |  [danger banner on failure]   |     | Teacher cabinet (h1)  |
|| home  |                               |     |                       |
||Teacher|                               |     +-----------------------+
||cabinet|                               |
|  (cur) |                               |
| profile|-> menu opens to the right:    |
|Profile |   +----------------------+    |
|        |   | Anna Smith           |    |
|        |   | teacher              |    |
|        |   |----------------------|    |
|        |   | Profile              |    |
|        |   |----------------------|    |
|        |   | Interface language   |    |
|        |   |   English            |    |
|        |   | v Русский            |    |
|        |   |----------------------|    |
|        |   | Log out              |    |
|        |   +----------------------+    |
+--------+-------------------------------+
```

### States per screen (empty, error, loading, disabled, success)

- Loading and startup error: the guard states are unchanged and render without the rail.
- Error: a failed Log out shows the danger banner (`role="alert"`, `header.logoutError`) inside the page's `<main>` under the h1, hidden at the next attempt and cleared on a location change or layout switch; focus is on the Profile trigger.
- Resize across 64rem with the menu open: the menu closes and focus goes to the Profile button of the layout now shown.
- Admin toolbar: "Add teacher" inside `<main>` above the content, right-aligned, no bar styling at 64rem and wider; unchanged below.
- Success: the language choice re-renders at once with no toast; Log out opens the login page; the Profile item opens the Profile page.
- Menu: closed (trigger default), open (`aria-expanded`, sunken fill); item hover, focus, pressed; chosen radio. No empty state.
- Rail items: default, hover (only where hover exists), pressed, focus, current. No disabled state.

### Copy (i18n keys and text)

- New: `rail.label` "Main" / «Главное меню»; `rail.teachers` "Teachers" / «Учителя»; `uiLanguage.menuLabel` "Interface language" / «Язык интерфейса».
- Reused: `header.profile`, `header.logout`, `header.logoutError`, `cabinet.teacher`, `cabinet.student`, `roles.*` (lowercase in `ru.json`), `uiLanguage.name.*`, `app.name`.

### A11y (focus order, keyboard, aria-*)

- Landmarks: `<nav aria-label>` named by `rail.label` and one `<main>`; no skip link.
- Focus order at 64rem and wider: the rail's item, the Profile trigger, then the main column.
- Rail items are links; the current one has `aria-current="page"`, and so does the Profile trigger on `/profile`.
- The Profile trigger has `aria-haspopup="menu"`, `aria-expanded` and `aria-controls`; the menu is `role="menu"` labelled by the head; the language group is `role="group"` with `aria-labelledby` pointing at its visible label; radios are `menuitemradio` with `aria-checked`; dividers are `role="separator"`.
- Keys: opening focuses Profile; ArrowUp, ArrowDown, Home and End move and wrap; Enter and Space on a radio choose, close the menu and return focus to the trigger; Tab closes the menu and moves on; Escape returns focus to the trigger; an outside click closes the menu and leaves focus where the click put it.
- Focus after a view change (a rail item, the Profile link, browser back or forward) goes to the new page's h1 (`tabindex="-1"`), never on first load, a guard redirect or signing in; choosing Log out moves focus to the Profile trigger at once, then the login h1 on success, or it stays on the trigger on failure.
- `aria-current="page"` on the Profile button (which has `aria-haspopup`) is checked in the screen-reader pass.
- The focus ring on rail items is inset by `calc(-1 * var(--border-width-strong) - var(--focus-offset))`; on menu items the offset is `calc(-1 * var(--border-width-strong))`.
- Each language name is in its own `lang`; the wordmark has `translate="no"`.

### Components and tokens (reused or new)

- New components: `AppFrame`, `Rail` (with its items and the Profile menu wiring), `useIsWide`, and the `Menu` extensions (radio items, group label, custom trigger, per-item `lang`). Reused: `Menu`, `AppHeader` (below 64rem), `Title`, `StatusMessage`, `UiLanguageSelect`'s language list, icons `home`, `people`, `profile`, `globe` (if used), `check`, `log-out`.
- Tokens: all existing (`--rail-width`, `--rail-item-height`, `--icon-size-rail`, `--menu-width`, `--color-rail`, `--color-divider`, `--color-surface-sunken`, `--color-neutral-background`, `--duration-fast`, and the spacing, focus and typography tokens). No new token.
- Departures from the r3 mockup, kept on purpose: the app `Menu`'s padding and gap from #199 are kept over the mockup's; the head sits inside or outside `role=menu` per the accessibility check (decision 7); the mockup's wordmark link, its nav labels and its skip link are not taken.

### Visual plan per screen and state

Rail, 64rem and wider (admin, teacher, student)
- Hierarchy: primary is the current rail item (white tab, 3px accent bar, weight 600, accent icon). Secondary are the other items and the Profile trigger (muted icon, text colour label). Tertiary is the wordmark (`--text-small` 600, centred, `translate="no"`, plain text).
- Frame: a two-column grid, `--rail-width` by `minmax(0, 1fr)`. The rail is `position: sticky; top: 0; height: 100vh`, `--color-rail`, a `--border-width` `--color-divider` on its right, `--space-group` vertical padding. No top bar, so the old header is hidden here.
- Items: `--rail-item-height` min, icon `--icon-size-rail` above a `--text-small` label, `--space-adjacent` gap, centred, `hyphens: auto`, `overflow-wrap: break-word`, `--line-height-tight`. Items are `--space-adjacent` apart. The nav is `<nav aria-label>` (new `rail.label`). Items are links (`aria-current="page"` on the current one).
- Items per role: admin: `people` + "Teachers" (→ `/admin`). Teacher and student: `home` + the cabinet name (→ `/teacher`, `/student`). Profile trigger directly below with `profile` icon, a small muted chevron to the right of the icon, and the word "Profile" centred under it (a menu button, not a link).
- States: hover is `--color-surface-sunken`, under `@media (hover: hover)` only. Pressed is `--color-neutral-background`. Menu open: sunken fill and `aria-expanded`. Current look also on the Profile trigger at `/profile` (Clarification 4). Focus is inset by `calc(-1 * var(--border-width-strong) - var(--focus-offset))`. Transitions are background-color and color at `--duration-fast`. No tooltip (visible word).
- Tokens: all existing; no new token. The item label wraps (ru "Кабинет учителя" and "Кабинет ученика" on two lines, no truncation).

Profile menu, open (en, ru)
- Hierarchy: primary is the language choice and the three actions (equal weight). The head (name 600, role muted `--text-small`, non-clickable) is secondary. The language group label (`--text-small`, muted) is tertiary.
- Layout: popover, `--menu-width`, `--space-adjacent` padding, `--border-width` `--color-control-border`, `--radius`, `--color-surface`, `--shadow-overlay`. It opens to the right of the trigger, top aligned, clamped to the viewport. Names wrap (`overflow-wrap`), never truncate.
- Order and dividers (`--color-divider`): head | Profile (icon `profile`) | group "Interface language" with "English" and "Русский" (each in its own `lang`, `check` icon on the chosen one, weight 600, empty icon-width slot on the other) | Log out (icon `log-out`, last).
- Items are `--control-height` high, icon `--icon-size` muted plus word. Hover and focus use the sunken fill; focus outline offset `calc(-1 * var(--border-width-strong))`. Opening focuses Profile.
- Roles: `role="menu"` named by the head (`aria-labelledby`); radios are `menuitemradio` with `aria-checked`; `role="separator"` between groups.
- Copy (new): `rail.label` Main / Главное меню; `rail.teachers` Teachers / Учителя; `uiLanguage.menuLabel` Interface language / Язык интерфейса. Reused: `header.profile`, `header.logout`, `cabinet.*`, `roles.*`, `uiLanguage.name.*`, `app.name`.

Profile menu, after each item
- Language: the menu closes, the UI re-renders in the new language, focus returns to the Profile trigger.
- Profile: the Profile page opens and focus goes to its h1 (`tabindex=-1`).
- Log out: the menu closes and the login page opens with focus on its h1. If logout fails, the banner (danger, `role="alert"`) shows in the page and focus stays on the trigger.

Profile page and the cabinet pages at 64rem and wider
- No header and no "Back to cabinet"; the rail's first item replaces it. The page keeps `--content-width`, left-aligned, `--space-page` gutter, in the main column. The cabinet h1 (`cabinet.teacher`, `cabinet.student`) is the page title. Admin h1 stays "Admin cabinet" until step 6a.
- The Profile page's two selects: "Native language" (visible label) in the form, and the interface language only in the menu under "Interface language".
- `container: main / inline-size` is on the main column. It changes nothing visible now; later steps use its width.

Additions after the spec critique (spacing, wrapping, states)
- Menu spacing, existing tokens only: the head has `--space-adjacent` block and `--space-inline` inline padding, like the menu's items; a divider has `--space-adjacent` block margin; so the head sits `--space-inline` (head padding plus divider margin) above its first divider's line and the divider has `--space-adjacent` before the next item. The group label has `--space-inline` inline padding, so its text aligns with the item text edge, no top padding (the divider's margin is above it) and `--space-adjacent` below it before the radios.
- Wrapping: the head's name and role, the group label and every item wrap with `overflow-wrap: break-word` and are never truncated; the Russian label «Язык интерфейса» may take two lines at `--menu-width`.
- Profile trigger states: on `/profile` it has the current look (white surface, 3px accent bar, weight 600, accent icon); with the menu open the bar stays and the background is the sunken "menu open" fill instead of white.
- Admin toolbar at 64rem and wider: "Add teacher" inside `<main>`, above the content, right-aligned, no bar background, border or divider.
- Logout banner: inside `<main>` under the h1, in the page's content width.

Additions after the code-gate and visual reviews
- Profile trigger: the chevron described in decision 9, to the right of the `profile` icon in the icon row (not after the word, Clarification 31), muted `--color-text-muted`, no new token or icon.
- Menu icons: every item icon is muted `--color-text-muted`, including the `check` on the chosen language; weight 600 and the check's shape mark the choice (Clarification 23).
- Focus ring and the current rail item's accent bar: the ring reads three-sided where it meets the bar; left for #202 (Clarification 25).
- A focusable page h1 (the target of focus after a view change and after Log out) hugs its text (Clarification 33), so its focus ring wraps the heading only, not the content column.
- The second visual re-review found the current nav item's icon accent regression and the rail pressed-state specificity bug; both are fixed in code (no spec change).

Below 64rem
- The current header is unchanged and the rail is hidden. Log out, the language select (hidden label) and "Back to cabinet" stay until #202. 360 px is checked only for "no change".

Density
- Calm, flat surfaces. Shadow only on the menu. The only accent is the current bar and icon, and the focus ring. No new decoration.

Use existing dependencies. Flyway migrations: none.
