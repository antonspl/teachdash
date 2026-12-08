## MODIFIED Requirements

### Requirement: R12 Teacher list shows whether a password is set
`GET /api/admin/teachers` SHALL return a page `{items, total}` of the teachers (list-paging R1); `q` matches a teacher's name or email. Teachers are ordered by name, ignoring case and following each alphabet, then by `id`. Each item of the list SHALL have the teacher's `nativeLanguage` and a boolean `hasPassword`: `false` until
the teacher sets a password, `true` afterwards. It does not depend on whether the teacher
is active. The list MUST NOT return the password hash.

#### Scenario: accounts/R12-S1 Admin sees no password set
- **GIVEN** a logged-in admin and a teacher the admin created, who has not set a password
- **WHEN** the admin lists teachers
- **THEN** the teacher's list item has `hasPassword` equal to `false`

#### Scenario: accounts/R12-S2 Admin sees a password has been set
- **GIVEN** a logged-in admin and a teacher the admin created, who set a password with the set-password link from the creation
- **WHEN** the admin lists teachers
- **THEN** the teacher's list item has `hasPassword` equal to `true`, and its fields are exactly `id`, `name`, `email`, `role`, `timeZone`, `nativeLanguage`, `active` and `hasPassword`

#### Scenario: accounts/R12-S3 Deactivated teachers keep their password status
- **GIVEN** a logged-in admin, a deactivated teacher with a password and a deactivated teacher who never set one
- **WHEN** the admin lists teachers
- **THEN** `hasPassword` is `true` for the first teacher and `false` for the second

#### Scenario: accounts/R12-S4 Admin searches teachers by name or email
- **GIVEN** a logged-in admin and the teachers "Анна Петрова" (anna@example.com), "Boris Smith" (petrov.b@example.com) and "Clara Jones" (clara@example.com)
- **WHEN** the admin lists teachers with `q` "петр", and then with `q` "PETROV.B@"
- **THEN** the first response is 200 with `items` "Анна Петрова" only and `total` 1, the second is 200 with `items` "Boris Smith" only and `total` 1, and the admin account is in neither

#### Scenario: accounts/R12-S5 Teachers are ordered by name across alphabets
- **GIVEN** a logged-in admin and the teachers "Boris", "anna", "Ёлка", "Анна" and "яна"
- **WHEN** the admin lists teachers
- **THEN** the names in `items` are "anna", "Boris", "Анна", "Ёлка", "яна" in that order, and `total` is 5
