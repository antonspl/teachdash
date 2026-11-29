# Design

## Context

Redesign step 4a follows the shared icon, token, control and dialog changes. `Dialog` already keeps initial and return focus, intercepts native cancellation, and can recover when a browser closes the modal during a request. Its existing header Close is a localized plain button. The app header currently uses separate controls instead of a menu. The browser fixture can use the existing Vite bundling pattern from `frontend/e2e/selectArrow.spec.ts`.

## Goals / Non-Goals

- Supply shared overlay primitives and switch both admin dialogs to the shared icon button.
- Verify pointer, keyboard, touch and edge placement on the real primitives and verify the modal integration on `/admin`.
- Keep Profile composition and language selection in #201, the phone frame in #202 and the builder picker in #118.

## Decisions

1. Use a native button with the shared icon. Resolve the live action translation once and use its value both as the tooltip text and as the full name or the prefix of its contextual name. Keep the tooltip an `aria-hidden` sibling. The native button handles actual activation, including Enter, Space and touch.
2. Keep hover, keyboard-visible focus and Escape dismissal in the tooltip behavior. Start the existing `--tooltip-delay` on pointer entry, cancel a pending show when the pointer leaves, and reveal immediately on keyboard-visible focus. Keep a pointer path across the trigger and tooltip. Escape leaves a hover-revealed tooltip hidden while the pointer stays still, even after another full delay. Re-arm after leaving and re-entering the relevant interaction. Suppress display on primary `hover: none`, during disablement and while the trigger's menu is open.
3. Measure the trigger, overlay and viewport in a small shared helper in `src/ui`. Apply measured coordinates through `style.setProperty` as allowed by the design code's positioning exception. For tooltips, prefer centred above with sideways adjustment into a `0.5rem` inset (the current `--space-inline`), then below when the row under the trigger stays clear, then laterally. Keep the trigger and its focus ring clear in each case, and keep an unplaceable tooltip hidden. Use the relevant row bounds when a caller has another row below. Keep the real dialog tooltip with its trigger inside the native modal's top-layer context. Recheck placement when modal or fixture scrolling or viewport resizing moves the trigger. Move the overlay to a safe position or hide it when none fits or the trigger is no longer visible. Preserve keyboard focus.
4. Handle Escape for a visible tooltip before native dialog cancellation, even if the pointer revealed it and another control in the modal owns focus. Once the tooltip is hidden, the next Escape uses the existing `Dialog` path. Keep modal initial focus, busy native-close recovery and opener restoration. Verify the real overlay still positions under the app's CSP.
5. Give `Menu` a native opener, a noninteractive heading and managed focus on actionable items. Use the same positioning helper for its caller-selected placement. Assert the menu sits to the right of its trigger at desktop and above it with aligned end edges at 360 px. Check the popup stays fully inside the viewport at both sizes and long localized labels wrap within it. Preserve normal page focus order across Tab and Shift+Tab. Pointer or native keyboard activation runs the selected action once. That action supplies its focus target.

## Risks / Trade-offs

- The native modal is scrollable. Check that the tooltip is visible in that top-layer context and remains correctly placed with dialog and page scrolling.
- Unmounting the menu during Tab can lose the browser's focus origin. Verify each direction from a middle action with controls on both sides of the opener.
- The fixture checks component behavior in isolation. Real dialog runs in Chromium and a scoped hover-capable WebKit context verify the overlay geometry and native Escape sequence under the existing app CSP. Attribute known WebKit native-select diagnostics separately from overlay violations without changing CSP or the global browser projects.

Use existing dependencies. Flyway migrations: none.

## UI design

### Screens touched

- `/admin`, Add teacher and deactivation confirmation dialogs.
- A test-only browser fixture for tooltip placements, an icon button in a compact row, and open and closed menu states.

### Layout (desktop and 360 px)

Keep the existing modal title, Close slot, body and footer layout at both widths. The tooltip is an overlay and takes no space in the header. At 360 CSS px the real touch layout hides the tooltip. The test fixture places the menu beside its trigger at desktop and above its trigger at 360 CSS px.

```text
Fixture, desktop                  Fixture, 360 CSS px
[before] [menu] [after]           ┌─ name and role ─┐
                ┌─ name ─────┐    │ action          │
                │ action    │    │ action          │
                │ action    │    └─────────────────┘
                └───────────┘    [before] [menu] [after]
[compact row         icon]       [compact row         icon]
[next row                ]       [next row                ]
```

### States per screen (empty, error, loading, disabled, success)

- Dialogs retain their rendered content, request and feedback states. In the idle state, Close can reveal a tooltip where hover is available. While an action request is held, keep Close disabled and the tooltip hidden. The dialog remains open or recovers after native close. Existing failure and success paths keep their existing focus targets.
- The fixture shows tooltip delay, visibility, Escape dismissal, suppression on touch, viewport edge and lower-row avoidance, and an icon button's disabled state. It also shows open and closed menu states and focus or hover on an action. The primitives have no empty, error, loading or success message.

### Copy (i18n keys and text)

Keep `ui.closeDialog` as “Close dialog” in English and «Закрыть диалог» in Russian. Use it in both dialogs as the visible tooltip and the accessible name. The optional contextual object applies to other icon button callers. The menu fixture uses sample labels and has no production route or production copy.

### A11y (focus order, keyboard, aria-*)

- `IconButton` is a native button with `aria-label`. A contextual label starts with the currently visible action text. The tooltip is an `aria-hidden` sibling and no `title` is set. Keep the focus outline unobscured and size the touch target using `--control-height`.
- The dialog initially focuses Name or Cancel, as it does today. Escape dismisses a visible tooltip with focus unchanged before it can dismiss the modal. Dismissing an idle modal returns focus to its opener. A disabled Close does not enter the tab order or show a tooltip.
- The native menu opener identifies its popup through `aria-haspopup="menu"`, `aria-controls` and `aria-expanded`. The menu uses `role="menu"`, `aria-labelledby` referencing its noninteractive heading, and `menuitem` on its actions. Opening focuses the first actionable item. ArrowUp and ArrowDown wrap. Home and End move to the ends. Forward and backward Tab close the menu and take focus to the next or previous control in page order. Escape restores the opener, outside click keeps the resulting focus, and selection follows the action's focus destination.

### Components and tokens (reused or new)

New shared components are `Tooltip`, `IconButton` and `Menu`. Keep the current `Dialog` and `CloseIcon`. Reuse the existing control, row action, icon, typography, spacing, focus, surface, overlay and disabled tokens listed in the visual plan. `--tooltip-delay` already defines 400 ms. No new tokens.

### Visual plan per screen and state

### Admin teachers — Add teacher and Deactivate dialogs

- At desktop and 360 px the title remains primary in the header. In Add teacher, the form and Create teacher guide the task. In Deactivate, the explanation and confirmation guide it, with the safe action first in footer and focus order. The header Close is a quiet tertiary control with no visible label until a tooltip appears.
- Keep the existing title and Close columns and `--space-inline` end inset. Use `--control-height`, `--icon-size`, transparent fill and `--radius` for Close. Hover uses `--color-surface-sunken`, pressed uses `--color-neutral-background`, and keyboard focus uses the shared outline. Title and labels can wrap in both locales within the dialog width at 360 px.
- Show the localized tooltip alongside its active trigger without shifting the dialog header, form, or footer. Use `--color-text` fill, `--color-surface` text, `--text-small`, `--line-height-small`, `--space-adjacent` by `--space-inline` padding, `--radius`, `--shadow-overlay` and `--tooltip-max-width`. Keep the tooltip within its viewport inset and clear of the trigger and focus ring.
- A disabled Close uses `--opacity-disabled` and native disabled treatment. Show no tooltip during a pending request. The existing body, footer, feedback, and focus rules cover loading, failure and success. Show the busy state with button geometry steady.
- Capture both dialogs at desktop with the tooltip visible and at 360 CSS px under touch with it hidden. Include the Russian close label and a view of keyboard focus. No new tokens.

### Shared primitives — test-only browser fixture

- Place a labelled menu trigger between two focusable controls. Put a noninteractive name and role in the open menu above icon-and-word actions. The name uses `--weight-strong`, the role uses muted `--text-small`, and actionable items read as one vertical group with a divider separating groups.
- Open menu uses a surface, `--menu-width`, `--space-adjacent` padding, `--border-width` in `--color-control-border`, `--radius` and `--shadow-overlay`. Items use `--control-height`, `--icon-size`, `--space-inline` between mark and label, sunken hover/focus fill, and the inset focus outline. Keep tightly grouped items comfortable to scan, with restrained hierarchy between heading and actions.
- Test right-of-trigger placement for wide and above-trigger with aligned end edges for narrow. At 360 px keep the complete menu visible in the viewport, allow long localized text to wrap, and show focus without clipping. The closed state leaves the fixture controls in their original positions.
- Place a compact row `IconButton` next to a label in a bordered row with another row below it. At desktop use `--row-action-size`, keep its focus ring visible at the border, and show that tooltip placement avoids the lower row. Use `--control-height` sizing on touch. Where a fixture control precedes a full stop, verify that punctuation reads without a stray gap.
- Capture menu open and closed at desktop and 360 CSS px, plus focused and viewport-edge tooltip states. Closed, open, focused, pressed and disabled are the component states covered here. No new tokens.
