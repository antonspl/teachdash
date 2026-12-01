# Proposal

## Clarifications

Decisions of the engineer (Andrei), recorded as given.

1. **Language choice in the Profile menu.** A group with a visible label and two `menuitemradio` items, "English" and "Русский" (each in its own `lang`), with `aria-checked`, a `check` icon and weight 600 on the chosen one and an empty icon-width slot on the other so the text aligns. The group label is visible (not `aria-hidden`) and names the group through `aria-labelledby`. Enter and Space both choose, close the menu and return focus to the Profile trigger (a departure from the APG's optional "Space keeps the menu open", per design-code "Focus after actions"). Rejected: a native select inside the menu (an invalid child of `role=menu`, an arrow-key clash, and it repeats the #208 "English" problem), a submenu, a single toggle item.
2. **Group label wording.** A new menu-only key `uiLanguage.menuLabel`: "Interface language" / «Язык интерфейса». This answers the #208 comment (it cannot be mistaken for "Native language"). The hidden-label header select below 64rem stays unchanged until #202.
3. **Rail items.** Teacher and student reuse `cabinet.teacher` / `cabinet.student` ("Кабинет учителя" / "Кабинет ученика" wrap onto two lines; repeating the h1 is accepted), icon `home`. Admin has a new key `rail.teachers` "Teachers" / «Учителя», icon `people`, linking to `/admin`.
4. **Profile trigger placement.** It sits directly under the rail item (not pinned to the bottom). On `/profile` it gets the current-item look and `aria-current="page"`, so the rail still shows where the person is.
5. **Wordmark.** "teachdash" is plain text (`app.name`, `<p translate="no">`, `--text-small` 600, centred), not a link. The r3 mockup's link is a departure we do not take.
6. **Profile menu item.** A real link `<a href="/profile">`. A plain click navigates client-side (no reload, no auth restart). Cmd, Ctrl and middle click pass through to the browser.
7. **Focus after a rail item.** Activating a rail item (for example from Profile back to the cabinet) also moves focus to the new page's h1, not only the menu items the issue names: design-code "Focus after actions" applies to every view change.
8. **Log out failure.** The error banner (danger, `role="alert"`, existing `header.logoutError`) shows in the page and focus returns to the Profile trigger. On success the login page opens with focus on its h1. The logout-failure state moves into the shared frame instead of being repeated in each page.
9. **The 64rem split is done in JavaScript.** `matchMedia('(min-width: 64rem)')` through `useSyncExternalStore` (the pattern of `frontend/e2e/fixtures/menu.tsx`), guarded where `matchMedia` is missing (as `Tooltip.tsx`). Only one of rail and header is mounted, so there are no duplicate controls in the accessibility tree or in unit tests. Unit tests pick the layout by stubbing `matchMedia`. CSS media queries still style each branch.
10. **One shared frame.** A layout route (for example `AppFrame`) wraps all logged-in routes: the rail at 64rem and wider, the current `AppHeader` below 64rem, and the main area with `container: main / inline-size` (set at every width; inert below the 59rem queries). Pages stop rendering their own header.
11. **No skip link.** Landmarks only: `<nav aria-label>` (new key `rail.label` "Main" / «Главное меню») and `<main>`.
12. **Spec layout, 6 requirements.** One ADDED `web-client` requirement (R36) for the rail and the Profile menu. It also states that at 64rem and wider the Profile menu takes over the header's name, Profile, Log out and language select, so other scenarios that say "header" read through it (the header's readings, such as R15-S4's «Анна (учитель)», are checked below 64rem (R36-S21), and at 64rem and wider the opened menu's head shows name and role on separate lines; each test states its viewport). MODIFIED: `web-auth` R3 and R4, `web-profile` R1, `web-client` R20, and `web-client` R13 (spec-critique fix: R13-S5 names the layout of the header select; R13 is the sixth requirement, at the limit). The other scenarios that mention the header (`web-auth` R5-S10, `web-profile` R2, `web-client` R17-S6, R17-S7, R15-S4, R31-S2) keep their text; their tests are still updated (tasks). No REMOVED requirements: phone behaviour stays until #202.
13. **Logout-failure banner position.** It sits inside the page's `<main>`, under the h1, as `web-client` R31-S2 already says (R31 unchanged). The frame supplies it to `Page` through a slot or context.
14. **Focus after Log out on the 401 path.** Focus goes to the login page's h1 after Log out also when the logout request returns 401 "session already ended" (web-auth R4-S2), because the person pressed Log out. A session that ended elsewhere (`sessionEnded`, not through Log out) does not move focus.
15. **Admin "Create teacher" toolbar at 64rem and wider.** Inside the page's `<main>`, above the content, right-aligned, without the old bar styling (the page header comes in #200). Below 64rem it is unchanged. [Button name corrected to "Add teacher" (`adminTeachers.add`), Clarification 30 note: "Create teacher" is the dialog's submit button.]
16. **Signing in does not focus the cabinet h1.** Signing in counts as a first load.
17. **Design code edits.** Task 4.1 may edit `.agents/design/design-code.md`: the language choice, the temporary "until #201" notes (lines 303 and 356), the plan step 5a wording, the banner position and the Profile trigger's place. This issue owns these decisions.
18. **Profile trigger on `/profile` with the menu open.** The 3px accent bar stays, and the background shows the "menu open" sunken fill while the menu is open.
19. **Resizing across 64rem with the menu open.** The menu closes and focus moves to the Profile button of the layout now shown (the header's Profile button below 64rem, the rail trigger at 64rem and wider).
20. **Log out focus (a pre-existing #199 issue, fixed here).** When Log out is chosen, focus moves to the Profile trigger at once, not to `<body>` while the request runs. On success it then goes to the login h1; on failure it stays on the trigger.
21. **Focus rules at every width.** Below 64rem too, the header's "Back to cabinet" and "Profile" focus the new page's h1, and the header's Log out focuses the login h1 (also on the 401 path). The page looks the same on phones; only focus changes. This is the one behaviour change below 64rem, which otherwise stays unchanged until #202.
22. **Chevron on the Profile trigger.** The rail's Profile trigger gets a small chevron next to the word so it reads as a menu (the engineer did not find the language in the menu without it). It uses the existing `ChevRightIcon`, muted, at `--icon-size-small`; the exact placement is in design.md. This departs from the r3 mockup.
23. **Muted menu icons.** The `check` icon on the chosen language is muted too, like every menu item icon (`--color-text-muted`); weight 600 and the shape of the check still mark the choice.
24. **Final screenshot set additions.** A failed Log out chosen by keyboard (focus ring on the Profile trigger), focus on the page h1 after a keyboard view change (a rail item), the login h1 focused after Log out, and hover and pressed on a rail item, the Profile trigger and a menu item. Loading and startup error at 64rem and wider are accepted without screenshots.
25. **Focus ring and the current item's accent bar.** The focus ring merging with the current rail item's accent bar (the ring reads three-sided) is left for #202 (the tab bar's current marker and focus ring); a comment on #202 is a follow-up.
26. **Focus never falls to `<body>` on a layout switch across 64rem.** (a) With the "Add teacher" dialog open during the switch, closing it (Cancel or Escape) returns focus to the "Add teacher" button of the new layout (a fallback when the original opener is disconnected). (b) Focus on any frame control other than the Profile button (the header's Log out, the header's language select, "Back to cabinet", the rail item link, the wordmark if focusable) moves to the Profile button of the new layout.
27. **A Log out that fails after the person changed view.** If the person already changed view while the request ran, no banner shows anywhere (a pre-existing gap). It goes to a follow-up issue.
28. **Test stub wording.** The `matchMedia` stub does not behave "as without a stub": with the stub `matchMedia` exists, so `Tooltip`'s hover logic runs in unit tests and the stub answers false for `(hover: hover)`. Design.md says what the stub does.
29. **Resize scenario wording.** There is no menu below 64rem. Narrow to wide: focus on the header's Profile button (or "Back to cabinet" on `/profile`) moves to the rail's Profile trigger. Wide to narrow with the menu open: the menu closes and focus moves to the header's Profile button (or "Back to cabinet" on `/profile`). Decision 26 is folded in.
30. **Accessibility check.** Task 5.2 replaces the VoiceOver pass with an accessibility-tree check in Playwright (an `ariaSnapshot` of the rail and the open menu: the menu name from the head, radios with their checked state, the group label, `aria-current` on the Profile trigger on `/profile`), recorded in the task. A manual VoiceOver pass by the engineer is optional.
31. **Chevron placement (replaces the placement in 22).** The chevron moves next to the icon instead of after the word: the `profile` icon with a small muted `ChevRightIcon` (`--icon-size-small`, `aria-hidden`) to its right, in the icon row. The word stays centred under the icon as on the other rail items, and no `nowrap` is needed. It fits in every language (the chevron after the word did not fit «Профиль» in the 5rem rail), and the arrow points where the menu opens.
32. **"Add teacher" as a starting point of the layout switch.** In R36-S18, focus on the page's "Add teacher" button when the layout switches across 64rem moves to the new layout's "Add teacher" button (it was missing from the list; the open-dialog case is already there).
33. **A focusable h1 hugs its text.** A focusable page h1 (the target of focus after a view change and after Log out) hugs its text, so its focus ring wraps the heading only, not the whole content column.
34. **Chevron gap.** The gap between the Profile icon and its chevron stays as designed (`--space-adjacent`); it reads about 13px because of the icons' own margins.
35. **Follow-up issue (the main agent files it).** If the language changes while a Log out request runs and the request fails, the banner uses the language active at the click, not at the failure.
36. **Follow-up issue (the main agent files it).** In the Menu (#199, CSS `.action:hover, .action:focus`), after opening it with a click, hovering another item shows two equally filled items (focused and hovered).
37. **Phone-safari admin-list e2e failures.** They came from an oversized local dev DB (about 2,550 test teachers); the engineer had the local DB cleaned. No issue.
38. **Rail pressed fill.** The rail pressed fill (`--color-neutral-background`) is accepted as designed. On a touch screen at 64rem and wider a tap barely changes the fill; a note goes to #202 (the touch-first tab bar) to check tap feedback on tinted bars. No code change.
39. **Clauses for tests already filed.** R36-S1 states the pressed fill of a non-current rail item and the closed Profile trigger; R36-S9 states that the focused h1 hugs its text so its focus ring wraps the heading only (Clarification 33); R36-S3 states that the current item's icon is in the accent colour while the Profile trigger's chevron stays muted.

Also confirmed by the engineer (decided by the design sources):

- Menu order: head (name 600, role muted; non-clickable; the Russian role is lowercase from `roles.*`, already lowercase in `ru.json`, so only a test) | divider | Profile | divider | language group | divider | Log out last.
- The menu opens to the right of the trigger, top aligned, clamped to the viewport. The opener has `aria-haspopup`, `aria-expanded` and `aria-controls`. The first item is focused on open, arrows, Home and End move, Tab closes, Escape returns focus to the opener.
- A rail item with a visible word has no tooltip. The current item has a white surface, a 3px accent bar, weight 600, an accent icon and `aria-current="page"`. The inset focus ring is `calc(-1 * var(--border-width-strong) - var(--focus-offset))`.
- No new icons (`profile`, `log-out`, `globe`, `check`, `people` and `home` exist) and no new tokens.
- Below 64rem nothing changes except the focus rules (Clarification 21): "Back to cabinet", the header Log out and the hidden-label select stay until #202.

## Why

Redesign step 5a ([#201](https://github.com/antonspl/teachdash/issues/201)). At 64rem and wider the app gets the rail and the Profile menu from the design code and has no top bar. The change also settles the two things the issue owns: the language choice in the Profile menu, and `container: main` on the app main area. The visual review of #208 found two selects that both read "English" on the Profile page (the hidden-label interface select in the header and the "Native language" field); moving the interface language into a labelled menu group removes the confusion at 64rem and wider.

## Research

Agreed angles and their conclusions:

- **Frame and routing.** There is no shared shell: `CabinetPage` and `ProfilePage` each render `AppHeader` and then `Page`; `<main>` comes from `ui/Page.tsx`; the logout-failure state is duplicated in both pages. A layout route in `App.tsx` can own the frame, the logout failure and the focus rule.
- **Shared Menu (#199, not yet used in the app).** It has the head feeding `aria-labelledby`, separators, close on select, Escape and Tab focus return, outside-pointer close, arrow, Home and End wrap, first-item focus and right or above placement clamped to the viewport. It lacks `menuitemradio` with `aria-checked`, a visible group label line, a custom rail-item trigger and a per-item `lang`.
- **Focus after view changes.** `Title` has no ref or `tabindex`; the login page is reached by a redirect from the guard, so router state is not available from `logout()`.
- **Language wiring.** `UiLanguageSelect` and `setUiLanguage` already list the languages and store the choice; the menu radios reuse them.
- **Tests.** The e2e and unit tests that press the header's Profile or Log out, read the name in the header or use `headerHas` break at 64rem and wider and are updated; jsdom has no `matchMedia`.
- **Design (frontend-researcher).** The visual plan below, with the decisions above.

## What Changes

- Add `AppFrame`, a layout route with the rail at 64rem and wider, the existing header below, and the main area container `main`.
- Add the rail (wordmark, one item per role, Profile trigger) and the Profile menu (head, Profile link, language radios, Log out).
- Extend `Menu` with `menuitemradio`, a visible group label, a custom trigger and a per-item `lang`.
- Move the logout-failure state into the frame. After a view change focus goes to the new page's h1; after Log out it goes to the login page's h1.
- Remove the header from the cabinet and Profile pages; at 64rem and wider "Back to cabinet" is gone.
- Update the e2e and unit tests that depend on the header (each states its viewport), and add tests for every scenario.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-client`: new R36 (desktop rail and Profile menu); R20 (the language switch is in the Profile menu at 64rem and wider); R13 (R13-S5 names the layout of the header select).
- `web-auth`: R3 (cabinet name, Profile and Log out entries) and R4 (Log out), at both layouts.
- `web-profile`: R1 (no cabinet header and no "Back to cabinet" at 64rem and wider; the rail's first item replaces it).

## Impact

Frontend only: `frontend/src` (App, pages, `ui/Menu`, `ui/Title`, auth provider, styles, i18n bundles) and the e2e and unit tests. No backend change (name and role already come from `/api/me`), no new dependency, no new token, no Flyway migration.

## Scope

Out of scope: the phone tab bar, the title bar and removing the header below 64rem (#202); other rail tabs (Courses, Students, Home), which arrive with their features; the admin page header and the removal of "Admin cabinet" (plan step 6a); the hidden-label language select below 64rem; changing `scripts/flow/`, `.agents/roles/` or the permission files.

Follow-ups outside this change (issues filed by the main agent): the banner language after a language change during a failing Log out (Clarification 35); the Menu hover and focus fill (Clarification 36).
