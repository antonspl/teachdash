# Web auth delta

## MODIFIED Requirements

### Requirement: R3 Role cabinets

Each role SHALL have a cabinet page: `/admin`, `/teacher` and `/student`. The teacher
and student cabinets are empty; the admin cabinet shows the teachers page
(web-admin-teachers). Every cabinet page SHALL give the user's name, a "Profile" entry
that opens the profile page (web-profile) and a "Log out" entry in the Profile menu
at every width (web-client R36). All text SHALL come
from the translation resources.

#### Scenario: web-auth/R3-S1 Cabinet shows the role and the user's name
- **GIVEN** the current user is a teacher named "Anna Smith"
- **WHEN** `/teacher` is rendered and the Profile menu is opened, in separate runs below 64rem and at 64rem and wider
- **THEN** the page shows the translated teacher cabinet title
- **AND** the open Profile menu shows "Anna Smith" in its head and has a "Profile" item and a "Log out" item

#### Scenario: web-auth/R3-S2 Profile button opens the profile
- **GIVEN** a logged-in admin on `/admin`
- **WHEN** the admin chooses "Profile" in the Profile menu, in separate runs below 64rem and at 64rem and wider
- **THEN** `/profile` is shown

### Requirement: R4 Logout

The "Log out" item in the Profile menu SHALL end the session and show the login page
at every width. If the logout request fails
because the session has already ended, the result SHALL be the same. If it fails for
another reason, the page SHALL stay and show a translated error.

#### Scenario: web-auth/R4-S1 Logout ends the session
- **GIVEN** a logged-in student on `/student`
- **WHEN** the student chooses "Log out" in the Profile menu, in separate runs below 64rem and at 64rem and wider
- **THEN** the login page is shown
- **AND** opening `/student` afterwards shows the login page

#### Scenario: web-auth/R4-S2 Logout with an already ended session
- **GIVEN** the logout request returns 401 with code `UNAUTHENTICATED`
- **WHEN** the user chooses "Log out" in the Profile menu, in separate runs below 64rem and at 64rem and wider
- **THEN** the login page is shown without an error message
- **AND** at either width focus is on the login page's h1, because the person pressed Log out

#### Scenario: web-auth/R4-S3 Logout that fails for another reason
- **GIVEN** the logout request fails with a network error or a 500
- **WHEN** the user chooses "Log out" in the Profile menu, in separate runs below 64rem and at 64rem and wider
- **THEN** the cabinet stays and a translated error is shown
