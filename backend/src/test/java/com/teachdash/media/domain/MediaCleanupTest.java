package com.teachdash.media.domain;

import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.context.ConfigurableApplicationContext;

import com.teachdash.media.support.BlockingListFileStorage;
import com.teachdash.media.support.FailingDeleteFileStorage;
import com.teachdash.media.support.InMemoryFileStorage;
import com.teachdash.media.support.ListFailingFileStorage;
import com.teachdash.media.support.LogCapture;
import com.teachdash.media.support.MediaCleanupTestBase;
import com.teachdash.support.MediaFixtures;
import com.teachdash.support.TestClient;

/** media-cleanup R1 (except the schedule, the grace floor and the race) and R2, at service level on the test clock. */
class MediaCleanupTest extends MediaCleanupTestBase {

	private static final Duration OLD = Duration.ofDays(8);

	private static final String SERVICE = "MediaCleanupService";

	private static String lessons(UUID course) {
		return "/api/teacher/courses/" + course + "/lessons";
	}

	private static String part(Place place, UUID part) {
		return lessons(place.course()) + "/" + place.lesson() + "/parts/" + part;
	}

	private Throwable runCatching() {
		try {
			cleanup.run();
			return null;
		}
		catch (RuntimeException e) {
			return e;
		}
	}

	@Test
	@DisplayName("[media-cleanup/R1-S1] After a lesson is deleted its files are deleted once the grace has passed, and a file used in another lesson stays")
	void filesOfADeletedLessonAreDeletedAfterTheGrace() {
		// given teacher A with two lessons, lesson 1 with an image item for F1 and an audio item for F2, lesson 2 with an image item for F2 and a theory item, all uploaded now, and lesson 1 deleted
		UUID teacher = createTeacher("a@example.com", "teacher-pass-1");
		Place one = place(teacher);
		Place two = placeInCourse(teacher, one.course(), 2);
		MediaRow f1 = storedFile(teacher, 100, Duration.ZERO);
		MediaRow f2 = storedFile(teacher, 100, Duration.ZERO);
		imageItem(teacher, one.part(), f1.id(), 1);
		audioItem(teacher, one.part(), f2.id(), 2);
		imageItem(teacher, two.part(), f2.id(), 1);
		theoryItem(teacher, two.part(), 2);
		loggedInAs("a@example.com").delete(lessons(one.course()) + "/" + one.lesson()).then().statusCode(204);

		// when a run happens after 6 days 23 hours, and another after the clock has passed 7 days and 1 minute
		advance(Duration.ofDays(6).plusHours(23));
		cleanup.run();
		boolean f1RowAfterFirst = rowExists(f1.id());
		boolean f1BytesAfterFirst = bytesExist(f1.storageKey());
		boolean f2RowAfterFirst = rowExists(f2.id());
		boolean f2BytesAfterFirst = bytesExist(f2.storageKey());
		advance(Duration.ofHours(1).plusMinutes(1));
		cleanup.run();

		// then after the first run F1 and F2 still had rows and bytes
		assertTrue(f1RowAfterFirst && f1BytesAfterFirst && f2RowAfterFirst && f2BytesAfterFirst);
		// and after the second run F1 has no row and no bytes
		assertFalse(rowExists(f1.id()));
		assertFalse(bytesExist(f1.storageKey()));
		// and F2 keeps its row, its bytes and its link to the item of lesson 2, and the other items are unchanged
		assertTrue(rowExists(f2.id()));
		assertTrue(bytesExist(f2.storageKey()));
		assertEquals(1, links(f2.id()));
		assertEquals(2, countItems(two.part()));
	}

	@Test
	@DisplayName("[media-cleanup/R1-S2] A file uploaded but not yet attached survives until the grace has passed, exactly the grace is not older")
	void anUnattachedFileSurvivesUntilOlderThanTheGrace() {
		// given teacher A with two uploaded files U1 and U2 that no item references, uploaded at the same time
		UUID teacher = createTeacher("a@example.com", "teacher-pass-1");
		MediaRow u1 = storedFile(teacher, 100, Duration.ZERO);
		MediaRow u2 = storedFile(teacher, 100, Duration.ZERO);

		// when a run happens exactly 7 days after the upload, and another 7 days and 1 second after it
		advance(GRACE);
		cleanup.run();
		boolean keptAtGrace = rowExists(u1.id()) && rowExists(u2.id())
				&& bytesExist(u1.storageKey()) && bytesExist(u2.storageKey());
		advance(Duration.ofSeconds(1));
		cleanup.run();

		// then after the first run both rows and both byte sets exist
		assertTrue(keptAtGrace);
		// and after the second run both rows and both byte sets are gone
		assertFalse(rowExists(u1.id()));
		assertFalse(rowExists(u2.id()));
		assertFalse(bytesExist(u1.storageKey()));
		assertFalse(bytesExist(u2.storageKey()));
	}

	@Test
	@DisplayName("[media-cleanup/R1-S3] Deleting an item, a part or a course makes its files unreferenced")
	void deletingAnItemAPartOrACourseMakesItsFilesUnreferenced() {
		// given teacher A with files P, Q and R each attached to one item (P and Q in their own parts, R in a course of its own) and a file S on an item that stays
		UUID teacher = createTeacher("a@example.com", "teacher-pass-1");
		Place base = place(teacher);
		UUID partQ = createPart(teacher, base.lesson(), "Q part", 2);
		UUID partS = createPart(teacher, base.lesson(), "S part", 3);
		UUID courseOfR = createCourse(teacher, "Course of R", "en", "en");
		UUID lessonOfR = createLesson(teacher, courseOfR, "Lesson of R", 1);
		UUID partOfR = createPart(teacher, lessonOfR, "Part of R", 1);
		MediaRow p = storedFile(teacher, 100, Duration.ZERO);
		MediaRow q = storedFile(teacher, 100, Duration.ZERO);
		MediaRow r = storedFile(teacher, 100, Duration.ZERO);
		MediaRow s = storedFile(teacher, 100, Duration.ZERO);
		UUID itemP = imageItem(teacher, base.part(), p.id(), 1);
		imageItem(teacher, partQ, q.id(), 1);
		imageItem(teacher, partOfR, r.id(), 1);
		imageItem(teacher, partS, s.id(), 1);

		// when teacher A deletes the item of P, the part of Q and the course of R, the clock passes the grace and a run happens
		TestClient client = loggedInAs("a@example.com");
		client.delete(part(base, base.part()) + "/items/" + itemP).then().statusCode(204);
		client.delete(part(base, partQ)).then().statusCode(204);
		jdbc.sql("delete from courses where id = :id").param("id", courseOfR).update();
		advance(GRACE.plusMinutes(1));
		cleanup.run();

		// then the rows and bytes of P, Q and R are gone
		for (MediaRow gone : List.of(p, q, r)) {
			assertFalse(rowExists(gone.id()));
			assertFalse(bytesExist(gone.storageKey()));
		}
		// and S keeps its row, its bytes and its link
		assertTrue(rowExists(s.id()));
		assertTrue(bytesExist(s.storageKey()));
		assertEquals(1, links(s.id()));
	}

	@Test
	@DisplayName("[media-cleanup/R1-S4] A file that any item of any teacher references is never deleted")
	void aFileAnyItemReferencesIsNeverDeleted() {
		// given a file G of teacher A older than the grace linked from an item of teacher B, and an unlinked file H of teacher A older than the grace
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		Place ofB = place(teacherB);
		MediaRow g = storedFile(teacherA, 100, OLD);
		MediaRow h = storedFile(teacherA, 100, OLD);
		imageItem(teacherB, ofB.part(), g.id(), 1);

		// when a run happens
		Throwable thrown = runCatching();

		// then G keeps its row, its bytes and its link, H is deleted, and no exception is thrown
		assertNull(thrown);
		assertTrue(rowExists(g.id()));
		assertTrue(bytesExist(g.storageKey()));
		assertEquals(1, links(g.id()));
		assertFalse(rowExists(h.id()));
		assertFalse(bytesExist(h.storageKey()));
	}

	@Test
	@DisplayName("[media-cleanup/R1-S5] Active and deactivated teachers are treated the same")
	void activeAndDeactivatedTeachersAreTreatedTheSame() {
		// given an active teacher A and a deactivated teacher B, each with one unreferenced and one referenced file older than the grace
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createUser("TEACHER", "Teacher B", "b@example.com", "teacher-pass-1", false);
		MediaRow looseA = storedFile(teacherA, 100, OLD);
		MediaRow usedA = storedFile(teacherA, 100, OLD);
		imageItem(teacherA, place(teacherA).part(), usedA.id(), 1);
		MediaRow looseB = storedFile(teacherB, 100, OLD);
		MediaRow usedB = storedFile(teacherB, 100, OLD);
		imageItem(teacherB, place(teacherB).part(), usedB.id(), 1);

		// when a run happens
		cleanup.run();

		// then the unreferenced file of each is deleted (row and bytes) and the referenced file of each stays
		for (MediaRow loose : List.of(looseA, looseB)) {
			assertFalse(rowExists(loose.id()));
			assertFalse(bytesExist(loose.storageKey()));
		}
		for (MediaRow used : List.of(usedA, usedB)) {
			assertTrue(rowExists(used.id()));
			assertTrue(bytesExist(used.storageKey()));
		}
	}

	@Test
	@DisplayName("[media-cleanup/R1-S6] Deleting rows frees the quota at once")
	void deletingRowsFreesTheQuota() {
		// given teacher A whose library holds 5000 bytes in unreferenced files older than the grace, so a new upload gets 409
		UUID teacher = createTeacher("a@example.com", "teacher-pass-1");
		for (int i = 0; i < 5; i++) {
			storedFile(teacher, 1000, OLD);
		}
		TestClient client = loggedInAs("a@example.com");
		client.postMultipart("/api/teacher/media", "file", "a.png", "image/png", MediaFixtures.png())
				.then().statusCode(409).body("code", equalTo("MEDIA_QUOTA_EXCEEDED"));

		// when a run happens and teacher A then reads the limits and uploads a valid PNG
		cleanup.run();
		var limits = client.get("/api/teacher/media/limits");
		var upload = client.postMultipart("/api/teacher/media", "file", "a.png", "image/png", MediaFixtures.png());

		// then the limits show the used bytes as 0 and the upload is 201
		limits.then().statusCode(200).body("usedBytes", equalTo(0));
		upload.then().statusCode(201);
	}

	@Test
	@DisplayName("[media-cleanup/R1-S8] A failed byte delete leaves the bytes for R2 and does not stop the run")
	void aFailedByteDeleteLeavesTheBytesForTheNextRun() {
		// given teacher A with unreferenced files X, Y and Z older than the grace, a storage whose delete of X fails, and the log captured
		UUID teacher = createTeacher("a@example.com", "teacher-pass-1");
		MediaRow x = storedFile(teacher, 100, OLD);
		MediaRow y = storedFile(teacher, 200, OLD);
		MediaRow z = storedFile(teacher, 300, OLD);
		FailingDeleteFileStorage failing = new FailingDeleteFileStorage(storage.disk(), x.storageKey());
		storage.use(failing);

		// when a run happens, and the storage is repaired and a second run happens
		Throwable thrown;
		List<String> firstLines;
		try (LogCapture log = new LogCapture()) {
			thrown = runCatching();
			firstLines = log.infoMessages(SERVICE);
		}
		boolean rowsGone = !rowExists(x.id()) && !rowExists(y.id()) && !rowExists(z.id());
		boolean bytesAfterFirst = bytesExist(x.storageKey()) && !bytesExist(y.storageKey())
				&& !bytesExist(z.storageKey());
		failing.repair();
		List<String> secondLines;
		try (LogCapture log = new LogCapture()) {
			cleanup.run();
			secondLines = log.infoMessages(SERVICE);
		}

		// then after the first run the rows are gone, only the bytes of X remain, the run did not throw
		assertNull(thrown);
		assertTrue(rowsGone);
		assertTrue(bytesAfterFirst);
		// and its line states 3 rows deleted, 0 orphan files deleted, 1 failed byte delete and the sizes of Y and Z as freed bytes
		assertEquals(1, firstLines.size());
		assertEquals(List.of(3L, 0L, 1L, 500L), numbersIn(firstLines.get(0)));
		// and after the second run the bytes of X are gone and the line states 0 rows, 1 orphan, 0 failed and the size of X
		assertFalse(bytesExist(x.storageKey()));
		assertEquals(1, secondLines.size());
		assertEquals(List.of(0L, 1L, 0L, 100L), numbersIn(secondLines.get(0)));
	}

	@Test
	@DisplayName("[media-cleanup/R1-S9] A run that finds another run holding the lock does nothing")
	void aRunThatFindsTheLockHeldDoesNothing() throws Exception {
		// given a run in progress that holds the advisory lock (blocked inside list()), and a file F older than the grace created meanwhile
		UUID teacher = createTeacher("a@example.com", "teacher-pass-1");
		BlockingListFileStorage blocking = new BlockingListFileStorage(storage.disk());
		storage.use(blocking);
		var executor = Executors.newSingleThreadExecutor();
		try {
			Future<?> holder = executor.submit(() -> cleanup.run());
			boolean holding = blocking.awaitEntered(10);
			MediaRow f = storedFile(teacher, 100, OLD);

			// when a run happens while the lock is held
			List<String> lines;
			try (LogCapture log = new LogCapture()) {
				cleanup.run();
				lines = log.infoMessages(SERVICE);
			}
			boolean untouched = rowExists(f.id()) && bytesExist(f.storageKey());
			long locksWhileHeld = advisoryLocks();

			// and the holder finishes and a run happens again
			blocking.release();
			holder.get();
			storage.reset();
			cleanup.run();

			// then the first run deleted nothing and logged no line with counts
			assertTrue(holding);
			assertTrue(untouched);
			assertTrue(lines.stream().noneMatch(line -> line.matches(".*\\d.*")));
			assertTrue(locksWhileHeld > 0);
			// and the second run deletes the file and releases the lock, so a third run can take it
			assertFalse(rowExists(f.id()));
			assertFalse(bytesExist(f.storageKey()));
			assertEquals(0, advisoryLocks());
			MediaRow g = storedFile(teacher, 100, OLD);
			cleanup.run();
			assertFalse(rowExists(g.id()));

			// and after a run that fails with an exception the lock is released and the next run proceeds
			MediaRow h = storedFile(teacher, 100, OLD);
			storage.use(new ListFailingFileStorage(storage.disk()));
			assertThrows(RuntimeException.class, () -> cleanup.run());
			assertEquals(0, advisoryLocks());
			storage.reset();
			cleanup.run();
			assertFalse(rowExists(h.id()));
			MediaRow h2 = storedFile(teacher, 100, OLD);
			cleanup.run();
			assertFalse(rowExists(h2.id()));
			assertFalse(bytesExist(h2.storageKey()));
		}
		finally {
			blocking.release();
			executor.shutdownNow();
		}
	}

	@Test
	@DisplayName("[media-cleanup/R2-S7] A storage listing that fails while it is read fails the run like one that fails to start, and releases the lock")
	void aListingThatFailsWhileReadFailsTheRunAndReleasesTheLock() {
		// given a storage whose listing throws an unchecked exception when read
		storage.use(new ListFailingFileStorage(storage.disk(), true));

		// when a run happens
		Throwable failure = runCatching();

		// then the run fails with the could-not-list error and no lock is left
		assertNotNull(failure);
		assertTrue(failure instanceof IllegalStateException, failure.toString());
		assertEquals(0, advisoryLocks());
	}

	@Test
	@DisplayName("[media-cleanup/R1-S11] The configured grace decides which files are deleted")
	void theConfiguredGraceDecidesWhichFilesAreDeleted() {
		// given the grace "2d" and unreferenced files 2 days and 1 minute old and 1 day old
		UUID teacher = createTeacher("a@example.com", "teacher-pass-1");
		MediaRow older = storedFile(teacher, 100, Duration.ofDays(2).plusMinutes(1));
		MediaRow younger = storedFile(teacher, 100, Duration.ofDays(1));

		// when a run happens
		try (ConfigurableApplicationContext app = startApplication(Map.of(
				"teachdash.media.cleanup.grace", "2d",
				"teachdash.media.cleanup.enabled", "false"))) {
			app.getBean(MediaCleanupService.class).run();
		}

		// then the older file is deleted and the younger stays
		assertFalse(rowExists(older.id()));
		assertFalse(bytesExist(older.storageKey()));
		assertTrue(rowExists(younger.id()));
		assertTrue(bytesExist(younger.storageKey()));

		// given no grace property and unreferenced files 6 days and 7 days and 1 minute old
		MediaRow sixDays = storedFile(teacher, 100, Duration.ofDays(6));
		MediaRow sevenDays = storedFile(teacher, 100, Duration.ofDays(7).plusMinutes(1));
		// when a run happens
		try (ConfigurableApplicationContext app = startApplication(
				Map.of("teachdash.media.cleanup.enabled", "false"))) {
			app.getBean(MediaCleanupService.class).run();
		}
		// then the grace is 7 days: the 6 days old file stays and the other is deleted
		assertTrue(rowExists(sixDays.id()));
		assertTrue(bytesExist(sixDays.storageKey()));
		assertFalse(rowExists(sevenDays.id()));
		assertFalse(bytesExist(sevenDays.storageKey()));
	}

	@Test
	@DisplayName("[media-cleanup/R1-S13] A run writes one log line with counts and freed bytes and no key, name or id")
	void aRunWritesOneLogLineWithCountsAndNoIdentifiers() {
		// given teacher A with two unreferenced files of 100 and 200 bytes and bytes of 50 with no row, all older than the grace, and the log captured
		UUID teacher = createTeacher("a@example.com", "teacher-pass-1");
		MediaRow first = storedFile(teacher, 100, OLD);
		MediaRow second = storedFile(teacher, 200, OLD);
		String orphan = bytesWithoutRow(50, OLD);

		// when a run happens
		List<String> lines;
		String text;
		try (LogCapture log = new LogCapture()) {
			cleanup.run();
			lines = log.infoMessages(SERVICE);
			text = log.text();
		}

		// then exactly one info line states 2 rows deleted, 1 orphan file deleted, 0 failed byte deletes and 350 freed bytes
		assertEquals(1, lines.size());
		assertEquals(List.of(2L, 1L, 0L, 350L), numbersIn(lines.get(0)));
		// and the captured log contains none of the keys, their uuids, the ids of the rows and the id of teacher A
		for (String key : List.of(first.storageKey(), second.storageKey(), orphan)) {
			assertFalse(text.contains(key), "key in log");
			assertFalse(text.contains(key.substring(key.lastIndexOf('/') + 1)), "uuid in log");
		}
		for (UUID id : List.of(first.id(), second.id(), teacher)) {
			assertFalse(text.contains(id.toString()), "id in log");
		}
	}

	@Test
	@DisplayName("[media-cleanup/R2-S1] Bytes with no row are deleted once old, in-flight ones and bytes with a row stay")
	void bytesWithNoRowAreDeletedOnceOld() {
		// given the bytes of a file with a row (linked to an item), bytes K1 with no row written 8 days ago and K2 written 1 minute ago
		UUID teacher = createTeacher("a@example.com", "teacher-pass-1");
		MediaRow withRow = storedFile(teacher, 100, OLD);
		imageItem(teacher, place(teacher).part(), withRow.id(), 1);
		String k1 = bytesWithoutRow(10, OLD);
		String k2 = bytesWithoutRow(10, Duration.ofMinutes(1));

		// when a run happens
		cleanup.run();
		boolean k1Gone = !bytesExist(k1);
		boolean k2Stays = bytesExist(k2);
		boolean rowBytesStay = bytesExist(withRow.storageKey());
		advance(GRACE);
		cleanup.run();

		// then K1 is deleted, K2 and the bytes of the file with a row remain
		assertTrue(k1Gone);
		assertTrue(k2Stays);
		assertTrue(rowBytesStay);
		// and after the clock passes the grace and another run, K2 is deleted too
		assertFalse(bytesExist(k2));
		assertTrue(bytesExist(withRow.storageKey()));
	}

	@Test
	@DisplayName("[media-cleanup/R2-S2] Leftover temporary upload files are deleted once old")
	void leftoverTemporaryFilesAreDeletedOnceOld() {
		// given an upload-abc.tmp written 8 days ago, an upload-def.tmp written 1 minute ago and a stored file with a row
		UUID teacher = createTeacher("a@example.com", "teacher-pass-1");
		MediaRow stored = storedFile(teacher, 100, Duration.ZERO);
		fileAt("ab/cd/upload-abc.tmp", 10, OLD);
		fileAt("ab/cd/upload-def.tmp", 10, Duration.ofMinutes(1));

		// when a run happens
		cleanup.run();

		// then the old temporary file is deleted, the recent one and the stored file remain
		assertFalse(bytesExist("ab/cd/upload-abc.tmp"));
		assertTrue(bytesExist("ab/cd/upload-def.tmp"));
		assertTrue(bytesExist(stored.storageKey()));
	}

	@Test
	@DisplayName("[media-cleanup/R2-S3] A row whose bytes are missing is never deleted")
	void aRowWhoseBytesAreMissingIsNeverDeleted() {
		// given a referenced file and an unreferenced file younger than the grace, each with a row but no bytes, and (to show the run ran) old bytes with no row
		UUID teacher = createTeacher("a@example.com", "teacher-pass-1");
		MediaRow referenced = storedFile(teacher, 100, OLD);
		MediaRow young = storedFile(teacher, 100, Duration.ofDays(1));
		UUID item = imageItem(teacher, place(teacher).part(), referenced.id(), 1);
		removeBytes(referenced.storageKey());
		removeBytes(young.storageKey());
		long usedBefore = usedBytes(teacher);
		String control = bytesWithoutRow(10, OLD);

		// when a run happens
		Throwable thrown = runCatching();

		// then the run swept (the control is gone), both rows still exist, the link remains, the used bytes are unchanged and nothing was thrown
		assertNull(thrown);
		assertFalse(bytesExist(control));
		assertTrue(rowExists(referenced.id()));
		assertTrue(rowExists(young.id()));
		assertEquals(1, links(referenced.id()));
		assertNotNull(readItem(item));
		assertEquals(usedBefore, usedBytes(teacher));
	}

	@Test
	@DisplayName("[media-cleanup/R2-S4] Files outside the key pattern are left alone")
	void filesOutsideTheKeyPatternAreLeftAlone() {
		// given old files (30 days) at keys outside the pattern, none with a row, and (to show the run ran) an old file at a valid key with no row
		Duration thirtyDays = Duration.ofDays(30);
		String uuid = "0a1b2c3d-0000-4000-8000-000000000001";
		List<String> outside = List.of(
				"notes.txt",
				"ab/cd/not-a-uuid",
				"abc/de/" + uuid,
				"ab/cd/" + uuid.toUpperCase(),
				"ab/cd/" + uuid + ".bak",
				"ab/cd/ef/" + uuid);
		for (String key : outside) {
			fileAt(key, 10, thirtyDays);
		}
		String control = bytesWithoutRow(10, thirtyDays);

		// when a run happens
		cleanup.run();

		// then the control is deleted and all the others remain
		assertFalse(bytesExist(control));
		for (String key : outside) {
			assertTrue(bytesExist(key), key);
		}
	}

	@Test
	@DisplayName("[media-cleanup/R2-S5] The bytes of a teacher removed by a users cascade are deleted")
	void theBytesOfARemovedTeacherAreDeleted() {
		// given a teacher with two stored files whose users row is deleted directly (the rows go by the cascade, the bytes remain), and the clock past the grace
		UUID teacher = createTeacher("a@example.com", "teacher-pass-1");
		MediaRow first = storedFile(teacher, 100, Duration.ZERO);
		MediaRow second = storedFile(teacher, 100, Duration.ZERO);
		jdbc.sql("delete from users where id = :id").param("id", teacher).update();
		assertEquals(0, countRows("media_files"));
		assertTrue(bytesExist(first.storageKey()) && bytesExist(second.storageKey()));
		advance(GRACE.plusMinutes(1));

		// when a run happens
		Throwable thrown = runCatching();

		// then the bytes of both files are deleted and the run does not fail
		assertNull(thrown);
		assertFalse(bytesExist(first.storageKey()));
		assertFalse(bytesExist(second.storageKey()));
	}

	@Test
	@DisplayName("[media-cleanup/R2-S6] The run works only through FileStorage")
	void theRunWorksOnlyThroughFileStorage() {
		// given an in-memory FileStorage holding an unreferenced file with a row and bytes with no row, both older than the grace
		UUID teacher = createTeacher("a@example.com", "teacher-pass-1");
		InMemoryFileStorage memory = new InMemoryFileStorage();
		Instant old = Instant.now(clock).minus(OLD);
		String withRow = "ab/cd/" + UUID.randomUUID();
		String withoutRow = "ef/01/" + UUID.randomUUID();
		memory.add(withRow, 100, old);
		memory.add(withoutRow, 50, old);
		insertRow(teacher, withRow, 100, old);
		storage.use(memory);

		// when a run happens
		cleanup.run();

		// then the store holds neither of them any more
		assertEquals(Set.of(), memory.keys());
	}
}
