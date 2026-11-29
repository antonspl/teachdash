# Spec Delta

## MODIFIED Requirements

### Requirement: R32 Admin modal dialog dismissal and focus

Admin dialogs SHALL be native modals named by their titles and set initial focus as described below. Localized header Close, Cancel and Escape SHALL dismiss an idle dialog and restore opener focus. Escape SHALL first dismiss a visible tooltip without moving focus. The dialog SHALL stay open during the action request. Focus after the request SHALL follow the scenarios.

#### Scenario: web-client/R32-S1 The first field or safe action receives focus
- **GIVEN** a logged-in admin and an available teacher to deactivate
- **WHEN** the admin opens Add teacher and the deactivate confirmation in separate runs
- **THEN** each is a modal named by its visible title
- **AND** Name has focus in Add teacher and Cancel has focus in the confirmation, with Cancel before Confirm in the footer order

#### Scenario: web-client/R32-S2 Idle dismissals return focus to the opener
- **GIVEN** an idle Add teacher or deactivate dialog opened by its page action, with a run for each dismissal method and UI language, and with the tooltip hidden for the Escape run
- **WHEN** the admin activates the header button named “Close dialog” or «Закрыть диалог», presses footer Cancel, or presses Escape
- **THEN** the dialog closes without sending its action request, and focus returns to the element that opened it

#### Scenario: web-client/R32-S3 A running request keeps the dialog open
- **GIVEN** a held create or deactivate request after the corresponding dialog is submitted
- **WHEN** the admin tries to use either dismissal button or presses Escape, including a browser that still closes the native modal
- **THEN** header Close and footer Cancel are disabled, the action keeps its existing busy treatment, and the dialog stays open or recovers from the native close while the request is running
- **AND** the header Close tooltip stays hidden

#### Scenario: web-client/R32-S4 The replacement action receives focus after deactivation
- **GIVEN** a logged-in admin who opened a teacher's deactivate dialog
- **WHEN** confirmation succeeds and the refreshed row replaces Deactivate with Reactivate
- **THEN** focus goes to Reactivate if it was lost or was still on Deactivate when it disappeared
- **AND** if the admin moved focus to another available control before the replacement, that control keeps focus

#### Scenario: web-client/R32-S5 A create error keeps the keyboard flow in the dialog
- **GIVEN** the admin entered valid values in Add teacher and the request will fail with a form-level error
- **WHEN** the admin submits the form and the error arrives
- **THEN** the dialog stays open with its entered values and its localized error alert
- **AND** keyboard focus is within the dialog and its normal tab order is available again

#### Scenario: web-client/R32-S6 A deactivation error returns focus to the opener
- **GIVEN** the admin opened the deactivate dialog and the request will fail while the original Deactivate action remains available
- **WHEN** the admin confirms and the error arrives
- **THEN** the dialog closes, the localized error appears as an alert in the list feedback area, and focus returns to the original Deactivate action

#### Scenario: web-client/R32-S7 Escape dismisses the tooltip before dismissing the modal
- **GIVEN** an idle Add teacher or deactivate dialog in the running app, in a browser with hover support, with the localized tooltip revealed by keyboard focus on Close or pointer hover while another control in the dialog keeps focus, in separate runs per dialog and reveal method
- **WHEN** the admin presses Escape
- **THEN** the tooltip hides, the dialog stays open and focus remains on the control that held it
- **AND** pressing Escape again closes the dialog without sending its action request and returns focus to its opener
- **AND** displaying and positioning the tooltip does not violate the app's style Content Security Policy

## ADDED Requirements

### Requirement: R33 Shared localized icon-only control

An icon-only button SHALL use native button behavior and expose its current localized name. The visible tooltip and the start of the accessible name SHALL come from the same live translation key. A caller MAY add context to the accessible name. A disabled icon-only button SHALL remain inactive and keep its tooltip hidden.

#### Scenario: web-client/R33-S1 Tooltip and accessible name share a live translation
- **GIVEN** an enabled icon-only button with an action translation key and an optional object of that action in a browser fixture
- **WHEN** a person focuses the button with a keyboard and the locale or action label changes while the button remains focused
- **THEN** the native button has the current localized accessible name starting with the tooltip text, followed by the object when supplied
- **AND** the tooltip uses the current action text alone, is an `aria-hidden` sibling of the button and the button has no `title` attribute
- **AND** activating the button with Enter or Space invokes its action once per activation

#### Scenario: web-client/R33-S2 Disabled controls suppress the tooltip
- **GIVEN** an icon-only button whose enabled tooltip is visible
- **WHEN** it becomes disabled and a person tries to hover, focus or activate it
- **THEN** the tooltip is hidden and the native disabled button cannot be focused or activated

### Requirement: R34 Tooltip visibility and safe placement

A tooltip SHALL be available on hover and keyboard-visible focus when the primary input supports hover. While visible, it SHALL support pointer movement onto the tooltip and dismissal with Escape without moving focus. It SHALL stay inside the viewport without obscuring the trigger, its focus ring or the row below its trigger. A tooltip SHALL be hidden while its trigger's menu is open.

#### Scenario: web-client/R34-S1 Pointer hover shows a persistent tooltip after the delay
- **GIVEN** an enabled trigger with hover support and no keyboard focus
- **WHEN** the pointer enters and remains on the trigger
- **THEN** the tooltip stays hidden during the first 400 ms and appears when the delay elapses
- **AND** moving onto the tooltip keeps it visible, and leaving both trigger and tooltip hides it
- **AND** leaving the trigger before the delay elapses cancels the pending tooltip
- **AND** pressing Escape while hovering hides the tooltip without moving focus, it stays hidden with the pointer stationary beyond another 400 ms, and leaving and hovering the trigger again allows it to show after the delay

#### Scenario: web-client/R34-S2 Keyboard focus shows the tooltip immediately and Escape dismisses it
- **GIVEN** an enabled trigger with hover support
- **WHEN** a person brings keyboard-visible focus to it
- **THEN** the tooltip shows immediately and remains visible while focus stays there unless dismissed
- **AND** Escape hides it without moving focus, and leaving and returning with the keyboard allows it to show again

#### Scenario: web-client/R34-S3 Primary touch input suppresses the tooltip at either width
- **GIVEN** an enabled icon-only trigger with `hover: none`, in separate runs at 360 CSS px and at 64 rem or wider
- **WHEN** it receives keyboard focus or a person taps it
- **THEN** the tooltip stays hidden, the accessible name remains available and the tap activates the button directly

#### Scenario: web-client/R34-S4 Tooltip placement keeps the viewport and nearby controls clear
- **GIVEN** fixture triggers with room above, near the top or side viewport edge, or in bordered compact rows with another row below, and the Close trigger in a scrollable admin modal, in separate runs
- **WHEN** a person reveals the tooltip
- **THEN** it centres above the trigger when possible and shifts within a `0.5rem` viewport inset when needed
- **AND** with insufficient room above it tries below if the lower row stays clear, then to the side, and stays hidden if no safe position fits
- **AND** a displayed tooltip leaves the trigger and its focus ring unobscured, remains reachable from the trigger by pointer, and never covers the row below
- **AND** when fixture scrolling or viewport resizing moves the trigger after reveal, or when the real admin modal scrolls with its Close tooltip visible, the tooltip moves to a valid placement beside the trigger or hides if the trigger is no longer visible or no safe position fits, without moving keyboard focus

#### Scenario: web-client/R34-S5 Opening the trigger's menu hides its tooltip
- **GIVEN** a menu button with a visible tooltip
- **WHEN** a person opens its menu and returns the pointer to the trigger while the menu remains open
- **THEN** the tooltip hides when the menu opens and stays hidden while the menu is open

### Requirement: R35 Shared menu keyboard and focus behavior

A shared menu SHALL have a native opener and an accessible name from its noninteractive header. It SHALL manage focus through its actionable items and preserve the normal focus destination on Tab, outside click and selection. Escape SHALL close the menu and restore focus to its opener.

#### Scenario: web-client/R35-S1 The menu opens from the native trigger and focuses its first action
- **GIVEN** a closed menu with a native opener, a noninteractive heading and multiple actions
- **WHEN** the opener is activated by click, Enter or Space in separate runs
- **THEN** the opener identifies a menu with `aria-haspopup="menu"`, `aria-expanded` changes from false to true, and `aria-controls` identifies the menu
- **AND** the menu has role `menu`, is labelled by the heading with `aria-labelledby`, and focuses its first actionable `menuitem`

#### Scenario: web-client/R35-S2 Arrow keys and endpoints move focus among the actions
- **GIVEN** the open menu has several actionable items
- **WHEN** a person presses ArrowDown, ArrowUp, Home or End
- **THEN** focus moves to the next, previous, first or last actionable item respectively, wrapping for ArrowDown and ArrowUp
- **AND** the heading and dividers do not receive focus

#### Scenario: web-client/R35-S3 Tab and Shift+Tab close the menu and continue the page focus order
- **GIVEN** the menu button sits between two focusable page controls and a middle menu item has focus in the open menu
- **WHEN** a person presses Tab or Shift+Tab in separate runs
- **THEN** the menu closes, the opener reports its collapsed state and focus goes to the next or previous page control respectively

#### Scenario: web-client/R35-S4 Escape closes the menu and restores the opener
- **GIVEN** an open menu with a menu item focused
- **WHEN** a person presses Escape
- **THEN** the menu closes, the opener reports its collapsed state and focus returns to the opener

#### Scenario: web-client/R35-S5 Outside click closes the menu and preserves resulting focus
- **GIVEN** an open menu and a focusable control outside it
- **WHEN** a person clicks the outside control
- **THEN** the menu closes, the opener reports its collapsed state and focus stays on the clicked control

#### Scenario: web-client/R35-S6 Selecting an action follows its focus destination
- **GIVEN** the open menu contains a same-view action targeting the opener and a view-changing action targeting the destination heading
- **WHEN** a person selects each action by pointer or by its native keyboard activation keys, in separate runs using Enter and also Space where the action is a native button
- **THEN** the selected action runs once, the menu closes and focus goes to the destination designated by the caller for that action
