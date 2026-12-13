## ADDED Requirements

### Requirement: R4 The student lists and reads their own homework
`GET /api/student/homework` SHALL list the student's homework of every course and status, newest first, each `{id, courseId, courseTitle, title, dueDate, status, itemCount, answeredCount}`; `GET /api/student/homework/{homeworkId}` SHALL read one with `teacherName`, `instruction`, `sentAt`, `completedAt`, `reviewComment`, `reviewCommentAt` and `items`. Any other homework is one 404; a teacher or admin gets 403, a visitor 401; `no-store`.

#### Scenario: homework/R4-S1 The list holds all courses and statuses newest first, with the item and answered counts
- **GIVEN** a logged-in student "Anna Smith" assigned to the course "English B1" (instruction "en", target "en") and to the course "Литература 9 класс" (instruction "ru") of teacher A, a student "Boris" assigned to "English B1" with a homework, a student "Вера" with no homework, and homework of Anna created directly: in "English B1" at 10:00 titled "Неделя 1" with the due date "2026-03-20", status `completed` and three items of which two are answered (one answer row `wrong`, one `unchecked`); in "English B1" at 12:00 untitled, status `new`, one item, unanswered; in "Литература 9 класс" at 12:00 titled "Сочинение", status `on review`, two items, both answered
- **WHEN** "Anna Smith" sends `GET /api/student/homework` and "Вера" sends it
- **THEN** the first response is 200 with a `Cache-Control` containing `no-store` and a plain array of three entries, each exactly `{id, courseId, courseTitle, title, dueDate, status, itemCount, answeredCount}`, in the order 12:00 (smaller id first), 12:00, 10:00; the last has `courseTitle` "English B1", `title` "Неделя 1", `dueDate` "2026-03-20", `status` "completed", `itemCount` 3 and `answeredCount` 2; the entry of "Сочинение" has `courseTitle` "Литература 9 класс", `status` "on review" and `answeredCount` 2; the untitled one has `title` and `dueDate` null and `answeredCount` 0; Boris's homework is absent; "Вера" gets 200 `[]`

#### Scenario: homework/R4-S2 One homework is read with the teacher, the review comment and items that carry the student projection and the answer entry of R8, in ru
- **GIVEN** a logged-in student "Анна Иванова" assigned to the course "Литература 9 класс" (instruction "ru", no target) of the teacher "Мария Петрова", the lessons "Сказки" and "Басни" open for her, and a homework of hers created directly with the status `returned`, the title "Неделя 1", the instruction "Сделай оба, ёлка", the due date "2026-03-20", `sent_at` and `review_comment` "Перепиши ещё раз" with `review_comment_at` set, holding in this order the gap-fill item "Лес" (in "Басни", gaps ("кот") and ("сидит", "лежит"), state `redo`), the untitled voice-recording item (in "Сказки", state `todo`, unanswered) and the gap-fill item "Дом" (in "Сказки", state `done`); Анна's answers created directly: "Лес" with `previous_*` set (the earlier teacher's comment "Проверь окончания") and "Дом"
- **WHEN** "Анна Иванова" sends `GET /api/student/homework/{homeworkId}`, and then reads the answers of "Басни" and of "Сказки" with `GET .../lessons/{lessonId}/answers`
- **THEN** the first response is 200 with `no-store` and exactly `{id, courseId, courseTitle, teacherName, title, instruction, dueDate, status, sentAt, completedAt, reviewComment, reviewCommentAt, items}` with `teacherName` "Мария Петрова", `courseTitle` "Литература 9 класс", `status` "returned", `completedAt` null, and `title`, `instruction`, `dueDate`, `sentAt`, `reviewComment` and `reviewCommentAt` as stored; `items` has three entries in position order, each exactly `{id, type, title, content, lessonId, lessonTitle, available, state, locked, answer}`, with `available` true, `state` "redo", "todo" and "done", `locked` false, false and true, `lessonTitle` "Басни", "Сказки" and "Сказки", and `title` null for the voice item; `id`, `type`, `title` and `content` equal the student's lesson read for the same item and the `content` of "Лес" holds no accepted answers; `answer` of "Лес" and of "Дом" equals, property for property, the entry of the lesson answers read, including `previous` and `locked`, and is null for the voice item

#### Scenario: homework/R4-S3 An item of a closed lesson is listed without content and without answer, and counts as answered in the list
- **GIVEN** a logged-in student "Anna Smith" assigned to the course "English B1" (instruction "en", target "en") of teacher A, the lessons "Greetings" and "Articles" with a gap-fill item each, both answered by Anna, and a homework of hers created directly with the status `returned` holding both items, the item of "Greetings" with the state `done` and that of "Articles" with the state `redo`, and then "Articles" closed for her
- **WHEN** Anna reads the homework and lists her homework, and then teacher A opens "Articles" again and Anna reads the homework
- **THEN** the first read is 200 with two items, the first with `available` true, `content` as in the lesson read and `answer` the entry; the second with `id`, `type`, `title`, `lessonId` and `lessonTitle` "Articles", `available` false, `content` null, `answer` null, `state` "redo" and `locked` false; the list entry has `itemCount` 2 and `answeredCount` 2; after the lesson is opened again the second item has `available` true, its `content` and its `answer`

#### Scenario: homework/R4-S4 Another student's, an unknown and a malformed homework are one 404, and a teacher, an admin and a visitor are refused
- **GIVEN** teacher A with the students "Anna" and "Boris" assigned to a course with a homework each (titled "Неделя Анны" and "Неделя Бориса", with instructions), teacher B with a student "Глеб" with a homework, a client with no session and an admin
- **WHEN** "Anna" sends `GET /api/student/homework/{id}` for Boris's homework, for Глеб's homework, for an unknown id and for the ids "abc" and "123"; teacher A, teacher B and the admin send the list and the read of Anna's homework; and the client sends both
- **THEN** Anna's five responses are 404 `NOT_FOUND` with no `errors` property, with bodies equal to each other, and none contains "Неделя Бориса", "Неделя Анны" or an instruction; the teachers' and the admin's are 403 `FORBIDDEN`; the client's are 401 `UNAUTHENTICATED`; Anna's list holds only her homework

#### Scenario: homework/R4-S5 No homework text, answer or comment reaches the log
- **GIVEN** a logged-in student "Анна Иванова" with a homework titled "секретныйзаголовок" with the instruction "секретнаяинструкция" and the review comment "секретныйотзыв", holding a gap-fill item answered with ["секретныйответ"] and commented "секретныйкомментарий" by the teacher, a second homework of hers with the status `on review`, and the log output being captured
- **WHEN** she lists her homework, reads the first one, sends it and sends the second one
- **THEN** the responses are 200, 200, 204 and 409, and the captured log output contains none of the five secret strings, and may contain the ids

### Requirement: R5 The student sends a homework to review
`POST /api/student/homework/{homeworkId}/send` SHALL move the student's homework of status `new` or `returned` to `on review`, set `sentAt` to the current time and return 204; any other status is 409 `HOMEWORK_NOT_SENDABLE` and changes nothing. Unanswered items do not block it. Another student's or an unknown homework is the one 404 of R4, a teacher or admin 403, a visitor 401, and a send racing a submit or a restart never gives a 500.

#### Scenario: homework/R5-S1 A new homework is sent with unanswered items, and nothing else changes
- **GIVEN** a logged-in student "Anna Smith" assigned to a course of teacher A, a homework of hers with the status `new`, the title "Неделя 1" and three gap-fill items of which one is answered, `sent_at` null, and the injected clock fixed
- **WHEN** Anna sends `POST /api/student/homework/{homeworkId}/send`, and then reads the homework and lists her homework
- **THEN** the send is 204 with no body, the row has the status `on review`, `sent_at` equal to the clock at millisecond precision, and `completed_at`, `review_comment` and `review_comment_at` null; the three item states stay `todo`, the answered item's row is unchanged, the read shows `status` "on review" and `sentAt`, and the list shows `status` "on review"

#### Scenario: homework/R5-S2 A returned homework is sent again, the send time is renewed and the review comment stays
- **GIVEN** a logged-in student "Анна Иванова" with a homework with the status `returned`, `sent_at` at T1, `review_comment` "Перепиши ещё раз, ёлка" with `review_comment_at` set, `completed_at` null, and two items with the states `done` and `redo`, and the clock at T2 later than T1
- **WHEN** Анна sends the homework, and then sends it again
- **THEN** the first send is 204 and the row has the status `on review`, `sent_at` equal to T2, `review_comment` and `review_comment_at` as before, `completed_at` null, and the item states `done` and `redo` unchanged; the second send is 409 `HOMEWORK_NOT_SENDABLE` with no `errors` property and `sent_at` still T2

#### Scenario: homework/R5-S3 A homework that is on review or completed is not sendable
- **GIVEN** a logged-in student "Anna Smith" with a homework `on review` with `sent_at` T1 and one `completed` with `sent_at` T1 and `completed_at` set, and the clock at T2 later than T1
- **WHEN** Anna sends each of them
- **THEN** both responses are 409 `HOMEWORK_NOT_SENDABLE` with no `errors` property, and the rows are unchanged with `sent_at` T1

#### Scenario: homework/R5-S4 Another student's, an unknown and a malformed homework are one 404 before the status check, and a teacher, an admin and a visitor are refused
- **GIVEN** teacher A with the students "Anna" and "Boris" assigned to a course, Boris's homework with the status `on review` and Anna's with the status `new`, an admin and a client with no session
- **WHEN** "Anna" sends `POST .../send` for Boris's homework, for an unknown id and for "abc" and "123"; teacher A and the admin send it for Anna's homework; and the client sends it
- **THEN** Anna's four responses are 404 `NOT_FOUND` with no `errors` property and equal bodies (Boris's is not 409), the teacher's and the admin's are 403 `FORBIDDEN`, the client's is 401 `UNAUTHENTICATED`, and no row has changed

#### Scenario: homework/R5-S5 A send racing a submit or a restart ends in one order and never gives a 500
- **GIVEN** a logged-in student "Anna Smith" assigned to a course of teacher A, a lesson open for her, and two homework of hers with the status `new`, the first holding the answered gap-fill item "One" and the second the answered gap-fill item "Two"
- **WHEN** a submit to "One" and the send of the first homework are issued together, held behind a lock of the test so that both queue, once with the submit released first and once with the send first, and the same for the item restart of "Two" and the send of the second homework
- **THEN** with the submit or the restart first, it is applied (200 with the new answer stored, 204 with the row gone) and the send is 204; with the send first, the send is 204 and the submit or the restart is 409 `HOMEWORK_LOCKED` with the answer row unchanged; no response is a 500

### Requirement: R6 A homework locks its items against the student's own changes
The system SHALL lock an item against the student's own changes when its current homework, the newest by `createdAt` of the student's homework that holds it (ties: smaller id first, as R1), is `on review` or `completed`, or is `returned` and the item state is `done`. Items of a `new` homework, `redo` and `todo` items of a `returned` homework and items in no homework are open. `answers` R2 and R15 refuse a locked item, R8 and R4 give `locked`; the teacher's endpoints are not locked.

#### Scenario: homework/R6-S1 The lock follows the status of the homework and the state of the item
- **GIVEN** a logged-in student "Анна Иванова" assigned to the course "Литература 9 класс" (instruction "ru", no target) of teacher A, a lesson open for her holding gap-fill items answered by her, and homework of hers created directly: `on review` holding "А", `completed` holding "Б", `returned` holding "В" with the state `done`, "Г" with the state `redo` and "Д" with the state `todo`, `new` holding "Е", and "Ж" in no homework
- **WHEN** Анна reads each of the four homework and the answers of the lesson
- **THEN** in the homework reads `locked` is true for "А", "Б" and "В" and false for "Г", "Д" and "Е", and the answers read gives `locked` true for "А", "Б" and "В" and false for the others including "Ж"

#### Scenario: homework/R6-S2 The newest homework that holds the item decides, and on a tie the smaller id
- **GIVEN** a logged-in student "Anna Smith" assigned to a course of teacher A, a lesson open for her holding the answered gap-fill items "X", "Y" and "W", and homework of hers created directly: "X" in a `completed` homework created at 10:00 and in a `new` one created at 11:00; "Y" in a `completed` homework created at 10:00 and in an `on review` one created at 11:00; "W" in two homework created at 12:00, the one with the smaller id `on review` and the other `new`
- **WHEN** Anna submits a new answer to "X", "Y" and "W" and reads the answers of the lesson
- **THEN** the submit to "X" is 200 and those to "Y" and "W" are 409 `HOMEWORK_LOCKED`, and the answers read gives `locked` false for "X" (now holding the new answer) and true for "Y" and "W"

#### Scenario: homework/R6-S3 The teacher's verdict, comment and reset are not locked
- **GIVEN** teacher A with a student "Анна Иванова" assigned to a course, a lesson open for her holding two voice-recording items "Скажи привет" and "Say bye" answered with files, both in a homework with the status `on review` (created directly), and a third answered voice item in a `completed` homework
- **WHEN** teacher A sends the verdict `PUT` (`correct`) and the comment `PUT` ("Хорошо, ёлка") for "Скажи привет", the student reads the answers of the lesson, and teacher A sends the item reset for "Say bye" and the lesson reset
- **THEN** every teacher response is 204 as for an item in no homework, the verdict and comment are stored and the student's read gives `locked` true for "Скажи привет", and after the lesson reset the student has no answer row for the lesson's items and the files go as in `item-voice-recording` R2
