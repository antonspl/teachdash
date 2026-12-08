# list-paging Specification

## Purpose
Shared paging and search for the long lists: the admin's teachers, a teacher's students and a teacher's courses. It fixes the query parameters, the `{items, total}` page shape, the search matching and the errors for bad paging or search input.

## Requirements

### Requirement: R1 Paged and searchable lists
The admin's teacher list, a teacher's students and a teacher's courses SHALL take `page` (default 0), `size` (1 to 100, default 20) and `q`, and return `{items, total}`; `total` counts all rows matching `q`. Bad `page` or `size` is 400 `VALIDATION_FAILED`. `q` is trimmed; blank is no filter; over 200 characters is 400 `TOO_LONG`; else a substring match ignoring case, ё equal to е, with `%`, `_` and `\` literal. Ties are ordered by `id`; rows the caller may not list are never returned or counted.

#### Scenario: list-paging/R1-S1 Pages and the total
- **GIVEN** a logged-in admin and 25 teachers
- **WHEN** the admin lists teachers with `size` 10 and `page` 0, 1 and 2
- **THEN** the responses are 200 with 10, 10 and 5 items, `total` 25 each time, and the 25 items are all different

#### Scenario: list-paging/R1-S2 Defaults are page 0 and size 20
- **GIVEN** a logged-in admin and 21 teachers
- **WHEN** the admin lists teachers with no `page` and no `size`
- **THEN** the response is 200 with 20 items and `total` 21, the same items as `page` 0 and `size` 20

#### Scenario: list-paging/R1-S3 A page past the end is empty
- **GIVEN** a logged-in admin and 25 teachers
- **WHEN** the admin lists teachers with `size` 10 and `page` 5
- **THEN** the response is 200 with empty `items` and `total` 25

#### Scenario: list-paging/R1-S4 Out-of-range paging parameters are rejected
- **GIVEN** a logged-in admin, a logged-in teacher with a student and a course
- **WHEN** the admin lists teachers, and the teacher lists students and courses, each with `page` -1, with `size` 0, with `size` 101, with `size` 1.5 and with `page` abc
- **THEN** every response is 400 with code `VALIDATION_FAILED`, `errors` is exactly `[{field: "page", code: "INVALID_FORMAT"}]`, `[{field: "size", code: "INVALID_FORMAT"}]`, `[{field: "size", code: "INVALID_FORMAT"}]`, `[{field: "size", code: "INVALID_TYPE"}]` and `[{field: "page", code: "INVALID_TYPE"}]` in that order for each endpoint, and no body contains "abc"
- **AND** `size` 100 is accepted on each endpoint

#### Scenario: list-paging/R1-S5 A search text over 200 characters is rejected
- **GIVEN** a logged-in admin, a logged-in teacher with a student and a course
- **WHEN** the admin lists teachers, and the teacher lists students and courses, each with `q` of 201 Cyrillic letters ("Ж"), and then of 200
- **THEN** the first responses are 400 with code `VALIDATION_FAILED` and `errors` exactly `[{field: "q", code: "TOO_LONG"}]`, no body contains "Ж", and the second responses are 200 with empty `items` and `total` 0

#### Scenario: list-paging/R1-S6 A blank search text is no filter
- **GIVEN** a logged-in admin and the teachers "Анна Иванова" and "Boris Smith"
- **WHEN** the admin lists teachers with `q` "", with `q` of three spaces, with `q` of a no-break space and a tab, and with no `q`
- **THEN** all four responses are 200 with both teachers in `items` and `total` 2

#### Scenario: list-paging/R1-S7 Search ignores case in Latin and Cyrillic
- **GIVEN** a logged-in admin and the teachers "Петров", "Иванов" and "petrov"
- **WHEN** the admin lists teachers with `q` "ПЕТР", with `q` "петр", with `q` "Petr" and with `q` "PETROV"
- **THEN** the first two responses have `items` "Петров" only, and the last two have `items` "petrov" only, each with `total` 1

#### Scenario: list-paging/R1-S8 Search treats ё and е as equal
- **GIVEN** a logged-in admin and the teachers "Фёдор", "ФЁКЛА", "Федя" and "Федор"
- **WHEN** the admin lists teachers with `q` "федор", with `q` "ФЁДОР", with `q` "фекла" and with `q` "фёд"
- **THEN** the first two responses have exactly "Федор" and "Фёдор" in `items` with `total` 2, the third has "ФЁКЛА" only with `total` 1, and the fourth has exactly "Федя", "Федор" and "Фёдор" with `total` 3

#### Scenario: list-paging/R1-S9 Search wildcards and backslash match themselves
- **GIVEN** a logged-in admin and the teachers "100% Anna", "Anna_B", "AnnaXB", "C:\dir" and "Annabel"
- **WHEN** the admin lists teachers with `q` "%", with `q` "a_b" and with `q` "\"
- **THEN** the responses have `items` "100% Anna" only, "Anna_B" only and "C:\dir" only, each with `total` 1

#### Scenario: list-paging/R1-S10 A search text is a trimmed substring
- **GIVEN** a logged-in admin and the teachers "Анна Иванова", "Ivan Petrov" and "Boris"
- **WHEN** the admin lists teachers with `q` "  нна  " and with `q` "van"
- **THEN** the first response has `items` "Анна Иванова" only, and the second has "Ivan Petrov" only, each with `total` 1

#### Scenario: list-paging/R1-S11 Search and paging work together
- **GIVEN** a logged-in admin, 12 teachers whose names contain "Иван" and 13 whose names do not
- **WHEN** the admin lists teachers with `q` "иван", `size` 5 and `page` 2
- **THEN** the response is 200 with 2 items, all containing "Иван", and `total` 12

#### Scenario: list-paging/R1-S12 Rows with equal names keep a stable order across pages
- **GIVEN** a logged-in admin and five teachers all named "Анна Иванова" with the fixed ids ending in 0001 to 0005, inserted in the order 0003, 0005, 0001, 0004, 0002
- **WHEN** the admin lists teachers with `size` 2 and `page` 0, 1 and 2
- **THEN** the pages hold the ids 0001 and 0002, 0003 and 0004, and 0005, so no teacher is repeated or skipped

#### Scenario: list-paging/R1-S13 Another teacher's rows are not returned or counted
- **GIVEN** a logged-in teacher A with the student "Anna A" and the course "Anna course A", and a teacher B with the students "Anna B1" and "Anna B2" and the courses "Anna course B1" and "Anna course B2"
- **WHEN** teacher A lists students and courses with `q` "anna", and with `size` 1 and `page` 1
- **THEN** the first responses have one item each, "Anna A" and "Anna course A", with `total` 1, and the second responses have empty `items` and `total` 1
