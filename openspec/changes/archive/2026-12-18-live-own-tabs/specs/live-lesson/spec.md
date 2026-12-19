## ADDED Requirements

### Requirement: R15 A student's own submit or restart is announced to the student's own streams after commit
A student's own submit (R5) and restart of an item or a lesson (`answers` R15) SHALL, after commit, send `answer-updated` `{itemId}` (ids only) to every open stream of that student on the active session of the lesson, the calling tab included, one per stored or deleted answer. Other students and every teacher get no `answer-updated`. A refused or rolled-back call, a restart that deletes nothing and a student with no session send nothing.

#### Scenario: live-lesson/R15-S1 A submit reaches every tab of the student and nobody else
- **GIVEN** an active session of teacher A on the lesson "Past simple" with the students "Anna" and "Boris", two open streams of "Anna", one of "Boris" and one of teacher A, and a gap-fill item "I ___ to school yesterday."
- **WHEN** "Anna" submits the answer "went" to the item
- **THEN** both streams of "Anna" receive one `answer-updated` whose data is exactly `itemId` and no `answer-saved`, when it arrives the stored answer is already readable by "Anna" through `answers` R8, the stream of "Boris" receives nothing, and the teacher's stream receives `answer-saved` as R5 says and no `answer-updated`

#### Scenario: live-lesson/R15-S2 A restart of an item reaches every tab of the student
- **GIVEN** an active session of teacher A on the lesson "Past simple" with the students "Anna" and "Boris", two open streams of "Anna", one of "Boris" and an item that "Anna" has answered
- **WHEN** "Anna" restarts the item through `answers` R15
- **THEN** both streams of "Anna" receive one `answer-updated` with exactly `itemId`, the answer is already gone when it arrives, and the stream of "Boris" receives nothing

#### Scenario: live-lesson/R15-S3 A restart of a lesson sends one event per deleted answer, with Cyrillic data
- **GIVEN** an active session of teacher "Мария Петрова" on the lesson "Падежи и склонения" with the student "Анна Иванова" and an open stream of hers, three text items of which "Анна Иванова" answered two with "родительный" and "дательный", and a fourth answered item locked by homework
- **WHEN** "Анна Иванова" restarts the lesson through `answers` R15
- **THEN** her stream receives exactly two `answer-updated`, one for each deleted answer, none for the unanswered item and none for the locked one that was kept, and the whole text of the events contains neither "Анна Иванова" nor "родительный"

#### Scenario: live-lesson/R15-S4 A rejected, rolled-back or empty call sends nothing
- **GIVEN** an active session of teacher A with the student "Anna", an open stream of hers, a text item that is answered, a text item locked by homework that she has answered, and an unanswered text item
- **WHEN** "Anna" restarts the locked item, restarts an unknown item, submits an invalid body to the answered text item through the `answers` R2 submit, restarts the unanswered item and the restart of the answered text item runs inside a transaction that is rolled back after it returned
- **THEN** the responses are 409 `HOMEWORK_LOCKED`, 404 `NOT_FOUND`, 400 `VALIDATION_FAILED` and 204, the rolled-back restart leaves the answer stored, and her stream receives no `answer-updated`, only keepalive comments

#### Scenario: live-lesson/R15-S5 A student with no active session on the lesson gets nothing
- **GIVEN** teacher A with the students "Anna" (in the active session), "Вера" (not in the session) and "Boris" (in the session, a second lesson of the course is open for him), and an open stream of "Anna" and of "Boris"
- **WHEN** "Вера" submits an answer, "Boris" submits an answer to an item of the second lesson, the session is ended and "Anna" submits and restarts an answer, and in a new session the clock then passes the maximum duration and "Anna" submits again
- **THEN** all calls succeed, the answers are stored or deleted, and no stream receives `answer-updated`

#### Scenario: live-lesson/R15-S6 Another student and the owning teacher never get the student's event
- **GIVEN** an active session of teacher A with the students "Anna" and "Boris", and open streams of "Anna", "Boris", teacher A and a teacher B with an active session on another course
- **WHEN** "Anna" submits an answer and restarts it
- **THEN** only the streams of "Anna" receive `answer-updated` and no `answer-saved`, the streams of "Boris" and teacher B receive nothing, and the stream of teacher A receives no `answer-updated`

## MODIFIED Requirements

### Requirement: R5 A saved answer is announced to the teacher's streams after commit
`AnswerService.submit` SHALL, after its transaction commits, send `answer-saved` `{studentId, itemId}` to every open stream of the owning teacher on the session, only when the student takes part in an active session on that lesson. A student's stream never gets `answer-saved` (it gets `answer-updated`, `live-lesson` R15), a rejected or rolled-back submit sends nothing, and the event holds ids only, no answer text, name or result.

#### Scenario: live-lesson/R5-S1 A participant's saved answer reaches the teacher after commit
- **GIVEN** an active session of teacher A on the lesson "Past simple" with the students "Anna" and "Boris", open streams of teacher A, "Anna" and "Boris", and a gap-fill item "I ___ to school yesterday."
- **WHEN** "Anna" submits the answer "went" to the item
- **THEN** the teacher's stream receives `answer-saved` whose data is exactly `studentId` of "Anna" and `itemId`; when it arrives the stored answer is already readable by teacher A through `answers` R9; the streams of "Anna" receive `answer-updated` (`live-lesson` R15) and no `answer-saved`, and the stream of "Boris" receives nothing

#### Scenario: live-lesson/R5-S2 Every tab of the owning teacher gets it and no other teacher does
- **GIVEN** an active session of teacher A with the student "Anna" and two open teacher streams of teacher A, and teacher B with an active session on another course with an open stream
- **WHEN** "Anna" submits an answer to an item of the lesson
- **THEN** both streams of teacher A receive one `answer-saved` with the ids of "Anna" and the item, and teacher B's stream receives nothing

#### Scenario: live-lesson/R5-S3 A rejected submit sends nothing
- **GIVEN** an active session of teacher A with the student "Анна", an open teacher stream, an item of the lesson of type text in a Russian course, an item locked by homework (`HOMEWORK_LOCKED`) and an unknown item id
- **WHEN** "Анна" submits an invalid body to the text item, an answer to the locked item and an answer to the unknown item
- **THEN** the responses are 400 `VALIDATION_FAILED`, 409 `HOMEWORK_LOCKED` and 404 `NOT_FOUND`, and the teacher's stream receives no `answer-saved` for any of them, only keepalive comments

#### Scenario: live-lesson/R5-S4 Only a participant of an active session on that lesson is announced
- **GIVEN** teacher A with the students "Anna" (in the active session), "Вера" (not in the session) and "Boris" (in the session, a second lesson of the course is open for him), and an open teacher stream
- **WHEN** "Вера" submits an answer to an item of the session's lesson, "Boris" submits an answer to an item of the second lesson, the session is ended and "Anna" submits an answer, and a new session is started in which the clock then passes the maximum duration and "Anna" submits again
- **THEN** all four submits are 200 and stored, and the teacher's streams receive no `answer-saved` for them

#### Scenario: live-lesson/R5-S5 The event of a Russian answer holds ids only
- **GIVEN** an active session of teacher "Мария Петрова" on the lesson "Падежи и склонения" with the student "Анна Иванова" and an open teacher stream
- **WHEN** "Анна Иванова" submits the answer "родительный" to a text item
- **THEN** the stream receives `answer-saved` with exactly `studentId` and `itemId` and the whole event text contains neither "Анна Иванова" nor "родительный"

#### Scenario: live-lesson/R5-S6 A new session after an ended one is announced
- **GIVEN** teacher A with the student "Anna", an ended session of teacher A on the lesson in which "Anna" took part, a new active session on the same lesson with "Anna" and an open teacher stream of the new session
- **WHEN** "Anna" submits an answer to an item of the lesson
- **THEN** the new session's teacher stream receives exactly one `answer-saved` with the ids of "Anna" and the item

#### Scenario: live-lesson/R5-S7 A rolled-back submit sends nothing
- **GIVEN** an active session of teacher A with the student "Anna", an open teacher stream and a gap-fill item of the lesson
- **WHEN** "Anna"'s submit runs inside a transaction that is rolled back after the submit returned, and then "Anna" submits again normally
- **THEN** no answer of the rolled-back submit is stored, the teacher's stream receives no `answer-saved` for it, and it receives exactly one `answer-saved` for the committed submit

### Requirement: R11 A deleted answer is announced to the teacher's streams after commit
A student's restart (`answers` R15) and a teacher's reset (`answers` R16) of an item or a lesson SHALL, after commit, send `answer-saved` `{studentId, itemId}` to every open stream of the owning teacher, one event per deleted answer (locked ones too for a reset), in any order, only when the student takes part in an active session on that lesson (as R5). A delete that removes nothing, a locked item the student's lesson restart skips, a refused or rolled-back call sends nothing. Ids only.

#### Scenario: live-lesson/R11-S1 A student's restart of an item reaches the teacher
- **GIVEN** an active session of teacher A on the lesson "Past simple" with the students "Anna" and "Boris", open streams of teacher A, "Anna" and "Boris", and a gap-fill item "I ___ to school yesterday." that "Anna" has answered
- **WHEN** "Anna" restarts the item through `answers` R15
- **THEN** the teacher's stream receives one `answer-saved` whose data is exactly `studentId` of "Anna" and `itemId`; when it arrives the answer is already gone; the streams of "Anna" receive `answer-updated` (`live-lesson` R15) and no `answer-saved`, and the stream of "Boris" receives nothing

#### Scenario: live-lesson/R11-S2 A student's restart of a lesson sends one event per deleted answer, with Cyrillic data
- **GIVEN** an active session of teacher "Мария Петрова" on the lesson "Падежи и склонения" with the student "Анна Иванова", an open teacher stream, three text items of which "Анна Иванова" answered two with "родительный" and "дательный", the third unanswered, and a fourth answered item locked by homework
- **WHEN** "Анна Иванова" restarts the lesson through `answers` R15
- **THEN** the teacher's stream receives exactly two `answer-saved`, one for each deleted answer, none for the unanswered item and none for the locked one that was kept, and the whole text of the events contains neither "Анна Иванова" nor "родительный"

#### Scenario: live-lesson/R11-S3 A teacher's reset of an item and of a lesson reaches every tab of that teacher only
- **GIVEN** an active session of teacher A on the lesson "Past simple" with the student "Anna" who answered three items, the third locked by homework, two open teacher streams of teacher A, and teacher B with an active session on another course and an open stream
- **WHEN** teacher A resets the first answer through `answers` R16 and then resets the lesson
- **THEN** each stream of teacher A receives three `answer-saved`, one for each of the three items with the id of "Anna", the locked one included, in any order, and teacher B's stream receives nothing

#### Scenario: live-lesson/R11-S4 A delete that removes nothing sends nothing
- **GIVEN** an active session of teacher A with the student "Anna", an open teacher stream and items of the lesson that "Anna" has not answered
- **WHEN** "Anna" restarts an unanswered item and the lesson, and teacher A resets an unanswered item and the lesson
- **THEN** all four calls answer 204 and the teacher's stream receives no `answer-saved`, only keepalive comments

#### Scenario: live-lesson/R11-S5 Only a participant of an active session on that lesson is announced
- **GIVEN** teacher A with the students "Anna" (in the active session), "Вера" (not in the session) and "Boris" (in the session, a second lesson of the course is open for him), each with an answer, and an open teacher stream
- **WHEN** "Вера" restarts her item, "Boris" restarts the item of the second lesson, the session is ended and "Anna" restarts her item, and in a new session the clock then passes the maximum duration and teacher A resets the answer of "Anna"
- **THEN** all calls answer 204, the answers are gone, and the teacher's streams receive no `answer-saved` for them

#### Scenario: live-lesson/R11-S6 A refused or rolled-back delete sends nothing
- **GIVEN** an active session of teacher A with the student "Anna", an open teacher stream, a gap-fill item locked by homework that "Anna" has answered and a second answered item
- **WHEN** "Anna" restarts the locked item, restarts an unknown item, and the restart of the second item runs inside a transaction that is rolled back after it returned
- **THEN** the responses are 409 `HOMEWORK_LOCKED` and 404 `NOT_FOUND`, the rolled-back restart leaves the answer stored, and the teacher's stream receives no `answer-saved` for any of them, only keepalive comments
