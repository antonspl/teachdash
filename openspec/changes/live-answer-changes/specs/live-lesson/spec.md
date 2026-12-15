## ADDED Requirements

### Requirement: R11 A deleted answer is announced to the teacher's streams after commit
A student's restart (`answers` R15) and a teacher's reset (`answers` R16) of an item or a lesson SHALL, after commit, send `answer-saved` `{studentId, itemId}` to every open stream of the owning teacher, one event per deleted answer (locked ones too for a reset), in any order, only when the student takes part in an active session on that lesson (as R5). A delete that removes nothing, a locked item the student's lesson restart skips, a refused or rolled-back call sends nothing. Ids only.

#### Scenario: live-lesson/R11-S1 A student's restart of an item reaches the teacher
- **GIVEN** an active session of teacher A on the lesson "Past simple" with the students "Anna" and "Boris", open streams of teacher A, "Anna" and "Boris", and a gap-fill item "I ___ to school yesterday." that "Anna" has answered
- **WHEN** "Anna" restarts the item through `answers` R15
- **THEN** the teacher's stream receives one `answer-saved` whose data is exactly `studentId` of "Anna" and `itemId`; when it arrives the answer is already gone; the streams of "Anna" and "Boris" receive nothing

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

### Requirement: R12 A teacher's change to an answer is announced to the student and to the teacher's streams after commit
A teacher's verdict set or taken back (`answers` R10), comment set or removed (`answers` R12) or reset (`answers` R16) SHALL, after commit, send `answer-updated` `{itemId}` to every stream of the student, one per change or deleted answer, in any order, only when the student takes part in an active session on that lesson; a verdict or comment also sends `answer-saved` to the teacher's streams (a reset: R11). A clear with nothing set still announces. A refused or rolled-back change sends nothing.

#### Scenario: live-lesson/R12-S1 A verdict set reaches the student and the teacher's streams
- **GIVEN** an active session of teacher A on the lesson "Greetings" with the students "Anna" and "Boris", open streams of teacher A (two tabs), "Anna" (two tabs) and "Boris", and a voice-recording item answered by both
- **WHEN** teacher A sets the verdict `correct` on the answer of "Anna" through `answers` R10
- **THEN** both streams of "Anna" receive one `answer-updated` whose data is exactly `itemId`, both streams of teacher A receive one `answer-saved` with the ids of "Anna" and the item, the verdict is already readable by "Anna" through `answers` R8 (her own answers) when the event arrives, and the stream of "Boris" receives nothing

#### Scenario: live-lesson/R12-S2 A verdict taken back is announced, with Cyrillic data
- **GIVEN** an active session of teacher "Мария Петрова" on the lesson "Падежи и склонения" with the student "Анна Иванова", open streams of the teacher and the student, and a voice-recording item whose answer has the verdict `wrong`
- **WHEN** the teacher takes the verdict back through `answers` R10
- **THEN** the student's stream receives one `answer-updated` with exactly `itemId`, the teacher's stream receives one `answer-saved`, and the whole text of both events contains neither "Анна Иванова" nor "wrong"

#### Scenario: live-lesson/R12-S3 A comment set is announced
- **GIVEN** an active session of teacher A on the lesson "Greetings" with the student "Anna", open streams of teacher A and "Anna", and an answered item
- **WHEN** teacher A sets the comment "Хорошо, but check the verb" on the answer through `answers` R12
- **THEN** the student's stream receives one `answer-updated` with exactly `itemId`, the teacher's stream receives one `answer-saved`, and the whole text of both events does not contain the comment

#### Scenario: live-lesson/R12-S4 A comment removed is announced
- **GIVEN** the session and streams of R12-S3 and an answer that has the comment "Good"
- **WHEN** teacher A removes the comment through `answers` R12
- **THEN** the student's stream receives one `answer-updated` and the teacher's stream receives one `answer-saved`, with the ids of the item and of "Anna"

#### Scenario: live-lesson/R12-S5 A teacher's reset is announced to the student per deleted answer
- **GIVEN** an active session of teacher A on the lesson "Greetings" with the student "Anna" who answered two items, open streams of teacher A and "Anna"
- **WHEN** teacher A resets the answer of the first item and then resets the lesson through `answers` R16
- **THEN** the student's stream receives one `answer-updated` for each of the two items, in any order, the teacher's stream gets its `answer-saved` as R11-S3 says, and the student's stream never receives `answer-saved`

#### Scenario: live-lesson/R12-S6 A non-participant and a session that is ended or expired get nothing
- **GIVEN** teacher A with the students "Anna" (in the active session) and "Вера" (not in the session), each with an answered item, open streams of both students and an open teacher stream
- **WHEN** teacher A sets a verdict and a comment on the answer of "Вера", then the session is ended and teacher A sets a verdict on the answer of "Anna", and in a new session the clock passes the maximum duration and teacher A resets the answer of "Anna"
- **THEN** all calls answer 204 and neither the student streams nor the teacher's streams receive `answer-updated` or `answer-saved` for them

#### Scenario: live-lesson/R12-S7 Another teacher's student gets nothing
- **GIVEN** teacher A with an active session and the student "Anna", teacher B with the student "Boris" in an active session of teacher B, and open streams of both teachers and of both students
- **WHEN** teacher A sets a verdict on the answer of "Boris" through `answers` R10
- **THEN** the response is 404 `NOT_FOUND`, and no stream of "Boris", teacher B, teacher A or "Anna" receives an event

#### Scenario: live-lesson/R12-S8 A refused or rolled-back change sends nothing
- **GIVEN** an active session of teacher A with the student "Anna", open streams of teacher A and "Anna", an answered item and a gap-fill item whose answer is checked by the system
- **WHEN** teacher A sets a verdict on the auto-checked answer, sends a verdict with a `submittedAt` older than the answer's last change (409 `ANSWER_CHANGED`), and the comment of an answer runs inside a transaction that is rolled back after it returned
- **THEN** the responses are 409 `ANSWER_AUTO_CHECKED` and 409 `ANSWER_CHANGED`, the rolled-back comment is not stored, and neither stream receives `answer-updated` or `answer-saved` for any of them, only keepalive comments

#### Scenario: live-lesson/R12-S9 A verdict clear and a comment clear with nothing set are still announced
- **GIVEN** an active session of teacher A with the student "Anna", open streams of teacher A and "Anna" and an answer with no verdict and no comment
- **WHEN** teacher A takes the verdict back and removes the comment through `answers` R10 and R12
- **THEN** both calls answer 204 and the student's stream receives two `answer-updated` and the teacher's stream two `answer-saved`, one for each call
