## ADDED Requirements

### Requirement: R15 A student restarts one item or a lesson by deleting their own answers
`DELETE /api/student/courses/{courseId}/lessons/{lessonId}/items/{itemId}/answer` and `DELETE .../lessons/{lessonId}/answers` SHALL delete the caller's answer to one answerable item, or all the caller's answers of one lesson open for them, with 204, also when nothing is stored. The whole row goes, and the answer files go as in `item-voice-recording` R2. Every miss is the one 404 of R2, a teacher or admin gets 403, and a race never gives a 500.

#### Scenario: answers/R15-S1 Deleting one item removes its row with the result, verdict, comment and file links, and nothing else
- **GIVEN** a logged-in student "Anna Smith" and a student "Boris Black" assigned to the course "English B1" (instruction "en", target "en") of teacher A, the lesson "Greetings" open for both, holding the voice-recording item "Say hello" and the gap-fill item "Cats", Anna's answer to "Say hello" with a recorded file, the verdict `correct` and the comment "Good", Anna's answer to "Cats", and Boris's answer to "Say hello" with a file
- **WHEN** Anna sends `DELETE .../lessons/{lessonId}/items/{itemId}/answer` for "Say hello"
- **THEN** the response is 204 with no body, Anna's row for "Say hello" and its `answer_media` link are gone, Anna's answer to "Cats" and Boris's row and link are unchanged, and the lesson read of the teacher shows no entry for "Say hello" for Anna

#### Scenario: answers/R15-S2 Deleting a lesson removes all the student's answers of that lesson only
- **GIVEN** a logged-in student "Анна Иванова" and a student "Борис" assigned to the course "Литература 9 класс" (instruction "ru", no target) of teacher A, the lessons "Сказки" and "Басни" open for both, each with a gap-fill item and a voice-recording item, Анна's answers to all four items (the voice answers with files, one with a verdict and a comment), Борис's answers to the same items, and Анна's answer in a second course of teacher A
- **WHEN** Анна sends `DELETE .../lessons/{lessonId}/answers` for "Сказки"
- **THEN** the response is 204, Анна has no row, no `answer_media` link and no file row for the two items of "Сказки", her two answers of "Басни" and her answer in the second course are unchanged, and Борис's four rows are unchanged

#### Scenario: answers/R15-S3 204 when nothing is stored, and on a repeat, on both endpoints
- **GIVEN** a logged-in student "Anna Smith" assigned to a course of teacher A with a lesson open for her holding a gap-fill item and a theory item, no answer of Anna, and another student's answer to the gap-fill item
- **WHEN** Anna sends the item `DELETE` for the gap-fill item twice and the lesson `DELETE` twice
- **THEN** all four responses are 204 with no body, no row has changed, and the other student's answer is unchanged

#### Scenario: answers/R15-S4 The student answers again at once with a fresh row, and the old verdict and comment are refused
- **GIVEN** a logged-in student "Anna Smith" assigned to a course of teacher A with a lesson open for her holding a voice-recording item answered with a file F1, a verdict `correct` and a comment "Good" set by teacher A on that answer, Anna's `submittedAt` read by the teacher, and a second file F2 of Anna
- **WHEN** Anna deletes the answer to the item, teacher A sends `PUT .../answer/verdict` and `PUT .../answer/comment` (valid bodies, the old `submittedAt`) and `DELETE` on both, the clock is advanced by a minute, Anna submits F2 to the item, and teacher A sends the two `PUT` again with the old `submittedAt`
- **THEN** the delete is 204; the four writes before the submit are 404 `NOT_FOUND` with no `errors` property (as R10-S8 and R12-S6); the submit is 200 `unchecked` and the new row has the result `unchecked`, `checked_at` null, no comment and F2 only; the last two writes are 409 `ANSWER_CHANGED` and the row is unchanged

#### Scenario: answers/R15-S5 Voice and photo files go by the replace rule
- **GIVEN** the test limits of media-files R4-S5 (student quota 3000), a logged-in student "Anna Smith" with a voice-recording item answered with F1 (1000 bytes) and a photo-answer item answered with P1 and P2 (600 bytes each) in an open lesson, a never-submitted file F3 of 500 bytes, and Boris's answered voice file F4 of the same item, with the injected clock fixed
- **WHEN** Anna deletes the voice answer, and then deletes the lesson's answers
- **THEN** after the first delete the `media_files` row of F1 is gone in the same transaction and its bytes after the commit (a failed byte delete is left to media-cleanup R2), reading F1 gives 404 and Anna's answer files hold 1700 bytes (P1, P2 and F3); after the second delete P1 and P2 are gone the same way, her answer files hold 500 bytes (F3, which counts until media-cleanup deletes it), and F4 of Boris keeps its row, link and bytes

#### Scenario: answers/R15-S6 A closed, unassigned, unknown or foreign lesson or item, an item of another lesson and an item that cannot be answered are one 404
- **GIVEN** teacher A with a student "Anna" assigned to the course "English B1" (the lesson "Greetings" open for her with a gap-fill item answered, a theory item, an embed item and a link item, and the lesson "Food" closed for her with an answered gap-fill item), a student "Вера" assigned to no course, an item in a course Anna is not assigned to, and teacher B with the course "Грамматика", the lesson "Глагол" and the student "Борис" with an answered item
- **WHEN** Anna sends the item `DELETE` for the item of "Food", the item of "Food" through "Greetings", the theory, embed and link items, an unknown item id, the item of the unassigned course, B's item through B's and through A's ids; sends the lesson `DELETE` for "Food", an unknown lesson id, an unknown course id and B's lesson; and sends both with the malformed ids "abc" and "123" in each place; "Вера" sends both for "Greetings"; and "Борис" sends both with A's ids
- **THEN** every response is 404 `NOT_FOUND` with no `errors` property and equal bodies, none contains a title, and no row of any student has changed

#### Scenario: answers/R15-S7 A removed student and the student of a deactivated teacher are not found
- **GIVEN** the students "Anna" of teacher A and "Вера" of teacher B, each assigned to a course with a lesson open for them and an answered item, and each with a valid session
- **WHEN** teacher A removes Anna from their students and the admin deactivates teacher B, and then each student sends the item `DELETE` and the lesson `DELETE`
- **THEN** all four responses are 404 `NOT_FOUND` with no `errors` property and equal bodies (as in R2-S6), and `answers` has no row of either student

#### Scenario: answers/R15-S8 A teacher, an admin and a visitor are refused before the lookup
- **GIVEN** teacher A with a student assigned to a course with a lesson open for them holding an answered item, an admin, and a client with no session
- **WHEN** teacher A, the admin and the client send the item `DELETE` and the lesson `DELETE` as for a student, and teacher A and the admin send them for an unknown item id and an unknown lesson id
- **THEN** the responses of teacher A and the admin are 403 `FORBIDDEN`, those of the client are 401 `UNAUTHENTICATED`, and the student's answer is unchanged

#### Scenario: answers/R15-S9 A close, an unassign, a student removal or a teacher deactivation racing a delete never gives a 500
- **GIVEN** the students "Anna", "Борис" and "Вера", Anna and Борис assigned to a course of teacher A and Вера to a course of teacher B, each with a lesson open for them and a voice-recording item answered with a file, and for each case the test holding the item row `FOR UPDATE` in its own transaction (no production hook), or for the lesson endpoint the lesson's `lesson_access` row of the student `FOR UPDATE`
- **WHEN** in five separate runs the student sends the item `DELETE`, the test waits until it waits on that lock (`pg_blocking_pids`, no sleep), and then teacher A closes Anna's lesson; the same with teacher A unassigning Anna; the same with teacher A removing Борис from their students; and the same with the admin deactivating teacher B for Вера; in the fifth run Anna sends the lesson `DELETE` against the held access row and then teacher A closes her lesson; each time the test waits until the second request waits too (the close and the other endings wait at the teacher row, which the delete holds `FOR SHARE`) and then releases the lock
- **THEN** in each run the delete is 204 and the ending is its normal 204, never a 500; afterwards the ended student has no answer, and no file row or link of the answer that was deleted; for the close, the lesson holds no answer of Anna and her other lessons are unchanged; the answers of other students are unchanged

#### Scenario: answers/R15-S10 A delete arriving while the ending is already in progress ends 204 or the uniform 404
- **GIVEN** a logged-in student "Борис" assigned to a course of teacher A with a lesson open for him holding a voice-recording item answered with a file, and the test holding a `FOR SHARE` lock on his `lesson_access` row in its own transaction, which stops the delete cascade after the assignment row is deleted
- **WHEN** teacher A removes Борис's assignment, the test waits until that request waits on the lock, Борис sends the item `DELETE`, the test waits until that request waits too, and the test releases the lock
- **THEN** the unassign is 204, the delete is 204 or the uniform 404 `NOT_FOUND` with no `errors` property and never a 500, and no answer, `lesson_access` row or assignment of Борис exists; when the delete is 404 his answer file row stays for media-cleanup, as answers R6-S5, and when it is 204 the delete has removed it

#### Scenario: answers/R15-S11 No answer, comment or file content reaches the log
- **GIVEN** a logged-in student with a lesson open for them holding a gap-fill item with the title "секретныйключ" answered with ["секретныйответ"] and a voice-recording item answered with a file, a comment "секретныйкомментарий" set by the teacher, and the log output being captured
- **WHEN** the student deletes the voice answer, deletes the lesson's answers, and sends the item `DELETE` for an unknown item id
- **THEN** the responses are 204, 204 and 404, and the captured log output contains none of "секретныйключ", "секретныйответ" and "секретныйкомментарий", and no file content, and may contain the ids

### Requirement: R16 A teacher resets one own student's answers of an item or a lesson
`DELETE /api/teacher/courses/{courseId}/students/{studentId}/lessons/{lessonId}/items/{itemId}/answer` and `DELETE .../lessons/{lessonId}/answers` SHALL delete one answer or all answers of one lesson of an assigned student of the caller's course, in an open, a closed or a never opened lesson, with 204, also when nothing is stored, as R15. Every miss is the 404 of R9-S6, a student or admin gets 403, a visitor or deactivated teacher 401.

#### Scenario: answers/R16-S1 The teacher resets one item in an open and in a closed lesson
- **GIVEN** a logged-in teacher A with the course "English B1" (instruction "en", target "en"), the student "Anna Smith" assigned to it, the lesson "Greetings" open for her and the lesson "Food" closed for her, each holding a voice-recording item answered with a file, a verdict `correct` and a comment on it
- **WHEN** teacher A sends `DELETE .../students/{studentId}/lessons/{lessonId}/items/{itemId}/answer` for the item of "Greetings" and for the item of "Food"
- **THEN** both responses are 204 with no body and Anna has no row, no `answer_media` link and no file row for either item

#### Scenario: answers/R16-S2 The teacher resets a lesson that is open, closed or never opened
- **GIVEN** a logged-in teacher A with the course "Литература 9 класс" (instruction "ru", no target), the student "Анна Иванова" assigned to it, the lesson "Сказки" open for her, "Басни" closed for her and "Поэмы" never opened for her, the first two each holding a gap-fill item and a voice-recording item answered (with a file and a verdict), and "Поэмы" holding a gap-fill item with no answer
- **WHEN** teacher A sends `DELETE .../lessons/{lessonId}/answers` for "Сказки", for "Басни" and for "Поэмы"
- **THEN** the three responses are 204 and Анна has no answer, no link and no file row in any of the three lessons

#### Scenario: answers/R16-S3 204 when nothing is stored, on a repeat, and for an answerable item with no answer
- **GIVEN** a logged-in teacher A with a student assigned to a course with a lesson open for them holding a gap-fill item with no answer and a voice-recording item answered with a file
- **WHEN** teacher A resets the gap-fill item, resets the voice item twice, and resets the lesson twice
- **THEN** all five responses are 204 with no body, and after the second the voice answer, its link and its file row are gone and nothing else has changed

#### Scenario: answers/R16-S4 Other students, lessons and courses stay, and the files go by the replace rule
- **GIVEN** the test limits of media-files R4-S5 (student quota 3000), a logged-in teacher A with the students "Anna Smith" and "Boris Black" assigned to the course "English B1" and Anna also to "English B2", the lessons "Greetings" and "Food" of B1 open for both, each with a voice-recording item answered by both with a file (Anna 1000 bytes each, Boris 800), and Anna's answered voice item in "B2" with a file of 1000 bytes (3000 bytes of answer files in all), the injected clock fixed
- **WHEN** teacher A resets Anna's voice item of "Greetings", and then resets Anna's "Food" lesson
- **THEN** Anna's rows, links and file rows of "Greetings" and "Food" are gone in the same transaction as the request and their bytes after the commit (a failed byte delete is left to media-cleanup R2), reading the files gives 404 and her quota is freed at once (her answer files hold 2000 bytes after the item reset and 1000 after the lesson reset, the file of "B2"); her answer in "B2" and all of Boris's rows, links and files are unchanged

#### Scenario: answers/R16-S5 After the reset both reads show no answer and the student can answer again
- **GIVEN** a logged-in student "Anna Smith" assigned to a course of teacher A with a lesson open for her holding a voice-recording item answered with a file, a verdict and a comment, and a second file of hers
- **WHEN** teacher A resets the item, Anna reads her results of the lesson, teacher A reads Anna's answers of the lesson and her unchecked list, and Anna submits the second file to the item
- **THEN** the reset is 204, both lesson reads are 200 with no entry for the item, the unchecked list is `[]`, and the submit is 200 `unchecked` with a new row with no verdict and no comment

#### Scenario: answers/R16-S6 Another teacher's course, student, lesson or item, an unassigned or removed student, a wrong course or lesson, a non-answerable item and malformed ids are one identical 404
- **GIVEN** teacher A with the students "Anna" and "Вера" ("Вера" assigned to the course "English B2" only), the courses "English B1" (Anna assigned, the lessons "Greetings" and "Articles" open for her, each with an answered voice-recording item, and "Greetings" also holding a theory item) and "English B2" (Anna and "Вера" assigned, the lesson "Travel" with an answered item), and teacher B with the course "Грамматика", the lesson "Глагол" with an answered item, the student "Борис" assigned to it, and a removed student "Глеб" of teacher B, and a student "Гриша" of teacher A assigned to no course
- **WHEN** teacher A sends the item `DELETE` and the lesson `DELETE` through B's course, B's lesson, B's item, B's student, for "Вера" and "Greetings", for the item of "Travel" through "Greetings", the item of "Articles" through "Greetings" and the item of "Greetings" through "Articles", for the theory item, for an unknown course, student, lesson and item id, and for the malformed ids "abc" and "123" in each place; teacher B sends both for "Борис" with A's lesson id; and teacher A sends both for the removed "Глеб" and for "Гриша"
- **THEN** every response is 404 `NOT_FOUND` with no `errors` property and a `Cache-Control` containing `no-store`, the bodies are equal to each other and to the 404 of R9-S6, none contains a title or an answer, and no row of any student has changed

#### Scenario: answers/R16-S7 A student and an admin get 403, a deactivated teacher and a visitor get 401, and the check order holds
- **GIVEN** teacher A and a student assigned to a course with a lesson open for them holding an answered item, another student of teacher A, an admin, a client with no session, and teacher B deactivated after login with a valid session
- **WHEN** the student, the other student and the admin send the item `DELETE` and the lesson `DELETE` for the answered item and lesson and for an unknown item id and lesson id; the client and deactivated teacher B send the same; and teacher A sends both for an unknown item id and an unknown lesson id
- **THEN** the responses of the students and the admin are 403 `FORBIDDEN`, those of the client and teacher B are 401 `UNAUTHENTICATED`, none containing a stored answer; teacher A's are 404 `NOT_FOUND`; no row has changed

#### Scenario: answers/R16-S8 A submit, an unassign, a student removal, a deactivation or a close racing a reset never gives a 500
- **GIVEN** the students "Anna", "Борис" and "Вера", Anna and Борис assigned to a course of teacher A and Вера to a course of teacher B, each with a lesson open for them and a voice-recording item answered with a file, and for each case the test holding the answer row `FOR UPDATE` in its own transaction
- **WHEN** in five separate runs teacher A sends the item reset for Anna, the test waits until it waits on that lock (`pg_blocking_pids`, no sleep), and then Anna submits the item again; the same with teacher A unassigning Anna; the same with teacher A removing Борис; the same with the admin deactivating teacher B for Вера; and the same with teacher A closing Anna's lesson; each time the test waits until the second request waits too and then releases the lock
- **THEN** in each run the reset is 204 and the other request is its normal outcome (200 for the submit, which writes a fresh row after the reset, and 204 for the endings), never a 500; afterwards the ended student has no answer, link or file row, and other students' answers are unchanged

#### Scenario: answers/R16-S9 A reset arriving while the ending is already in progress ends 204 or the uniform 404
- **GIVEN** a student "Борис" assigned to a course of teacher A with a lesson open for him holding a voice-recording item answered with a file, and the test holding a `FOR SHARE` lock on his `lesson_access` row in its own transaction, which stops the delete cascade after the assignment row is deleted
- **WHEN** teacher A removes Борис's assignment, the test waits until that request waits on the lock, teacher A sends the item reset for Борис, the test waits until that request waits too, and the test releases the lock
- **THEN** the unassign is 204, the reset is 204 or the uniform 404 `NOT_FOUND` with no `errors` property and never a 500, and no answer or assignment of Борис exists; when the reset is 404 his answer file row stays for media-cleanup, as answers R6-S5, and when it is 204 the reset has removed it

#### Scenario: answers/R16-S10 No answer, comment or file content reaches the log
- **GIVEN** a logged-in teacher A with a student assigned to a course, a lesson open for them holding a gap-fill item with the title "секретныйключ" answered with ["секретныйответ"] and a voice-recording item answered with a file, a comment "секретныйкомментарий" on it, and the log output being captured
- **WHEN** teacher A resets the voice item, resets the lesson, and resets an unknown item id
- **THEN** the responses are 204, 204 and 404, and the captured log output contains none of "секретныйключ", "секретныйответ" and "секретныйкомментарий", and no file content, and may contain the ids
