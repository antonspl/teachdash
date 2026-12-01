# Spec Delta

## MODIFIED Requirements

### Requirement: R1 Profile page for every role

The web client SHALL show a profile page at `/profile` to a logged-in user of any role;
an anonymous visitor gets the login page. The page SHALL show the user's email as plain
text, a profile form and a password form. Below 64rem it SHALL also show the cabinet
header with a "Back to cabinet" button, which opens the user's own cabinet, in place of
"Profile". At 64rem and wider it SHALL have no header and no "Back to cabinet": the
rail's first item opens the user's own cabinet and the Profile menu shows the user's
name (web-client R36). All text SHALL come from the translation resources.

#### Scenario: web-profile/R1-S1 Each role opens the profile
- **GIVEN** a logged-in admin, a logged-in teacher and a logged-in student, one at a time
- **WHEN** each opens `/profile`
- **THEN** each sees the profile page with their own name in the header below 64rem, or in the head of the opened Profile menu at 64rem and wider, and nobody is sent to a cabinet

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
- **GIVEN** a logged-in student on `/profile` below 64rem
- **WHEN** the student presses "Back to cabinet"
- **THEN** `/student` is shown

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
- **WHEN** the person opens the page and then activates the rail's first item
- **THEN** the page has no header and no "Back to cabinet" button
- **AND** the student's rail item opens `/student` and the admin's rail item "Teachers" opens `/admin`
