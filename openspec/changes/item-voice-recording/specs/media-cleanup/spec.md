## RENAMED Requirements

- FROM: `### Requirement: R1 A scheduled run deletes library files that no item references once the grace has passed`
- TO: `### Requirement: R1 A scheduled run deletes files that no item and no answer references once the grace has passed`

## MODIFIED Requirements

### Requirement: R1 A scheduled run deletes files that no item and no answer references once the grace has passed
A run SHALL delete each `media_files` row with no `item_media` and no `answer_media` row and a `created_at` older than the grace (exactly as old stays), library and answer files alike, then its bytes, for every teacher; a linked file is never deleted. Rows go first, per teacher under the user-row lock the item and answer paths also take; bytes go after the commit and a failed byte delete does not stop the run. A racing attach or submit never gets 500. A cron job (grace at least 1 day) skips if another run holds the lock and logs one line of counts and bytes.

#### Scenario: media-cleanup/R1-S1 After a lesson is deleted its files are deleted once the grace has passed, and a file used in another lesson stays
- **GIVEN** teacher A with two lessons, lesson 1 with an image item for file F1 and an audio item for file F2, lesson 2 with an image item for F2 and a theory item, all files uploaded now, the grace of 7 days and lesson 1 then deleted
- **WHEN** a run happens after 6 days 23 hours, and another after the clock has passed 7 days and 1 minute
- **THEN** after the first run F1 and F2 still have rows and stored bytes; after the second run F1 has no row and no stored bytes, F2 still has its row, its bytes and its link to the item of lesson 2, and the other items are unchanged

#### Scenario: media-cleanup/R1-S2 A file uploaded but not yet attached survives until the grace has passed, exactly the grace is not older
- **GIVEN** teacher A with two uploaded files U1 and U2 that no item references, uploaded at the same time, the grace of 7 days
- **WHEN** a run happens exactly 7 days after the upload, and another 7 days and 1 second after it
- **THEN** after the first run both rows and both byte sets exist; after the second run both rows and both byte sets are gone

#### Scenario: media-cleanup/R1-S3 Deleting an item, a part or a course makes its files unreferenced
- **GIVEN** teacher A with three files P, Q and R each attached to one item, the item of P in its own part, the item of Q in another part, the item of R in a course with a lesson and a part, all other files and links untouched, and a file S attached to an item that stays
- **WHEN** teacher A deletes the item of P, the part of Q and the course of R, the clock passes the grace and a run happens
- **THEN** the rows and bytes of P, Q and R are gone, S keeps its row, its bytes and its link

#### Scenario: media-cleanup/R1-S4 A file that any item of any teacher references is never deleted
- **GIVEN** a file G of teacher A older than the grace, with no item of teacher A, and an `item_media` row for G on an item of teacher B written directly to the database, and a file H of teacher A older than the grace with no link
- **WHEN** a run happens
- **THEN** G keeps its row, its bytes and its link, H is deleted, and no exception is thrown

#### Scenario: media-cleanup/R1-S5 Active and deactivated teachers are treated the same
- **GIVEN** an active teacher A and a deactivated teacher B, each with one unreferenced file older than the grace and one referenced file older than the grace
- **WHEN** a run happens
- **THEN** the unreferenced file of each is deleted (row and bytes) and the referenced file of each stays

#### Scenario: media-cleanup/R1-S6 Deleting rows frees the quota at once
- **GIVEN** teacher A whose library holds 5000 bytes (the test quota) in unreferenced files older than the grace, so that a new upload gets 409 `MEDIA_QUOTA_EXCEEDED`
- **WHEN** a run happens and teacher A then reads the limits and uploads a valid PNG
- **THEN** the limits show the used bytes as 0 and the upload is 201

#### Scenario: media-cleanup/R1-S7 A teacher attaching a file while a run deletes it gets the link or a validation error, never 500
- **GIVEN** teacher A with an unreferenced image file older than the grace, and a second database connection holding the teacher's row lock
- **WHEN** (case a) the run is started and waits for the lock, then the add request of an image item that references the file is started and also waits, then the lock is released; (case b) the same, but the add request is started first and the run second
- **THEN** in case a the run goes first and the response is 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "payload.mediaId", code: "INVALID_FORMAT"}]` and the file is gone (row and bytes); in case b the response is 201 with the link and the file keeps its row, its bytes and its link; in neither case is there a 500, a link without a row or a row without its bytes

#### Scenario: media-cleanup/R1-S8 A failed byte delete leaves the bytes for R2 and does not stop the run
- **GIVEN** teacher A with unreferenced files X, Y and Z older than the grace, a storage whose delete of X's key fails with an `IOException`, and the log output being captured
- **WHEN** a run happens, and the storage is repaired and a second run happens
- **THEN** after the first run the rows of X, Y and Z are gone, the bytes of Y and Z are gone, the bytes of X remain, the run did not throw, and its log line states 3 rows deleted, 0 orphan files deleted, 1 failed byte delete and as freed bytes only the sizes of Y and Z (R2 skips the key whose delete R1 attempted in the same run); after the second run the bytes of X are gone and the line states 0 rows, 1 orphan file deleted, 0 failed byte deletes and the size of X

#### Scenario: media-cleanup/R1-S9 A run that finds another run holding the lock does nothing
- **GIVEN** an unreferenced file older than the grace and another database session that holds the run's advisory lock
- **WHEN** a run happens, then the other session releases the lock and a run happens again
- **THEN** the first run returns without error and deletes nothing, with no row or bytes removed and no log line with counts; the second run deletes the file and releases the lock, so a third run can take it; and after a run that fails with an exception, the lock is released and the next run proceeds

#### Scenario: media-cleanup/R1-S10 The cleanup task is registered with the configured cron, or not at all when disabled
- **GIVEN** the application started with no cleanup properties, then with `teachdash.media.cleanup.enabled=false`, then with the cron "0 30 4 * * *"
- **WHEN** the registered scheduled tasks are read
- **THEN** with no properties one cron task of the cleanup is registered with the expression "0 0 3 * * *" in the zone UTC; with `enabled=false` no cleanup task is registered; with the cron set the task has "0 30 4 * * *"

#### Scenario: media-cleanup/R1-S11 The configured grace decides which files are deleted
- **GIVEN** the grace "2d", and unreferenced files 2 days and 1 minute old and 1 day old
- **WHEN** a run happens
- **THEN** the older file is deleted and the younger stays; with no grace property the grace is 7 days (a file 6 days old stays, one 7 days and 1 minute old is deleted)

#### Scenario: media-cleanup/R1-S12 A grace below one day stops the application at startup
- **GIVEN** `teachdash.media.cleanup.grace` set to "23h", and then to "1d", each with the job enabled and with `enabled=false`
- **WHEN** the application starts
- **THEN** (with `enabled` true and with `enabled=false` alike) with "23h" the start fails with a message naming the property and the minimum of 1 day; with "1d" it starts

#### Scenario: media-cleanup/R1-S13 A run writes one log line with counts and freed bytes and no key, name or id
- **GIVEN** teacher A with two unreferenced files of 100 and 200 bytes older than the grace, stored bytes of 50 bytes with no row older than the grace, an empty storage otherwise, and the log output being captured
- **WHEN** a run happens
- **THEN** exactly one info line is logged for the run, stating 2 rows deleted, 1 orphan file deleted, 0 failed byte deletes and 350 freed bytes (successful deletes only); the captured log contains none of the three storage keys, their uuids, the original file names, the ids of the rows and the id of teacher A

#### Scenario: media-cleanup/R1-S14 An answer file is kept while an answer links it and goes once it is unlinked and the grace has passed
- **GIVEN** the students Anna, Борис and Вера of teacher A, Anna's answer files F1 (linked by her answer to a voice-recording item), F2 (replaced by a re-submit, so unlinked), F3 (uploaded, never submitted), Борис's file G1 (linked) and Вера's file H1 (linked, then Вера removed from the teacher's students), a library file L of teacher A with no item, all older than the grace of 7 days, and a file U of Anna uploaded now
- **WHEN** a run happens
- **THEN** F1 and G1 keep their rows, bytes and links; F2, F3, H1 and L are deleted (rows and bytes), U stays until the grace has passed, and when the clock has passed 7 days and 1 minute a second run deletes U; no exception is thrown

#### Scenario: media-cleanup/R1-S15 A student submitting an answer while a run deletes the file gets the link or a validation error, never 500
- **GIVEN** an answer file F of Anna (a student of teacher A) older than the grace and unlinked, a voice-recording item in a lesson open for Anna, and a second database connection holding the teacher's row lock
- **WHEN** (case a) the run is started and waits for the lock, then Anna's submit of F is started and also waits, then the lock is released; (case b) the same, but the submit is started first and the run second
- **THEN** in case a the run goes first and the response is 400 `VALIDATION_FAILED` with `errors` exactly `[{field: "mediaId", code: "INVALID_FORMAT"}]` and F is gone (row and bytes); in case b the response is 200 `unchecked` with the link and F keeps its row, its bytes and its link; in neither case is there a 500, a link without a row or a row without its bytes

#### Scenario: media-cleanup/R1-S16 Deleting an answer file frees the student's quota
- **GIVEN** the test limits (student quota 3000 bytes), a student Anna whose answer files hold 3000 bytes, all unlinked and older than the grace, so that a new upload gets 409 `MEDIA_QUOTA_EXCEEDED`
- **WHEN** a run happens and Anna then uploads a valid WebM of 100 bytes
- **THEN** the upload is 201 and her answer files hold 100 bytes

