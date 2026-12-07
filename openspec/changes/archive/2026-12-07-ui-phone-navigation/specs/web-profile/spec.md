# Web profile delta

## MODIFIED Requirements

### Requirement: R1 Profile page for every role

The web client SHALL show a profile page at `/profile` to a logged-in user of any role;
an anonymous visitor gets the login page. The page SHALL show the user's email as plain
text, a profile form and a password form. Below 64rem the title bar SHALL show a
localized parent line and a Back control that opens the signed-in role's landing page.
At 64rem and wider the rail provides that destination. At every width the Profile menu
shows the user's name (web-client R36). All text SHALL come from the translation resources.

#### Scenario: web-profile/R1-S1 Each role opens the profile
- **GIVEN** a logged-in admin, a logged-in teacher and a logged-in student, one at a time
- **WHEN** each opens `/profile` and then opens the Profile menu, in separate runs below 64rem and at 64rem and wider
- **THEN** each stays on the profile page and sees their own name in the menu head

#### Scenario: web-profile/R1-S2 Anonymous visitor gets the login page
- **GIVEN** nobody is logged in
- **WHEN** `/profile` is opened
- **THEN** the login page is shown

#### Scenario: web-profile/R1-S3 Page shows the current values
- **GIVEN** a logged-in teacher "Anna Smith" with email "anna@example.com" and time zone "Europe/Moscow"
- **WHEN** `/profile` is rendered
- **THEN** "anna@example.com" is shown as text and not in a field
- **AND** the name field holds "Anna Smith", the time zone select has "Europe/Moscow" selected, and the three password fields are empty

#### Scenario: web-profile/R1-S4 Back to cabinet opens the user's own cabinet
- **GIVEN** a logged-in admin, teacher and student in separate runs below 64rem in English and Russian
- **WHEN** each opens `/profile` directly, also entering `/Profile/` in a separate run
- **THEN** the title bar presents the localized role destination above its Profile heading and the Back button has a localized accessible name that includes that destination
- **AND** before activating Back, on a hover-capable input at narrow width, hovering it for the tooltip delay or bringing keyboard-visible focus to it shows "Back" or «Назад» where a safe placement fits. The tooltip stays within the viewport inset and clear of the trigger, its focus ring and the first Profile content row, and stays hidden when no safe placement fits
- **AND** Escape dismisses the visible tooltip without changing focus, and a primary touch input keeps it hidden while retaining the localized accessible name
- **WHEN** the user activates Back
- **THEN** the page opens `/admin`, `/teacher` or `/student` for the respective role and focus moves to its h1

#### Scenario: web-profile/R1-S5 Page fits a phone
- **GIVEN** a logged-in teacher with a 200-character name and a 360-pixel-wide screen
- **WHEN** `/profile` is opened, and then `/teacher`
- **THEN** neither page has a horizontal scroll

#### Scenario: web-profile/R1-S6 Profile waits for the startup check
- **GIVEN** the request for the current user is still running
- **WHEN** `/profile` is opened
- **THEN** the loading state is shown, and neither the login page nor the profile

#### Scenario: web-profile/R1-S7 Startup error on the profile page
- **GIVEN** the request for the current user fails with a network error
- **WHEN** `/profile` is opened
- **THEN** the translated startup error with a "Try again" button is shown, as on a cabinet page

#### Scenario: web-profile/R1-S8 The rail's first item replaces Back to cabinet at 64rem and wider
- **GIVEN** a logged-in student on `/profile` at 64rem and wider, and in a separate run a logged-in admin
- **WHEN** the person opens the page
- **THEN** the page has the desktop rail and no title bar Back control
- **WHEN** the person activates the rail's first item
- **THEN** the student's rail item opens `/student` and the admin's rail item "Teachers" opens `/admin`
