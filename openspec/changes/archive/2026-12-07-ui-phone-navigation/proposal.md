# Phone navigation and title bar

## Clarifications

1. **Teachers heading and action.** The phone title bar contains the single Teachers heading. The muted count and the existing Add teacher action sit immediately below it and wrap as needed.
2. **Profile Back.** Use the localized role destination as the parent line. Back goes to that role's landing page even when `/profile` was opened directly. The tooltip reads “Back” or «Назад» and the accessible name includes the destination.
3. **Profile menu.** Open above the fixed bar. Align to the Profile button's right edge where the viewport inset permits it. At short heights, keep the menu above the bar and let its contents scroll.
4. **Pressed feedback.** Use `#c5d7e0` for the phone tabs while pressed. Keep the existing desktop pressed fill.
5. **Evidence.** Include English and Russian screenshots at 360 CSS px in the PR alongside the standard desktop set.

## Research

- **Routes, headings and navigation.** Reuse the role links, translated Profile menu, page headings and logout handling from the signed-in frame. Keep the Teachers heading and Add teacher opener mounted across a resize. Update tests that read the old header to use the Profile menu.
- **Touch feedback, overlays and scroll.** Separate the current marker and focus outline on the phone bar and desktop rail. Reserve the bottom bar's occupied height in both the document's scroll padding and the content clearance. Limit the Profile menu to the space above the bar.

## Why

The old phone header still owns profile, language and logout at narrow widths. Issue #202 brings the navigation introduced by #201 to phones and gives signed-in pages a wrapping title bar with a Back control on Profile.

## What Changes

- Below 64rem, show the title bar in page flow and the role link and Profile menu button in a fixed bottom bar. Put the account name, Profile, interface language and Log out in the Profile menu at every width.
- Keep keyboard-focused page controls clear of the bottom bar. Separate the current indicator from its focus outline on both navigation layouts.
- Use the page's own heading in the title bar, with a role-based Back control on Profile and the existing Teachers count and action below the title.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-client` — signed-in frame, Profile menu, and where users choose the interface language. Cover the icon-led select on the public login page.
- `web-auth` — cabinet account controls and logout through the Profile menu at every width.
- `web-profile` — localized mobile Back control to the signed-in role's landing page and account information in the Profile menu.

## Impact

React frame and shared navigation, menu positioning, page title components, English and Russian resources, and frontend tests. Update the permanent design rules for the shipped 5b frame and navigation states. The Teachers list and action continue to follow `web-admin-teachers` R1 and `web-client` R42. No API, storage, migration or dependency changes.

## Out of scope

- New role destinations or changes to the profile forms, authentication contract, or Teachers list data behavior.
- Other bottom bars, global viewport policy, and changes to the shared screenshot workflow.
- Logout failure after changing views while the request is pending (#276).
