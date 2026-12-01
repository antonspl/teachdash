# Proposal

## Clarifications

Issue #125. This change is stacked on `lesson-access` (#123, PR #268, not merged yet) and needs its `lesson_access` table. The engineer's decisions, as given:

| # | Question | Engineer's answer |
|---|---|---|
| 1 | Endpoint? | `GET /api/student/courses/{courseId}/lessons/{lessonId}` returns 200. It uses the existing `/api/student/**` STUDENT guard (`SecurityConfig`); no security change. The student id comes only from the session principal. |
| 2 | Response shape? | Exactly `{id, title, parts}`; each part exactly `{id, title, items}`; each item exactly `{id, type, title, content}`. Arrays are in position order. There is no `position`, `createdAt`, `updatedAt`, `version`, `teacherId`, `courseId` or `payload`. Item `title` is always present, null when the item has none. `content` is the item type's `studentView` of the stored payload (`ItemTypeRegistry`). A lesson with no parts gives `parts: []`; a part with no items gives `items: []`. Course languages are not included (#124 may carry them). |
| 3 | R3 scope? | R3 is a student reads an open lesson: shape, order, `en` and `ru` content, empty lesson and part, answers never sent. For answers: one scenario with a lesson holding one item of every type that has answers (gap-fill, gap-fill-word-box, dropdown, test, numeric, true-false, matching, sort, reorder), asserting each `content` equals that type's student view and no answer key appears (for example no `correct`, no gap answers). Shuffle stability is owned by the item specs, not here. A corrupt stored item (a payload its type cannot project) makes the whole request a 500 whose body holds no stored value; nothing is skipped. |
| 4 | R4 scope? | R4 is access: 404 `NOT_FOUND` with no `errors` property for a closed lesson, a lesson of a course the student is not assigned to, another teacher's course or lesson, a lesson of another course, unknown and malformed ids, a student removed by the teacher and a student of a deactivated teacher (their access rows are gone through lesson-access R3). The body never contains names or titles of the hidden content. Teacher and admin get 403 `FORBIDDEN`; no session gets 401. Only the observable check order is claimed: role 403, session 401, then 404. Closing the lesson makes the next read 404. Teacher scoping is tested at each level the change touches (course, lesson, part, item) with teacher B's data. |
| 5 | Access check and consistency? | The access check is one query over `lesson_access` (course_id, student_id, lesson_id) joined to `lessons`; the foreign keys already guarantee the assignment and that the lesson is in the course. Content comes from the same statement (see 21). No locks (see 14). |
| 6 | Caching? | The response carries `Cache-Control` with `no-store`, so a closed lesson is never served from a cache. (Superseded in part by 11.) |
| 7 | Media? | Files are not readable by students in this change. The student media read rule comes with #229 item-image. Out of scope. |
| 8 | Limits? | No new limits. Size is bounded by the existing limits: 20 parts per lesson, 50 items per part and the per-type payload limits. |
| 9 | Languages (constitution section 9)? | An English lesson scenario and a Russian (Cyrillic) lesson scenario; no hard-coded languages. |
| 10 | Size? | About 20 scenarios as the target; the issue's size line allows at most 3 requirements and this change has 2 (R3 and R4, as reserved). |
| 11 | (spec critique) Cache header? | Spring Security's default headers already add `Cache-Control: no-cache, no-store, max-age=0, must-revalidate` to every response without its own `Cache-Control` (`SecurityConfig` has no `.headers` customisation). No header machinery is added; the endpoint must not set its own `Cache-Control` (`MediaController`'s `private, no-cache` is the counterexample). Scenarios assert that the value contains `no-store` on 200, 404 and 500. |
| 12 | (spec critique) Logs (constitution section 5)? | The service catches `RuntimeException` (see 20) around payload deserialisation and `studentView` and rethrows `IllegalStateException("Corrupt item <id> of type <code>")` with no cause. R3-S5 also asserts, by capturing the log output, that it contains none of the stored payload text. |
| 13 | (spec critique) Isolation? | The access check, the parts and the items come from one snapshot (superseded in mechanism by 21). This replaces the accepted-risk note in the design. R4-S8 claims only: the whole lesson or 404, never a 500 or a partial lesson. |
| 14 | (spec critique) Section 8 exception? | Design D3 states the deliberate student-side exception to section 8: the content is read by the same statement as the access check (see 21), never by a bare lesson id from request input; no repository method takes a lesson id straight from the request. |
| 15 | (spec critique) Inactive student? | R4-S7 also covers a second logged-in student whose account is set inactive directly in the database (no endpoint deactivates a student) and who then reads with the old session: 401. |
| 16 | (spec critique) Item types? | R3-S4 covers all 14 item types: content shape per type; for the types with answers the stored answer values are planted as distinctive strings and the test asserts that none of them appears anywhere in the body, not only that no answer key appears. |
| 17 | (spec critique) Path ids? | The controller's path parameters are typed `UUID`, so malformed ids reach the existing 404 handler. |
| 18 | (re-critique) Inactive student step? | No endpoint deactivates a student, so R4-S7 sets the second student's account inactive directly in the database, then reads with the old session: 401. Same wording in Clarification 15 and task 1.6. |
| 19 | (re-critique) Section 8 wording? | In D3, only the access query takes ids from the request, and it is always tied to the session's student; the parts and items queries take only the lesson id returned by the access query. |
| 20 | (re-critique) Catch type? | D5 catches `RuntimeException` around deserialisation and `studentView` (broader and simpler for section 5) and rethrows `IllegalStateException("Corrupt item <id> of type <code>")` with no cause. |
| 21 | (code review) Single statement? | The read is ONE SQL statement with LEFT JOINs (`lesson_access` join `lessons` left join `parts` left join `items`, ordered by `p.position, i.position`) instead of three queries in a REPEATABLE_READ transaction. No rows: 404; null part_id: no parts; null item_id: a part with no items; Java groups the flat rows. A single statement sees one snapshot even under READ COMMITTED, so the isolation setting and the transaction are removed (no `@Transactional` on the read). D3: the access check and the content come from the same statement, so only the access check takes request ids by construction. D7: lesson columns repeat on every row, at most 1000 rows (20 parts x 50 items), accepted. The repository reads the payload as text and the service deserialises the string once, straight to the item type's `payloadClass()`. |

## Research angles

One researcher run on the codebase, agreed with the engineer. Conclusions: `ItemType.studentView` exists for all 14 item types and is not called anywhere yet (`items/domain/ItemType.java`, `ItemTypeRegistry`); each implementation throws `IllegalStateException` on corrupt data with no stored value in the message. The teacher read DTOs are `LessonResponse`, `PartResponse` and `ItemResponse`; they carry `payload`, positions, versions and timestamps, so the student side needs its own records. `ItemRepository.findByPart` orders by position; parts and items have unique positions per parent. `SessionRevocationFilter` gives 401 for inactive accounts. Student removal and teacher deactivation keep the student account but delete the assignments, which cascade to `lesson_access`.

## Why

A student can have lessons opened by the teacher (#123) but cannot read them. This change lets a student read an open lesson through the item projections, so answers are never sent, and keeps everything else, closed, unassigned or foreign, hidden as 404.

## What Changes

- `GET /api/student/courses/{courseId}/lessons/{lessonId}` returns the lesson with its parts and items in position order, each item as `{id, type, title, content}` where `content` is the item type's student view.
- The response has `no-store` in `Cache-Control`, from Spring Security's default headers; the endpoint sets none of its own.
- A new feature package `com.teachdash.studentcontent` holds the endpoint, the access check and the student-side response records.
- No database migration and no new dependency.

## Capabilities

### New Capabilities
- `student-content`: R3 (a student reads an open lesson) and R4 (a student reads only what is open for them). R1 and R2 are reserved by the issue for #124 and stay unused here.

### Modified Capabilities
None.

## Impact

- Backend: new package `com.teachdash.studentcontent` (`api`, `api/dto`, `domain`, `persistence`); reads from `lessons`, `parts`, `items` and `lesson_access` and calls `ItemTypeRegistry`. No change to existing services.
- Tests: new API tests for R3 and R4 using the existing `ApiTest` base and `support/Parallel`.
- Frontend: none.

## Out of scope

- Reading files and media as a student (#229 item-image brings the student media read rule).
- Listing courses or lessons for a student, and course languages in the response (#124).
- Answers: submitting, storing and checking them (#126 and later).
- Any frontend or UI.
- New limits on parts, items or payload size.
