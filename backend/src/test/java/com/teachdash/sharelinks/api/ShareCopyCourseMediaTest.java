package com.teachdash.sharelinks.api;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.Callable;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;

import com.teachdash.sharelinks.support.BlockingPutStorage;
import com.teachdash.sharelinks.support.RecordingFailingStorage;
import com.teachdash.sharelinks.support.ShareCopyCourseApiTest;
import com.teachdash.support.Parallel;
import com.teachdash.support.TestClient;

/** content-sharing R10, media: parallel copies, the quota, missing bytes and a failing storage, for the course copy. */
class ShareCopyCourseMediaTest extends ShareCopyCourseApiTest {

	private static String statuses(List<Response> responses) {
		return responses.stream().map(response -> String.valueOf(response.statusCode())).toList().toString();
	}

	/** A course of the teacher with one lesson per file, each with an image item of the file (audio files get an audio item). */
	private UUID courseWithFiles(UUID teacherId, String title, MediaRow... files) {
		UUID course = createCourse(teacherId, title, "en", "en");
		int position = 1;
		for (MediaRow file : files) {
			UUID lesson = createLesson(teacherId, course, "Lesson " + position, position);
			UUID part = createPart(teacherId, lesson, "Part", 1);
			if ("audio".equals(file.kind())) {
				audioItem(teacherId, part, file.id(), 1);
			}
			else {
				imageItem(teacherId, part, file.id(), 1);
			}
			position++;
		}
		return course;
	}

	@Test
	@DisplayName("[content-sharing/R10-S7] Parallel copies with the same new title give one course")
	void parallelCopiesWithTheSameNewTitleGiveOneCourse() throws Exception {
		// given a valid course link to a course with an image of 100 bytes in one lesson
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID course = courseWithFiles(teacherA, "English B1", image(teacherA, 100, 1));
		String token = insertCourseLink(teacherA, course);
		// and a logged-in teacher B with one course and a library of 0 bytes
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		createCourse(teacherB, "My English", "en", "en");
		TestClient clientB = loggedInAs("b@example.com");
		Set<String> keysBefore = new HashSet<>(storedKeys());

		// when teacher B copies the course 4 times in parallel with the title "Shared copy"
		List<Callable<Response>> calls = new ArrayList<>();
		for (int i = 0; i < 4; i++) {
			calls.add(() -> copyCourse(clientB, token, "Shared copy"));
		}
		List<Response> responses = Parallel.run(calls);
		List<String> newKeys = storedKeys().stream().filter(key -> !keysBefore.contains(key)).toList();

		// then exactly one response is 201, the other three are 409 with code TITLE_TAKEN, none is 500
		assertEquals(1, responses.stream().filter(response -> response.statusCode() == 201).count(),
				statuses(responses));
		for (Response response : responses) {
			assertFalse(response.statusCode() == 500, statuses(responses));
			if (response.statusCode() != 201) {
				response.then().statusCode(409).body("code", equalTo("TITLE_TAKEN"));
			}
		}
		// and teacher B has exactly two courses and one titled "Shared copy"
		assertEquals(2, countCourses(teacherB));
		assertEquals(1, jdbc.sql("select count(*) from courses where teacher_id = :teacher and title = 'Shared copy'")
				.param("teacher", teacherB).query(Long.class).single());
		// and usedBytes is 100 and the storage holds exactly one new file
		assertEquals(100, usedBytes(teacherB));
		assertEquals(1, newKeys.size(), "new keys " + newKeys);
	}

	@Test
	@DisplayName("[content-sharing/R10-S8] A copy over the quota is refused as a whole, with nothing stored, and parallel copies cannot exceed it")
	void aCopyOverTheQuotaIsRefusedAsAWholeWithNothingStoredAndParallelCopiesCannotExceedIt() throws Exception {
		// given a course link to a course with the image file P (300 bytes) in one lesson and the audio file S (500 bytes) in another
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID big = courseWithFiles(teacherA, "English B1", image(teacherA, 300, 1), audio(teacherA, 500, 2));
		String bigToken = insertCourseLink(teacherA, big);
		// and a logged-in teacher B with two courses and a library of 4300 bytes (the quota is 5000)
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		createCourse(teacherB, "My English", "en", "en");
		createCourse(teacherB, "My Russian", "ru", null);
		image(teacherB, 4300, 3);
		TestClient clientB = loggedInAs("b@example.com");
		// and a storage that records every write
		RecordingFailingStorage recording = RecordingFailingStorage.recording(storage.disk());
		storage.use(recording);
		// and a second course link to a course with one image of 100 bytes and a teacher E with a library of 4750 bytes
		UUID small = courseWithFiles(teacherA, "Short course", image(teacherA, 100, 4));
		String smallToken = insertCourseLink(teacherA, small);
		UUID teacherE = namedTeacher("Елена Белова", "e@example.com");
		image(teacherE, 4750, 5);
		TestClient clientE = loggedInAs("e@example.com");
		CourseWritten before = courseWritten();

		// when teacher B copies the first course with the title "Too big"
		Response tooBig = copyCourse(clientB, bigToken, "Too big");
		CourseWritten after = courseWritten();
		long usedB = usedBytes(teacherB);
		List<String> putsForB = recording.puts();
		// and teacher E copies the second course 6 times in parallel with the titles "Copy 1" to "Copy 6"
		Set<String> keysBefore = new HashSet<>(storedKeys());
		List<Callable<Response>> calls = new ArrayList<>();
		for (int i = 1; i <= 6; i++) {
			String title = "Copy " + i;
			calls.add(() -> copyCourse(clientE, smallToken, title));
		}
		List<Response> responses = Parallel.run(calls);
		List<String> newKeys = storedKeys().stream().filter(key -> !keysBefore.contains(key)).toList();

		// then teacher B's response is 409 with code MEDIA_QUOTA_EXCEEDED, limitBytes 5000 and no errors property
		tooBig.then().statusCode(409)
				.body("code", equalTo("MEDIA_QUOTA_EXCEEDED"))
				.body("limitBytes", equalTo(5000))
				.body("$", not(hasKey("errors")));
		// and the storage received no write for it
		assertTrue(putsForB.isEmpty(), "puts " + putsForB);
		// and teacher B still has two courses, nothing else is written and usedBytes is 4300
		assertEquals(2, countCourses(teacherB));
		assertEquals(before, after);
		assertEquals(4300, usedB);
		// and of teacher E's responses exactly 2 are 201 and 4 are 409 MEDIA_QUOTA_EXCEEDED, none is 500
		assertEquals(2, responses.stream().filter(response -> response.statusCode() == 201).count(),
				statuses(responses));
		assertEquals(4, responses.stream().filter(response -> response.statusCode() == 409).count(),
				statuses(responses));
		for (Response response : responses) {
			assertFalse(response.statusCode() == 500, statuses(responses));
			if (response.statusCode() == 409) {
				assertConflict(response, "MEDIA_QUOTA_EXCEEDED");
			}
		}
		// and usedBytes of teacher E is 4950 and the storage holds exactly 2 new files of teacher E
		assertEquals(4950, usedBytes(teacherE));
		assertEquals(2, newKeys.size(), "new keys " + newKeys);
	}

	@Test
	@DisplayName("[content-sharing/R10-S9] A source file with missing bytes refuses the whole copy before any write")
	void aSourceFileWithMissingBytesRefusesTheWholeCopyBeforeAnyWrite() {
		// given a course link to a course with the image file P in one lesson and the image file S in another
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		MediaRow missing = image(teacherA, 200, 2);
		UUID course = courseWithFiles(teacherA, "English B1", image(teacherA, 300, 1), missing);
		String token = insertCourseLink(teacherA, course);
		// where the stored bytes of S are missing from the storage
		removeBytes(missing.storageKey());
		// and a logged-in teacher B with two courses
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		createCourse(teacherB, "My English", "en", "en");
		createCourse(teacherB, "My Russian", "ru", null);
		TestClient clientB = loggedInAs("b@example.com");
		// and a storage that records every write
		RecordingFailingStorage recording = RecordingFailingStorage.recording(storage.disk());
		storage.use(recording);
		CourseWritten before = courseWritten();
		long usedBefore = usedBytes(teacherB);

		// when teacher B copies the course with the title "Broken copy"
		Response response = copyCourse(clientB, token, "Broken copy");
		CourseWritten after = courseWritten();

		// then the response is 404 with code NOT_FOUND and no errors property
		response.then().statusCode(404)
				.body("code", equalTo("NOT_FOUND"))
				.body("$", not(hasKey("errors")));
		// and the storage received no write
		assertTrue(recording.puts().isEmpty(), "puts " + recording.puts());
		// and teacher B still has two courses and no new lesson, part, item, item_media or media_files row
		assertEquals(2, countCourses(teacherB));
		assertEquals(before, after);
		// and usedBytes is unchanged
		assertEquals(usedBefore, usedBytes(teacherB));
	}

	@Test
	@DisplayName("[content-sharing/R10-S10] A failure while copying files rolls everything back")
	void aFailureWhileCopyingFilesRollsEverythingBack() {
		// given a course link to a course with two image files P and Q in different lessons
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID course = courseWithFiles(teacherA, "English B1", image(teacherA, 300, 1), image(teacherA, 200, 2));
		String token = insertCourseLink(teacherA, course);
		// and a logged-in teacher B with two courses
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		createCourse(teacherB, "My English", "en", "en");
		createCourse(teacherB, "My Russian", "ru", null);
		TestClient clientB = loggedInAs("b@example.com");
		// and a storage that fails the second file write
		RecordingFailingStorage failing = RecordingFailingStorage.failingOnPut(storage.disk(), 2);
		storage.use(failing);
		CourseWritten before = courseWritten();

		// when teacher B copies the course with the title "Failing copy"
		Response response = copyCourse(clientB, token, "Failing copy");
		CourseWritten after = courseWritten();
		long coursesAfter = countCourses(teacherB);
		// and a later copy with the same title and a working storage
		storage.reset();
		Response later = copyCourse(clientB, token, "Failing copy");

		// then the response is 500 with code INTERNAL_ERROR and no internal details in the body
		response.then().statusCode(500).body("code", equalTo("INTERNAL_ERROR"));
		assertNoText(response, "Exception", "Simulated", "at com.teachdash", "storage");
		// and teacher B still has two courses, no new lesson, part, item, item_media or media_files row exists
		// and no new stored file remains in the storage
		assertEquals(2, coursesAfter);
		assertEquals(before, after);
		// and the storage saw the first write and its deletion
		assertEquals(2, failing.puts().size(), "puts " + failing.puts());
		assertTrue(failing.deletes().contains(failing.puts().get(0)), "deletes " + failing.deletes());
		// and a later copy with the same title and a working storage is 201
		later.then().statusCode(201);
	}

	@Test
	@DisplayName("[content-sharing/R10-S20] A read failure in the pre-copy does not fail the course copy")
	void aReadErrorOfASourceFileInThePreCopyDoesNotFailTheCourseCopy() {
		assertReadFailureDoesNotFailTheCopy(false);
	}

	@Test
	@DisplayName("[content-sharing/R10-S20] A read failure in the middle of the stream in the pre-copy does not fail the course copy")
	void aReadErrorInTheMiddleOfTheStreamInThePreCopyDoesNotFailTheCourseCopy() {
		assertReadFailureDoesNotFailTheCopy(true);
	}

	private void assertReadFailureDoesNotFailTheCopy(boolean midStream) {
		// given a course link C1 to a course with an image P and an audio file Q in different lessons
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		MediaRow fileP = image(teacherA, 300, 1);
		MediaRow fileQ = audio(teacherA, 200, 2);
		UUID course = courseWithFiles(teacherA, "English B1", fileP, fileQ);
		String token = insertCourseLink(teacherA, course);
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		createCourse(teacherB, "My English", "en", "en");
		createCourse(teacherB, "My Russian", "ru", null);
		TestClient clientB = loggedInAs("b@example.com");
		// and a storage whose first open of the bytes of P fails once (or whose stream of P fails after 100 bytes)
		RecordingFailingStorage failing = midStream
				? RecordingFailingStorage.failingFirstReadOf(storage.disk(), fileP.storageKey(), 100)
				: RecordingFailingStorage.failingFirstOpenOf(storage.disk(), fileP.storageKey());
		storage.use(failing);
		int keysBefore = storedKeys().size();

		// when teacher B copies the course with the title "Fresh"
		Response response = copyCourse(clientB, token, "Fresh");

		// then the copy is 201 and complete: two new files with the bytes of P and Q, referred to by the new items
		response.then().statusCode(201);
		assertCompleteCopiesOf(teacherB, fileP, fileQ);
		assertEquals(500, usedBytes(teacherB));
		// and P is not pre-copied: it is opened again and streamed again under the locks
		assertEquals(2, failing.opens().stream().filter(fileP.storageKey()::equals).count(),
				"opens " + failing.opens());
		assertEquals(midStream ? 3 : 2, failing.puts().size(), "puts " + failing.puts());
		// and no half-written key is left behind
		assertEquals(keysBefore + 2, storedKeys().size());
	}

	@Test
	@DisplayName("[content-sharing/R10-S15] The owner is not blocked while a course copy streams file bytes")
	void theOwnerIsNotBlockedWhileACourseCopyStreamsFileBytes() throws Exception {
		// given teacher A with a course "English B1" with a lesson holding one image file P and a course link C1
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		MediaRow file = image(teacherA, 300, 1);
		UUID english = courseWithFiles(teacherA, "English B1", file);
		UUID lesson = lessonAt(english, 1);
		String token = insertCourseLink(teacherA, english);
		// and a logged-in teacher B with two courses
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		createCourse(teacherB, "My English", "en", "en");
		createCourse(teacherB, "My Russian", "ru", null);
		TestClient clientB = loggedInAs("b@example.com");
		// and a storage that blocks while it streams the bytes of P
		BlockingPutStorage blocking = new BlockingPutStorage(storage.disk());

		// when teacher B copies the course with C1 and the title "Copy", and while the storage is streaming teacher A locks and edits the source course and lesson
		Response response = requestWhileStorageBlocks(blocking,
				() -> copyCourse(clientB, token, "Copy"),
				() -> ownerEditsWithoutWaiting(english, lesson, teacherB));

		// then the edit finished without waiting (it did not throw), and the copy is 201 with the image and its own new file
		response.then().statusCode(201).body("title", equalTo("Copy"));
		List<MediaRow> copies = rowsOf(teacherB);
		assertEquals(1, copies.size());
		assertNotEquals(file.id(), copies.get(0).id());
		assertNotEquals(file.storageKey(), copies.get(0).storageKey());
		assertArrayEquals(storedBytes(file.storageKey()), storedBytes(copies.get(0).storageKey()));
	}

	@Test
	@DisplayName("[content-sharing/R10-S16] A file removed or added while the pre-copy runs is handled under the locks")
	void aFileRemovedOrAddedWhileThePreCopyRunsIsHandledUnderTheLocks() throws Exception {
		// given teacher A with a course "English B1" with a lesson holding one image item with file P and a course link C1
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		MediaRow fileP = image(teacherA, 300, 1);
		UUID english = courseWithFiles(teacherA, "English B1", fileP);
		UUID lesson = lessonAt(english, 1);
		UUID part = jdbc.sql("select id from parts where lesson_id = :lesson").param("lesson", lesson)
				.query(UUID.class).single();
		String token = insertCourseLink(teacherA, english);
		// and a logged-in teacher B with two courses
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		createCourse(teacherB, "My English", "en", "en");
		createCourse(teacherB, "My Russian", "ru", null);
		TestClient clientB = loggedInAs("b@example.com");
		// and a storage that blocks the first put (the pre-copy of P) until released
		BlockingPutStorage blocking = new BlockingPutStorage(storage.disk());
		MediaRow[] added = new MediaRow[1];
		int keysBefore = storedKeys().size();

		// when teacher B copies the course with C1 and the title "Copy", and while the storage is blocked teacher A removes the item that uses P and adds an image item with a new file Q
		Response response = requestWhileStorageBlocks(blocking,
				() -> copyCourse(clientB, token, "Copy"),
				() -> {
					jdbc.sql("delete from items where part_id = :part").param("part", part).update();
					added[0] = image(teacherA, 200, 2);
					imageItem(teacherA, part, added[0].id(), 1);
				});

		// then the response is 201 with a new course "Copy" whose lesson holds exactly one image item whose file is its own new copy of Q
		response.then().statusCode(201).body("title", equalTo("Copy"));
		List<MediaRow> copies = rowsOf(teacherB);
		assertEquals(1, copies.size());
		MediaRow copy = copies.get(0);
		assertNotEquals(added[0].id(), copy.id());
		assertNotEquals(added[0].storageKey(), copy.storageKey());
		assertArrayEquals(storedBytes(added[0].storageKey()), storedBytes(copy.storageKey()));
		long items = jdbc.sql("select count(*) from items i join parts p on p.id = i.part_id"
				+ " join lessons l on l.id = p.lesson_id where l.course_id = :course and i.payload::text like :media")
				.param("course", UUID.fromString(response.path("id")))
				.param("media", "%" + copy.id() + "%")
				.query(Long.class)
				.single();
		assertEquals(1, items);
		// and teacher B has no row for P and the storage holds no other key with the bytes of P, and no pre-copied key is left behind
		assertEquals(1, keysWithBytesOf(fileP));
		assertEquals(keysBefore + 2, storedKeys().size(), "keys " + storedKeys());
		// and usedBytes of teacher B is the size of Q
		assertEquals(200, usedBytes(teacherB));
	}

	@Test
	@DisplayName("[content-sharing/R10-S19] Two parallel course copies of one teacher pre-copy at most once at a time")
	void twoParallelCourseCopiesOfOneTeacherPreCopyAtMostOnceAtATime() throws Exception {
		// given a course link C1 to a course with the image file P
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID english = courseWithFiles(teacherA, "English B1", image(teacherA, 300, 1));
		String token = insertCourseLink(teacherA, english);
		// and a logged-in teacher B with two courses and usedBytes 0
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		createCourse(teacherB, "My English", "en", "en");
		createCourse(teacherB, "My Russian", "ru", null);
		TestClient clientB = loggedInAs("b@example.com");
		// and a storage that records every put and blocks the first put until released
		BlockingPutStorage blocking = new BlockingPutStorage(storage.disk());
		String[] secondPutProbe = new String[1];
		blocking.onPut(number -> {
			if (number == 2) {
				secondPutProbe[0] = userRowLockFailure(teacherB);
			}
		});
		int keysBefore = storedKeys().size();
		Response[] second = new Response[1];

		// when teacher B copies the course with the title "Copy 1"; while the storage is blocked teacher B copies it with the title "Copy 2", and that request finishes; then the storage is released
		Response first = requestWhileStorageBlocks(blocking,
				() -> copyCourse(clientB, token, "Copy 1"),
				() -> second[0] = copyCourse(clientB, token, "Copy 2"));

		// then both responses are 201 and the storage received exactly two puts
		assertCourseCreated(first);
		assertCourseCreated(second[0]);
		assertEquals(2, blocking.putCount());
		// and the second copy did not pre-copy: its put ran while it held the copier's user row (lock not available, 55P03)
		assertEquals("55P03", secondPutProbe[0]);
		// and no key is left behind, teacher B's stored files are exactly the two copies' files and usedBytes is twice the size of P
		assertEquals(2, rowsOf(teacherB).size());
		assertEquals(keysBefore + 2, storedKeys().size(), "keys " + storedKeys());
		assertEquals(600, usedBytes(teacherB));
	}
}
