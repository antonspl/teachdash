# Design

## Context

The signed-in routes share `AppFrame`. It currently renders the sticky `Rail` at 64rem and wider and switches to `AppHeader` below 64rem. Profile actions and the translated account heading already work through the shared `Menu` on desktop. Each route already owns the heading that receives focus on client-side navigation.

## Goals / Non-Goals

- Reuse the frame's routing, menu, translations and focus behavior. Keep the page outlet, headings, and dialog openers mounted across layout changes.
- Scope scroll reservation and the pressed-state token to signed-in phone navigation. Public routes use their existing controls. Other sticky footers and the viewport meta policy remain outside this change.

## Decisions

1. **Share the navigation behavior.** Use the same role destination mapping, native role link and Profile menu in both layouts. On narrow screens render the navigation after the page content in DOM order. Desktop keeps its leading navigation in visual and sequential order. Reuse the layout switch focus handoff for replaced navigation or menu controls, including the narrow Back control when it disappears. Preserving the outlet's identity keeps the focused page field and open native dialog intact.
2. **Keep each page's heading in its main.** Use shared UI components and their styles for the narrow title treatment. A single persistent h1 gives page navigation a stable focus target. Use the existing Add teacher button and dialog opener reference across widths. Base the current navigation state and the presence of Profile Back on the matched route, including accepted case and trailing-slash variants. Use the same role mapping for Profile's parent label and Back destination so direct visits work without browser history.
3. **Keep document scrolling.** Reserve the tab bar's occupied block size in the document scroller's `scroll-padding-bottom` and add equivalent end clearance to signed-in content. Include the bottom safe-area inset when exposed by the browser. The title bar scrolls with the page and needs no scroll padding. A separate main scroller would change scroll and overlay behavior for every signed-in page.
4. **Use the existing menu overlay.** Keep the shared keyboard contract and viewport clamping. For narrow above placement, bound the menu height by the space between the viewport inset and the top of the bar, leaving the normal overlay gap. Make the menu scroll within that limit and keep the focused menu item visible. Prefer right-edge alignment to the Profile trigger until the normal viewport inset constrains it.
5. **Keep state cues distinct.** Retain the existing marker dimensions and focus colors. Inset the current item's ring far enough to leave a visible gap from the marker in both orientations. Use the approved phone pressed fill for the pressed state only. The existing neutral press fill has about 1.005:1 contrast against the pane and the approved fill has about 1.215:1, with the muted label at about 4.695:1. Use the existing hover capability query and reduced-motion rules.

## Risks / Trade-offs

- Scroll padding alone cannot add scroll range. Verify the final Profile form action and Teachers row action are reachable and visible above the bar by keyboard and touch.
- A short viewport or long account name can clip the menu or hide its trigger. Exercise actual focus traversal and internal scrolling with a 200-character name, including landscape.
- Crossing 64rem can detach a focused menu or Back control, or disrupt focus return from the Add teacher dialog. Exercise both resize directions with actual controls.
- The standard desktop set and emulated phone view do not reproduce native browser bars, keyboard transitions, or hardware insets. Check real iOS Safari where available and record what was exercised.

## Migration Plan

No Flyway migrations, new dependencies, external services or deployment steps.

## UI design

### Screens touched

Signed-in `/admin`, `/teacher`, `/student`, and `/profile`, including the shared Profile menu. Check `/login`, `/set-password`, not-found, startup loading and startup error for appropriate shell and language controls.

### Layout (desktop and 360 px)

At 64rem and wider, retain the sticky rail with its wordmark, the role link followed by Profile, and ordinary page titles. On Teachers, keep the left-aligned title and count with the action at the right of the capped header.

Below 64rem, use the rail-colored title band in normal flow and a fixed, two-item bottom bar. The band grows with wrapping, including Russian copy, and has a lower divider. Use `--space-group` for its content inset. The bottom bar uses two equal usable targets. Its divider and current marker are on the top edge, its icons sit above their words, and the wordmark is absent. The title, content, and nav follow that order in the DOM. At 360 CSS px the page and menu fit without horizontal page scroll.

```text
360 px /admin                   360 px /profile
+--------------------------+    +--------------------------+
| Teachers                 |    | <  Teacher cabinet       |
+--------------------------+    |    Your profile          |
| 3          [Add teacher] |    +--------------------------+
| Teacher list             |    | Email and forms          |
| ...                      |    | ...      +--------------+|
| End clearance            |    |          | Profile menu ||
|                          |    |          +--------------+|
+=============+------------+    +-------------+============+
|  Teachers   |  Profile   |    |   Cabinet   |  Profile   |
+-------------+------------+    +-------------+------------+
  fixed tab bar                  fixed tab bar, menu above
```

### States per screen (empty, error, loading, disabled, success)

| Screen or surface | States |
| --- | --- |
| Startup and public pages | Startup loading or error uses existing feedback and retry. Public pages own their headings and login and set-password keep the native interface language select. Signed-in navigation appears after a signed-in page resolves. |
| Teachers | Initial loading and initial load error omit the count. Empty success shows zero and the existing empty text. Failed refresh keeps the last successful count. The Add teacher opener and native dialog retain existing busy, disabled, error, success and focus-return behavior. |
| Teacher and student cabinets | The existing empty cabinets present their localized h1 and the role link and Profile controls. On logout error, show the shared danger banner below the heading. |
| Profile | Show the email and the profile and password groups. Preserve independent busy, disabled, error and success feedback in the appropriate form, including native-language options and retry for the teacher. |
| Navigation and menu | Keep resting, current, hover, focus, open and pressed legible. A current Profile button keeps its marker while open. Language choice closes the menu and restores focus to Profile. Log out closes it and focuses Profile while pending. Success or an already-ended session opens login with heading focus. Failure stays in place with the existing alert inside main below the h1. A retry dismisses the old alert before the request. |

### Copy (i18n keys and text)

| Key | English | Russian |
| --- | --- | --- |
| `titleBar.back` (new) | Back | Назад |
| `rail.label` | Main | Главное меню |
| `rail.teachers` | Teachers | Учителя |
| `cabinet.teacher` | Teacher cabinet | Кабинет учителя |
| `cabinet.student` | Student cabinet | Кабинет ученика |
| `profile.title` | Your profile | Ваш профиль |
| `header.profile` | Profile | Профиль |
| `header.logout` | Log out | Выйти |
| `header.logoutError` | Could not log out. Please try again. | Не удалось выйти. Попробуйте ещё раз. |
| `uiLanguage.menuLabel` | Interface language | Язык интерфейса |
| `uiLanguage.name.en`, `uiLanguage.name.ru` | English, Русский | English, Русский |
| `adminTeachers.add` | Add teacher | Добавить учителя |

Use the role destination from the existing translation resources for the Profile parent line and as `IconButton`'s label context, for example “Back: Teachers” or «Назад: Учителя». Keep the translated tooltip to the short Back text. Account names and the Teachers count continue to come from existing page data.

### A11y (focus order, keyboard, aria-*)

- Use one h1 with `tabindex="-1"` inside each main. Its focus outline hugs its text. As in the existing frame, focusing it on navigation includes Back and Forward, with first loads, redirects and sign-ins excluded.
- Name the navigation through `rail.label`. Role links are native and decorative icons are hidden from assistive technology. Set `aria-current="page"` on the role link or the Profile button for the current route. The native Profile button has `aria-haspopup="menu"`, `aria-expanded` and `aria-controls`. Visible-word navigation controls use no tooltip.
- Keep the Profile link's plain and modified activation behavior. On menu open, focus the first action. Keep Arrow keys, Home, End and wrap behavior. Tab and Shift+Tab dismiss and continue native traversal from the opener. Below 64rem, Shift+Tab reaches the role link and Tab follows the browser's normal traversal past the last in-page control. On desktop, Tab still reaches the first focusable control in the content on Profile. Escape and language choice return focus to Profile. Keep the language group labelled and its `menuitemradio` states and `lang` attributes exposed.
- Use the native Back icon button with the localized accessible label and shared R34 tooltip behavior. Pass the first Profile content row as the protected row. A hover-capable input reveals the tooltip after the hover delay or immediately on keyboard-visible focus when it fits inside the viewport inset without covering that row, the trigger or its focus ring. Escape dismisses it without moving focus. Primary touch suppresses it and retains the accessible name. A focused page or modal control retains focus across a resize that leaves the control mounted.
- Keep normal native modal layering above the fixed chrome. Keyboard focus and touch scrolling can reach content that initially lies behind the tab bar.

### Components and tokens (reused or new)

- Reuse `AppFrame`, `Rail` navigation behavior, `PageHeader`, `Title`, `IconButton`, `chevLeft`, `Menu`, and the current role, Profile, and language icons and styles. Put styling in shared UI components and their stylesheets.
- Reuse `--color-rail`, surface and sunken fills, `--color-accent`, muted text, divider, marker and focus dimensions, `--topbar-height`, `--tabbar-height`, `--control-height`, `--space-group`, `--space-inline`, and `--content-width`.
- New role token `--color-tabbar-pressed: #c5d7e0` applies to narrow pressed navigation, including while the item is current. Existing neutral and other candidate fills have too little separation from the tinted bar in touch use. Verify the held narrow fill against that exact token value and the held desktop role link and closed Profile trigger against `--color-neutral-background`. Record the approved narrow exception and current-item focus gap in the permanent design rules during implementation.
- New measurement token `--tabbar-occupied-height` defaults to `calc(var(--tabbar-height) + env(safe-area-inset-bottom))`. The signed-in phone layout overrides it with the measured tab bar border-box height, including wrapped labels and any exposed safe-area inset. The document scroll padding and end-of-content clearance share this value. The override is removed when the layout stops showing the tab bar.

### Visual plan per screen and state

- **Shell and navigation.** At 360 the title leads in `--text-large` and strong weight. The compact bottom bar uses `--text-small`, the current surface and accent, and a distinct marker and focus outline. A tap release can leave the correct resting, selected or open state with no sticky hover. At desktop show the adjusted gap only where a current rail item is keyboard-focused.
- **Teachers.** Below the narrow title, put the muted count beside the existing accent action, with the action wrapping under the count when necessary. Follow with the table, empty text, loading indicator or error. At desktop keep the existing one-row hierarchy, cap and table alignment.
- **Cabinets.** Use the existing cabinet title in the narrow band and keep the rest quiet. Keep the title above any logout alert.
- **Profile.** Put the small muted role destination above the title and use the Back icon beside them at narrow widths. Email, profile and password groups keep their existing content flow and maximum width. The bottom Profile trigger is current. The expanded menu retains the shared border, shadow, typography and native action list with name and role leading. Constrain the panel above the bar, preserve reachability on short viewports, and retain existing feedback and busy treatments.
- **Public or unresolved startup.** Keep the existing page hierarchy and feedback without signed-in title or navigation bars.

### Live-check items

| Route, account, locale and width | State and reason |
| --- | --- |
| `/admin`, admin, en and ru, 360 CSS px | Check the title, group below it, and table. Tab to a final row action initially hidden by the bar, scroll to it by touch, open and close the dialog, and check opener focus return and modal layering. |
| `/admin`, admin, ru, 600 CSS px and 1023→1024→1023 CSS px | Check count/action and table alignment. Keep the Add teacher button or focused dialog field stable across resize. |
| `/teacher` and `/student`, respective accounts, en and ru, 360 CSS px and 64rem boundary | Check full labels and control sizes, selected appearance and native activation. At 360 CSS px with keyboard input, Tab to the current role link and inspect the gap between outline and marker. With primary touch, hold and release a current tab and the Profile trigger in separate runs, including reduced motion. Observe the pressed fill and marker while held and the absence of sticky hover on release. These transient states need live checks. |
| `/profile`, all roles, en and ru, 360 CSS px | Open `/profile` and `/Profile/` directly, check the parent and Back destinations, and check heading focus on the destination. Resize with focus on Back and then with focus inside the menu. |
| `/profile`, teacher, en and ru, 360 CSS px | With a hover-capable input, reveal the Back tooltip by pointer and keyboard in separate runs. Check the viewport inset and clearance from the first content row and focus ring. Dismiss with Escape and verify focus stays put in the keyboard run. In a separate primary-touch run, check the tooltip stays hidden, the localized accessible name remains available, and tapping goes back. Pointer and keyboard states must use a hover-capable viewport because the touch project suppresses the tooltip by design. |
| `/profile`, teacher, en and ru, 360 CSS px and short landscape | With a 200-character name, check inset, above-bar geometry, internal scroll and reachability of name, role, languages and Log out. Check Escape and language choice focus. Reopen for Shift+Tab to the role link and for Tab to continue past the last in-page control using native traversal. In Russian, check menu and form native-language distinction, bottom form action clearance, and screen reader reading order. |
| `/teacher`, teacher, and `/login`, anonymous, en and ru, 360 CSS px | Exercise held, successful, already-ended and failed logout. Check focus, banner location, retry and the public select. |
| `/profile`, teacher, real iOS Safari where available | Check how the bar and final controls fit with browser bars and hardware insets in portrait and landscape. |

### Shot list

Desktop shots use 1280×800 and English.

- `admin-landing.png`, admin at `/admin` with keyboard focus on current Teachers. Shows the focus gap and how the desktop title, count, action and table align.
- `teacher-cabinet.png`, teacher at `/teacher` with keyboard focus on the current cabinet item. Shows the focused role link and single heading.
- `teacher-profile.png`, teacher at `/profile` with keyboard focus on current Profile. Shows the focused trigger and heading/form hierarchy.
- Crop `rail-current-focus.png` and matching `before/rail-current-focus.png`, teacher at `/teacher`. Isolates the marker and outline geometry.
- Crop `profile-current-open.png`, teacher at `/profile`. Shows the current marker, menu-open fill, popup placement and action groups.

For #202, attach supplementary 360 CSS px English and Russian shots of `/admin` with title, count, action and current tab, and `/profile` with the parent line, Back and open Profile menu above the tab bar. Prefer touch-project renders alongside the geometry checks.

Use the 360 CSS px live checks for narrow marker/focus separation, held press and release, and Back tooltip hover, keyboard and touch behavior. Still images do not capture traversal or release, and a primary-touch capture cannot show the suppressed tooltip. Record any state that could not be exercised and why.

### Design rules in play

valid for this change only; on a conflict `design-code.md` wins

- “Wide is `64rem` and up (rail); narrow is below (tab bar, title bar).” (`design-code.md#Layout and screens`)
- “At 360 every page fits without horizontal scroll.” (`design-code.md#Layout and screens`)
- “Russian runs 20 to 40 percent longer: layouts absorb it with wrapping and fixed per-language widths … not by truncating.” (`design-code.md#Layout and screens`)
- “Narrow: the rail becomes a fixed bottom tab bar, `--tabbar-height`, a divider on top, the current bar on the top edge; no wordmark.” (`design-code.md#Components/Rail and phone tab bar`)
- “A title bar (`--color-rail`, at least `--topbar-height`, a divider below; it scrolls with the page and is not sticky or fixed, because it wraps and grows) shows the page title … a small muted parent line above it when there is one, and a back icon button when the page has a parent.” (`design-code.md#Components/Rail and phone tab bar`)
- “Profile is a menu button (`aria-haspopup="menu"`, `aria-expanded`, `aria-controls`) at every width, with a visible word.” (`design-code.md#Components/Rail and phone tab bar`)
- “The menu opens to the right of the rail item on wide screens and above the tab bar, right edges aligned, on narrow ones.” (`design-code.md#Components/Rail and phone tab bar`)
- “Below `64rem` the action sits under the title bar next to the count and wraps under it when long.” (`design-code.md#Components/Page header`)
- “Opening the menu focuses the first actionable item (not the head); Arrow keys, Home and End move; Tab closes the menu and moves focus on as usual; Escape closes it and returns focus to the trigger.” (`design-code.md#Components/Menu`)
- “A menu link item (Profile) is a real `<a href>`: a plain click navigates client-side, Cmd, Ctrl and middle click pass through to the browser.” (`design-code.md#Components/Menu`)
- “Every sticky or fixed bottom bar … reserves its height on the scrolling container with `scroll-padding-bottom`, at every width and pointer type.” (`design-code.md#Accessibility`)
- “When the pressed control disappears, focus moves to a named target, never to `<body>`; a view change focuses the new view's heading unless a rule names another target.” (`design-code.md#Accessibility`)
- “Log out opens the login page and focus goes to the login page's heading (h1, `tabindex="-1"`); when Log out is chosen, focus moves to the Profile trigger at once, and on failure the danger banner shows inside `<main>` under the h1 while focus stays on the trigger.” (`design-code.md#Accessibility`)
- “Focus: `:focus-visible` shows a `--border-width-strong` outline in `--color-focus-ring` at `--focus-offset`, on every interactive element.” (`design-code.md#States`)
- “Hover is applied only under `@media (hover: hover)`, so a tap on a touch screen leaves no sticky hover.” (`design-code.md#States`)
- “Active: one more step … with no layout shift.” (`design-code.md#States`)
- “An icon-only button is a native `<button>` with `aria-label`.” “Hide the tooltip at every width when the primary input reports `(hover: none)`.” (`design-code.md#Buttons, icons and tooltips/Tooltips and icon-only buttons`)
- “A rail item with a visible word has no tooltip.” (`design-code.md#Buttons, icons and tooltips/Tooltips and icon-only buttons`)
- “Accent colour is kept for actions and place” and controls need stable contrast and non-colour state cues. (`design-code.md#Colour`, `visual-criteria.md#4. Colour roles`, `visual-colour.md#Verify`)
- “Reuse an existing token first; add a new token only when none fits.” (`project-rules.md#Resolved conflicts`, C3)
- “UI copy goes through i18n.” “Pages in `frontend/src/pages/` import no CSS and set no `className`.” (`project-rules.md#Base rules`)
- “Keyboard, touch and assistive-technology order agree with the visual order.” (`visual-layout.md#Verify`)
- “DOM and focus order” should agree with adaptation, and fixed elements and safe areas are checked under extremes. (`visual-layout.md#Layout assessment`, `checklist.md#Safe Areas & Layout`)
- “Keep secondary navigation reachable on mobile; don't hide the only way to an action.” (`refactoring-ui-patterns.md#Responsive layout`)
- “Let each piece of text do exactly one job.” (`frontend-design-copy.md#Writing in the interface`)
- “Is there one clearly primary element per screen, and does it read first?” (`visual-criteria.md#1. Hierarchy`)
- “Navigation is consistent across pages: same order, same labels,” with `aria-current="page"` and a named nav. (`accessibility.md#Consistent navigation (3.2.3)`)
- “When an element receives keyboard focus, it must not be entirely hidden by other author-created content such as sticky headers, footers or overlapping panels.” (`accessibility.md#Focus not obscured (2.4.11), new in 2.2`)
- “Full-bleed layouts need `env(safe-area-inset-*)` for notches” (`checklist.md#Safe Areas & Layout`).
- “A custom ring must reach 3:1 against every background it lands on” (`accessibility.md#Focus visible (2.4.7)`; see `design-code.md#Accessibility`).
