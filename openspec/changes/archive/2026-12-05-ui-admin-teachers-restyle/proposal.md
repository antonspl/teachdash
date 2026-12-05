# Proposal

## Clarifications

1. **Scope and research.** The engineer agreed to research integration with the existing admin flows and the Russian overflow at 360 px. Keep #73, #157, the general #299 follow-ups, and search and paging (#204) in their own issues.
2. **Compact badges.** The engineer approved wrapping at word boundaries when needed inside badges in the narrow /admin table. Keep complete localized labels, align status positions across rows with equal bounded tracks, keep the time zone on the email row, and leave the actions below. Apply the exception at the existing narrow breakpoint and keep regular badges single-line.
3. **Action hierarchy.** The engineer approved keeping Copy primary inside the issued-link group. Add teacher is the primary action of the page and Try again in the list is secondary.
4. **Integration scope.** Keep the current account flows, request and reload behavior, and translations infrastructure. Cover the realistic Russian just-added waiting row, align wide badge text with other row text, use danger text for row Deactivate and cap the issued-link content width as requested in #203.
5. **R27 reconciliation.** The engineer approved modifying R27 in PR #300 as a seventh requirement. The temporary filled row action gives way to the approved danger-text row action, with the danger fill on the confirmation button.

## Why

The admin teacher list still uses cards and a separate action toolbar. Issue #203 puts the shared page header and data table on the real page, including the narrow Russian case where a newly created teacher's two badges can overflow.

## What Changes

- Put the localized Teachers h1, count and single Add teacher action in the shared page header. Derive the count from the last successful teacher list, including a confirmed zero.
- Show teachers in the accessible data table with localized statuses and icon-and-word actions. Put the new-teacher badge beside the name and the issued link in a separate full-span follow row. Preserve standalone link access while its teacher is absent.
- Keep badge labels readable on narrow /admin rows, with the status column aligned across rows and the time zone aligned with the email.
- Use Keep active and Deactivate in the confirmation dialog. Preserve keyboard focus and feedback in the affected flows.

## Research

- **Integration with /admin.** The current Page caps its main area at 40rem and CabinetPage replaces the action toolbar on resize. The shared components fit an explicit full-width Page mode with a stable action and the existing frame banner. Keep the independent link state and focus memory while changing its placement.
- **Narrow Russian layout.** At 360 CSS px, the 336 px inner width less the 8 px column gap leaves about 164 px per track with an equal split. The archived Linux run measured the Just added badge at about 182 px. Scoped wrapping accommodates the full labels and preserves a stable status position and the existing email/time-zone relationship. Browser verification belongs to implementation.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `web-admin-teachers` covers the teacher table, count, placement of the issued link and confirmation copy.
- `web-client` updates Deactivate button variants, admin modal dismissal copy, and responsive Add teacher focus and placement.

## Impact

Frontend /admin and shared presentation components, EN/RU translation resources, the design-code badge clarification and existing Vitest and Playwright coverage. The existing API, routing and authorization are sufficient.

## Out of scope

Search and paging (#204), phone navigation (#202), standalone follow-ups #73 and #157, and general component cleanup in #299.
