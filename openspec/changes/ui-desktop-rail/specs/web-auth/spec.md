# Spec Delta

## MODIFIED Requirements

### Requirement: R3 Role cabinets

Each role SHALL have a cabinet page: `/admin`, `/teacher` and `/student`. The teacher
and student cabinets are empty; the admin cabinet shows the teachers page
(web-admin-teachers). Every cabinet page SHALL give the user's name, a "Profile" entry
that opens the profile page (web-profile) and a "Log out" entry. Below 64rem these are
in a header, as a name, a "Profile" button and a "Log out" button. At 64rem and wider
they are in the Profile menu of the rail (web-client R36). All text SHALL come from the
translation resources.

#### Scenario: web-auth/R3-S1 Cabinet shows the role and the user's name
- **GIVEN** the current user is a teacher named "Anna Smith"
- **WHEN** `/teacher` is rendered below 64rem, and again at 64rem and wider with the Profile menu opened
- **THEN** the page shows the translated teacher cabinet title
- **AND** below 64rem the header shows "Anna Smith", a "Profile" button and a "Log out" button
- **AND** at 64rem and wider the open Profile menu shows "Anna Smith" in its head and has a "Profile" item and a "Log out" item

#### Scenario: web-auth/R3-S2 Profile button opens the profile
- **GIVEN** a logged-in admin on `/admin`
- **WHEN** the admin presses "Profile" in the header below 64rem, and in a separate run chooses "Profile" in the Profile menu at 64rem and wider
- **THEN** `/profile` is shown

### Requirement: R4 Logout

The "Log out" entry (the header button below 64rem, the Profile menu item at 64rem and
wider) SHALL end the session and show the login page. If the logout request fails
because the session has already ended, the result SHALL be the same. If it fails for
another reason, the page SHALL stay and show a translated error.

#### Scenario: web-auth/R4-S1 Logout ends the session
- **GIVEN** a logged-in student on `/student`
- **WHEN** the student presses "Log out" in the header below 64rem, and in a separate run chooses "Log out" in the Profile menu at 64rem and wider
- **THEN** the login page is shown
- **AND** opening `/student` afterwards shows the login page

#### Scenario: web-auth/R4-S2 Logout with an already ended session
- **GIVEN** the logout request returns 401 with code `UNAUTHENTICATED`
- **WHEN** the user presses "Log out" in the header below 64rem, and in a separate run chooses "Log out" in the Profile menu at 64rem and wider
- **THEN** the login page is shown without an error message
- **AND** at 64rem and wider focus is on the login page's h1, because the person pressed Log out

#### Scenario: web-auth/R4-S3 Logout that fails for another reason
- **GIVEN** the logout request fails with a network error or a 500
- **WHEN** the user presses "Log out" in the header below 64rem, and in a separate run chooses "Log out" in the Profile menu at 64rem and wider
- **THEN** the cabinet stays and a translated error is shown
