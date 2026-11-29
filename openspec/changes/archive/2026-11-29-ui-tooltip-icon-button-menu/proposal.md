# Proposal

## Clarifications

1. **When does the tooltip appear?** Show it after 400 ms on hover and immediately on keyboard-visible focus. Suppress it when the primary input reports `hover: none`, including wide touch layouts. A touch tap activates the button directly.
2. **Where does the tooltip go near the viewport edge?** Try centred above, then below if the next row stays clear, then to the side. Keep it at least `0.5rem` inside the viewport. Keep the trigger and focus ring clear and retain a hover path from trigger to tooltip. Hide it if no safe position fits, when hover and focus leave, or while the trigger's menu is open.
3. **How does Escape work inside a dialog?** The first Escape with a visible tooltip hides that tooltip and keeps focus where it is. The next Escape follows the idle dialog's existing close and focus-restoration rules. If the tooltip is already hidden, the first Escape closes an idle dialog. Pending requests keep the existing dismissal guards.
4. **Where do we exercise Menu and what does it support?** Use a test-only browser fixture. A native menu button opens on click, Enter or Space and focuses the first actionable item. Up and Down wrap, and Home and End move to the first and last items. Tab and Shift+Tab close the menu and continue normal focus order. Escape closes it and returns focus to the opener. Outside click keeps the resulting focus, and the selected action controls its own focus destination. Profile integration and the language choice belong to #201.

## Why

Redesign step 4a [#199](https://github.com/antonspl/teachdash/issues/199) establishes the shared controls needed by the desktop and phone app frames. The admin dialog already has the native close button built by #198, which provides a live surface for the new icon button.

## Research

The agreed angle was how tooltips, icon-only buttons and menus behave with keyboard and touch input, including when they appear, how they fit near the viewport edge and where focus goes on dismissal. The design code, existing dialog and menu pattern support a localized icon button, a visible-only tooltip and explicit focus rules for the menu. The native dialog needs a browser check for Escape and clipping. A fixture around the actual menu can verify forward and backward Tab order before Profile adopts it.

## What Changes

- Add shared `Tooltip`, `IconButton` and `Menu` primitives and their overlay positioning helper.
- Use `IconButton` for the localized header Close in Add teacher and the deactivation confirmation.
- Test the primitives and their keyboard, pointer and touch states in a browser fixture. Test the dialog integration on `/admin`.

## Capabilities

### Modified Capabilities

- `web-client` gains shared icon-only control, tooltip and menu behavior, and refines how Escape dismisses an admin dialog.

## Impact

Frontend only. The change uses the shared UI tokens, existing translation bundles and existing frontend test runners.

## Scope

The desktop Profile menu and its language choice are part of #201. The phone frame is part of #202. The builder's item picker and its placement caller are part of #118. Menu typeahead and opener arrow shortcuts are deferred.
