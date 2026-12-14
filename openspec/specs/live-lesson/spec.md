# live-lesson Specification

## Purpose
Lets a teacher start a live session on one lesson of one own course with 1 to 30 own students who have the lesson open, read the current session or one by id, and end it; one active session per teacher, and a session older than the max duration (12 h) counts as ended. A student reads the active session they take part in. Participants are removed with their lesson access, and deleting the lesson or the course deletes the session.

## Requirements

### Requirement: R1 A teacher starts a live session on a lesson
`POST /api/teacher/live-sessions` with `{courseId, lessonId, studentIds}` SHALL start a session on the caller's lesson for 1 to `teachdash.live.max-participants` (30) distinct students, each assigned to the course with the lesson open, and return 201 `{id, courseId, lessonId, startedAt, endedAt, participants: [{studentId, name}]}`, `endedAt` null, participants ordered by name as student-enrolment R2, then `studentId`. A teacher has one active session at most.

#### Scenario: live-lesson/R1-S1 Start a session on an English lesson with two students
- **GIVEN** a logged-in teacher A with the course "English B1", its lesson "Past simple", the students "Boris" and "anna" assigned to the course with the lesson open for both, and the clock fixed
- **WHEN** teacher A starts a session on the lesson with the ids of "Boris" and "anna"
- **THEN** the response is 201 with `courseId`, `lessonId`, `startedAt` equal to the fixed clock value, `endedAt` null and the participants "anna" and "Boris" in that order, each with exactly `studentId` and `name`; exactly one session and two participants are stored, and the lesson and its items are not copied

#### Scenario: live-lesson/R1-S2 Start a session on a Russian course with Cyrillic names
- **GIVEN** a logged-in teacher A with the course "Литература 9 класс" (instruction "ru", no target), its lesson "Падежи и склонения", and the students "Яна Орлова", "Ёлка" and "Анна Иванова" assigned to it with the lesson open for all three
- **WHEN** teacher A starts a session on the lesson with the three student ids
- **THEN** the response is 201 with the participants "Анна Иванова", "Ёлка", "Яна Орлова" in that order, and the names are the students' own names

#### Scenario: live-lesson/R1-S3 The number of students is limited to 30
- **GIVEN** a logged-in teacher A with a course and a lesson, 31 students assigned to the course with the lesson open, and a second teacher A2 in the same state with 30 students
- **WHEN** teacher A starts a session with all 31 students, and teacher A2 starts a session with all 30
- **THEN** teacher A's response is 400 with code `VALIDATION_FAILED` and `errors` with the code `TOO_LONG` at field `studentIds`, no session is stored for teacher A, and teacher A2's response is 201 with 30 participants

#### Scenario: live-lesson/R1-S4 A malformed body is rejected with field errors
- **GIVEN** a logged-in teacher A with a course, a lesson and a student "Anna" assigned with the lesson open
- **WHEN** teacher A starts a session with each of these bodies: no `studentIds`, `studentIds` null, `studentIds` a string, `studentIds` empty, `studentIds` with the id of "Anna" twice, `studentIds` with the id of "Anna" and null, `studentIds` with the id of "Anna" and an empty object, no `courseId`, `courseId` null and no `lessonId`
- **THEN** each response is 400 with code `VALIDATION_FAILED`: `REQUIRED` at `studentIds` for the missing, the null and the empty one, `INVALID_TYPE` at `studentIds` for the string, `INVALID_FORMAT` at `studentIds` for the duplicate and the null element, `INVALID_TYPE` at `studentIds[1]` for the object element, `REQUIRED` at `courseId` for the eighth and ninth, `REQUIRED` at `lessonId` for the tenth; and no session is stored

#### Scenario: live-lesson/R1-S5 Another teacher's, unknown and malformed ids are not found
- **GIVEN** teacher A logged in with the course "English B1", its lesson "Past simple" and a second lesson "Грамматика" in the course "Литература 9 класс", the student "Anna" assigned to "English B1" with "Past simple" open, a student "Борис" of teacher B, a student "Вера" with no teacher, a student "Глеб" of teacher A assigned to no course, an admin, and teacher B's course "Maths" with its lesson "Алгебра"
- **WHEN** teacher A starts a session with teacher B's course, with a course with an unknown id, with the course "not-a-uuid", with teacher B's lesson, with a lesson with an unknown id, with the lesson "not-a-uuid", with the lesson "Грамматика" of another own course, and then with "Anna" together with each of "Борис", "Вера", "Глеб", the admin's id, an unknown id and "not-a-uuid"
- **THEN** all thirteen responses are 404 with code `NOT_FOUND` and no `errors` property, none contains "Борис", "Вера", "Глеб", "Алгебра", "Maths" or "Грамматика", and no session is stored

#### Scenario: live-lesson/R1-S6 A student without the lesson open refuses the whole start
- **GIVEN** a logged-in teacher A with a course, a lesson, and the students "Anna" (lesson open) and "Борис" (assigned, lesson closed)
- **WHEN** teacher A starts a session with "Anna" and "Борис"
- **THEN** the response is 409 with code `LESSON_NOT_OPEN`, and no session and no participant is stored; after teacher A opens the lesson for "Борис" the same start returns 201

#### Scenario: live-lesson/R1-S7 A second session is refused while one is active
- **GIVEN** a logged-in teacher A with two lessons open for the students "Anna" and "Борис", an active session of teacher A on the first lesson with "Anna", and teacher B with an own lesson and student
- **WHEN** teacher A starts a session on the second lesson with "Борис", and teacher B starts a session
- **THEN** teacher A's response is 409 with code `LIVE_SESSION_ACTIVE` and no `errors` property, only the first session is stored for teacher A, and teacher B's response is 201

#### Scenario: live-lesson/R1-S8 Two starts at the same time give one session
- **GIVEN** a logged-in teacher A with a course, a lesson and a student "Anna" with the lesson open, and no session
- **WHEN** teacher A sends two starts with the same body at the same time
- **THEN** one response is 201 and the other is 409 with code `LIVE_SESSION_ACTIVE`, none is a 500, and exactly one active session of teacher A is stored

#### Scenario: live-lesson/R1-S9 Only active teachers start, and a write needs the CSRF token
- **GIVEN** a course, a lesson and a student with the lesson open of teacher A, a logged-in admin, a logged-in student, a logged-in teacher A who is then deactivated, a client with a CSRF cookie and no session, and a logged-in teacher B
- **WHEN** the admin, the student, teacher A and the client each start a session on the lesson, and teacher B does so without a CSRF token
- **THEN** the admin's and the student's responses are 403 with code `FORBIDDEN`, the deactivated teacher's and the client's responses are 401 with code `UNAUTHENTICATED`, teacher B's is 403 with code `CSRF_INVALID`, and no session is stored

#### Scenario: live-lesson/R1-S10 Checks run in a fixed order
- **GIVEN** a logged-in admin, a logged-in teacher A who is then deactivated, and a logged-in teacher B with an own course, an own lesson and two students with the lesson open, one of whom is in an active session, and a lesson of teacher A's
- **WHEN** the admin and teacher A each start a session with an empty `studentIds` and the ids "not-a-uuid", and teacher B starts a session with an empty `studentIds` and teacher A's lesson, then with teacher A's lesson and the active student, and then with an own lesson in which one student has the lesson closed and the other is in the active session
- **THEN** the admin's response is 403 with code `FORBIDDEN`, teacher A's is 401 with code `UNAUTHENTICATED`, teacher B's responses are in turn 400 `VALIDATION_FAILED`, 404 `NOT_FOUND` and 409 `LIVE_SESSION_ACTIVE`, and no new session is stored

### Requirement: R2 A teacher reads the current session, reads one by id and ends it
`GET /api/teacher/live-sessions/current` SHALL return 200 with the caller's active session, else 204 with an empty body; `GET /{id}` 200 with the caller's session (also ended, shape of R1) or 404; `POST /{id}/end` 204, also when already ended or expired (the first end time is kept). Active: not ended and started less than `teachdash.live.max-duration` (12 h) ago; an older one has `endedAt` = `startedAt` + max-duration. `current` (200, 204) and `/{id}` (200) carry `no-store`.

#### Scenario: live-lesson/R2-S1 The current session is returned, or 204
- **GIVEN** a logged-in teacher A with no session, a logged-in teacher B with an active session, and the clock fixed
- **WHEN** teacher A reads the current session, then starts a session with a student, reads the current session again, ends it and reads the current session a third time
- **THEN** the first read is 204 with an empty body, the second is 200 with the started session and `endedAt` null, the third is 204, teacher B's session is never returned to teacher A, and the three reads of teacher A (204, 200, 204) have a `Cache-Control` containing `no-store`

#### Scenario: live-lesson/R2-S2 A session is read by id, also after it ended
- **GIVEN** a logged-in teacher A with an ended session and an active session, each with participants, and teacher B with a session and a Cyrillic-named student "Борис"
- **WHEN** teacher A reads both sessions by id, teacher B's session, a session with an unknown id and the id "not-a-uuid"
- **THEN** the own reads are 200 with the full shape of R1, the ended one with its `endedAt`, the active one with `endedAt` null, both with `no-store`, and the last three are 404 with code `NOT_FOUND` and no `errors` property, none containing "Борис"

#### Scenario: live-lesson/R2-S3 Ending a session is idempotent and frees the teacher to start another
- **GIVEN** a logged-in teacher A with an active session, teacher B with an active session, and the clock fixed at T
- **WHEN** teacher A ends the session, the clock advances by one hour, teacher A ends it again, teacher A ends teacher B's session, a session with an unknown id and the id "not-a-uuid", and then starts a new session
- **THEN** the first two ends are 204 with an empty body and the session's `endedAt` is T after both, the next three are 404 with code `NOT_FOUND` and teacher B's session is still active, and the new start is 201

#### Scenario: live-lesson/R2-S4 A session expires after the maximum duration without a job
- **GIVEN** a logged-in teacher A with an active session started at T with a student who takes part, `teachdash.live.max-duration` of 12 hours, and a clock that advances
- **WHEN** the clock is at T plus 11 hours 59 minutes and teacher A reads the current session, then at T plus 12 hours teacher A reads the current session and the session by id, and the student reads the student session, and then teacher A starts a new session
- **THEN** the first read is 200 with `endedAt` null, the later reads of teacher A are 204 and 200 with `endedAt` equal to T plus 12 hours, the student's read is 204, and the new start is 201 with the earlier session stored as ended at T plus 12 hours

#### Scenario: live-lesson/R2-S5 Only active teachers read and end, and checks run in a fixed order
- **GIVEN** a session of teacher A, a logged-in admin, a logged-in student, a logged-in teacher A who is then deactivated, a client with a CSRF cookie and no session, and a logged-in teacher B
- **WHEN** each of them reads the current session and the session by id, and ends it, with teacher B ending it without a CSRF token, and the admin and teacher A then read and end the session "not-a-uuid"
- **THEN** the admin's and the student's responses are 403 with code `FORBIDDEN`, the deactivated teacher's and the client's are 401 with code `UNAUTHENTICATED`, teacher B's end is 403 with code `CSRF_INVALID`, for "not-a-uuid" the admin's responses are 403 and teacher A's are 401, neither a 404, and the session is still active

#### Scenario: live-lesson/R2-S6 Ending an expired session keeps the computed end
- **GIVEN** a logged-in teacher A with an active session started at T, `teachdash.live.max-duration` of 12 hours, and a clock at T plus 13 hours
- **WHEN** teacher A ends the session, and then reads it by id
- **THEN** the end is 204 with an empty body, and the read is 200 with `endedAt` equal to T plus 12 hours, not the clock value

### Requirement: R3 A student reads the session they take part in, and participants end with their access
`GET /api/student/live-session` SHALL return 200 `{id, courseId, lessonId, lessonTitle, teacherName, startedAt}` for the active session the caller takes part in, else 204; `Cache-Control` SHALL contain `no-store` on the 200 and the 204; no other participant is visible. Closing the lesson, unassigning or removing the student and deactivating the teacher SHALL remove the participant, the session goes on; deleting the lesson or the course deletes the session. Teacher, admin 403; no login 401.

#### Scenario: live-lesson/R3-S1 A student reads the session with a Cyrillic lesson title and sees no one else
- **GIVEN** a teacher "Мария Петрова" with the course "Литература 9 класс", the lesson "Падежи и склонения" and an active session started at T with the students "Анна Иванова" and "Boris", and the student "Вера" of the same teacher who is not in the session
- **WHEN** "Анна Иванова", "Boris" and "Вера" each read the student session
- **THEN** the first two responses are 200 with exactly `id`, `courseId`, `lessonId`, `lessonTitle` "Падежи и склонения", `teacherName` "Мария Петрова" and `startedAt` T, and a `Cache-Control` containing `no-store`; "Вера"'s response is 204 with an empty body and `no-store`; and no response contains the other participant's name or id

#### Scenario: live-lesson/R3-S2 No session, an ended session and other roles
- **GIVEN** a student "Anna" with no session, a student "Борис" whose session was ended by the teacher, a logged-in teacher, a logged-in admin, a student who is then deactivated and a client with no session
- **WHEN** each of them reads the student session
- **THEN** the responses of "Anna" and "Борис" are 204 with an empty body and `no-store`, the teacher's and the admin's are 403 with code `FORBIDDEN`, and the deactivated student's and the client's are 401 with code `UNAUTHENTICATED`

#### Scenario: live-lesson/R3-S3 Closing the lesson removes the participant and the session goes on
- **GIVEN** an active session of teacher A with the students "Anna" and "Борис", both with the lesson open
- **WHEN** teacher A closes the lesson for "Борис", and then "Борис" and "Anna" read the student session and teacher A reads the current session
- **THEN** "Борис"'s read is 204, "Anna"'s read is 200, and teacher A's current session is 200 with `endedAt` null and the participant "Anna" only

#### Scenario: live-lesson/R3-S4 Unassigning and removing a student remove the participant
- **GIVEN** an active session of teacher A with the students "Anna", "Борис" and "Вера"
- **WHEN** teacher A unassigns the course from "Anna", removes "Борис" from their students, and then reads the current session and "Вера" reads the student session
- **THEN** the current session is 200 with the participant "Вера" only and `endedAt` null, "Вера"'s read is 200, and no participant row of "Anna" or "Борис" is stored

#### Scenario: live-lesson/R3-S5 Deactivating the teacher removes the participants
- **GIVEN** a teacher A with a password, an active session with the students "Anna" and "Анна", and teacher B with an active session and the student "Глеб"
- **WHEN** the admin deactivates teacher A, and then "Anna", "Анна" and "Глеб" read the student session
- **THEN** the deactivation response is 204, the responses of "Anna" and "Анна" are 204, "Глеб"'s response is 200, and no participant of teacher A's session is stored

#### Scenario: live-lesson/R3-S6 Deleting the lesson or the course of an active session deletes the session
- **GIVEN** a logged-in teacher A with the course "Литература 9 класс", the lesson "Падежи и склонения" and a second lesson, an active session on the first lesson with the student "Анна", and the lesson open for her
- **WHEN** teacher A deletes the first lesson, and then reads the session by id and the current session, "Анна" reads the student session, and teacher A starts a session on the second lesson, and then, with the new session active, teacher A deletes the course
- **THEN** the deletion succeeds, the read by id is 404 with code `NOT_FOUND`, the current session is 204, "Анна"'s read is 204, no session and no participant row of the lesson is stored, the new start is 201, the course deletion succeeds and no session and no participant row of the course is stored
