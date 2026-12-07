# Web auth delta

## MODIFIED Requirements

### Requirement: R3 Role cabinets

Each role SHALL have a cabinet page: `/admin`, `/teacher` and `/student`. The student
cabinet is empty; the teacher cabinet shows the Courses page
(web-content-structure) and the admin cabinet shows the teachers page
(web-admin-teachers). Every cabinet page SHALL give the user's name, a "Profile" entry
that opens the profile page (web-profile) and a "Log out" entry in the Profile menu
at every width (web-client R36). All text SHALL come
from the translation resources.

#### Scenario: web-auth/R3-S1 Cabinet shows the role and the user's name
- **GIVEN** the current user is a teacher named "Anna Smith"
- **WHEN** `/teacher` is rendered and the Profile menu is opened, in separate runs below 64rem and at 64rem and wider
- **THEN** the page shows the translated Courses title as its h1
- **AND** the open Profile menu shows "Anna Smith" in its head and has a "Profile" item and a "Log out" item

#### Scenario: web-auth/R3-S2 Profile button opens the profile
- **GIVEN** a logged-in admin on `/admin`
- **WHEN** the admin chooses "Profile" in the Profile menu, in separate runs below 64rem and at 64rem and wider
- **THEN** `/profile` is shown
