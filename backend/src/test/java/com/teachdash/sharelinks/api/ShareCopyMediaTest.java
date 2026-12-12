package com.teachdash.sharelinks.api;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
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
import com.teachdash.sharelinks.support.ShareCopyApiTest;
import com.teachdash.support.Parallel;
import com.teachdash.support.TestClient;

/** content-sharing R8, media: the quota, the missing bytes, a failing storage and parallel copies. */
class ShareCopyMediaTest extends ShareCopyApiTest {

	@Test
	@DisplayName("[content-sharing/R8-S7] A copy over the quota is refused as a whole, with nothing stored")
	void aCopyOverTheQuotaIsRefusedAsAWholeWithNothingStored() {
		// given a lesson link to a lesson with the image file P (300 bytes) and the audio file S (500 bytes) in two items
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		UUID part = createPart(teacherA, lesson, "Look and listen", 1);
		imageItem(teacherA, part, image(teacherA, 300, 1).id(), 1);
		audioItem(teacherA, part, audio(teacherA, 500, 2).id(), 2);
		String token = insertLessonLink(teacherA, lesson);
		// and a logged-in teacher B whose library holds 4300 bytes (the quota is 5000)
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID target = createCourse(teacherB, "Мой английский", "en", "en");
		image(teacherB, 4300, 3);
		TestClient clientB = loggedInAs("b@example.com");
		// and a storage that records every write
		RecordingFailingStorage recording = RecordingFailingStorage.recording(storage.disk());
		storage.use(recording);
		Written before = written();

		// when teacher B copies the lesson
		Response response = copyShared(clientB, token, lesson, target);
		Written after = written();
		long used = usedBytes(teacherB);

		// then the response is 409 with code MEDIA_QUOTA_EXCEEDED, limitBytes 5000 and no errors property
		assertConflict(response, "MEDIA_QUOTA_EXCEEDED");
		response.then().body("limitBytes", equalTo(5000));
		// and the storage received no write
		assertTrue(recording.puts().isEmpty(), "puts " + recording.puts());
		// and no lesson, part, item, item_media or file row was created
		assertEquals(before, after);
		// and usedBytes is still 4300
		assertEquals(4300, used);
	}

	@Test
	@DisplayName("[content-sharing/R8-S8] A source file with missing bytes refuses the whole copy before any write")
	void aSourceFileWithMissingBytesRefusesTheWholeCopyBeforeAnyWrite() {
		// given a lesson link to a lesson with the image files P and S in two items
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		UUID part = createPart(teacherA, lesson, "Look", 1);
		imageItem(teacherA, part, image(teacherA, 300, 1).id(), 1);
		MediaRow missing = image(teacherA, 200, 2);
		imageItem(teacherA, part, missing.id(), 2);
		String token = insertLessonLink(teacherA, lesson);
		// where the stored bytes of S are missing from the storage
		removeBytes(missing.storageKey());
		// and a logged-in teacher B with a course of the same language pair
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID target = createCourse(teacherB, "Мой английский", "en", "en");
		TestClient clientB = loggedInAs("b@example.com");
		// and a storage that records every write
		RecordingFailingStorage recording = RecordingFailingStorage.recording(storage.disk());
		storage.use(recording);
		long usedBefore = usedBytes(teacherB);
		Written before = written();

		// when teacher B copies the lesson
		Response response = copyShared(clientB, token, lesson, target);
		Written after = written();
		long usedAfter = usedBytes(teacherB);

		// then the response is 404 with code NOT_FOUND and no errors property
		response.then().statusCode(404)
				.body("code", equalTo("NOT_FOUND"))
				.body("$", not(hasKey("errors")));
		// and the storage received no write
		assertTrue(recording.puts().isEmpty(), "puts " + recording.puts());
		// and no lesson, part, item, item_media or media_files row is created
		assertEquals(before, after);
		// and usedBytes is unchanged
		assertEquals(usedBefore, usedAfter);
	}

	@Test
	@DisplayName("[content-sharing/R8-S16] A source file whose stored bytes differ in size from its row is a 404 and leaves no new bytes")
	void aSourceFileWhoseStoredBytesDifferInSizeIsA404AndLeavesNoNewBytes() throws Exception {
		// given a lesson link to a lesson with the image files P and S, where the stored bytes of S are shorter than its row says
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		UUID part = createPart(teacherA, lesson, "Look", 1);
		imageItem(teacherA, part, image(teacherA, 300, 1).id(), 1);
		MediaRow truncated = image(teacherA, 200, 2);
		imageItem(teacherA, part, truncated.id(), 2);
		String token = insertLessonLink(teacherA, lesson);
		java.nio.file.Files.write(storageRoot().resolve(truncated.storageKey()), bytes(50, 2));
		// and a second lesson whose file has stored bytes longer than its row says
		UUID longLesson = createLesson(teacherA, course, "Long bytes", 2);
		UUID longPart = createPart(teacherA, longLesson, "Look", 1);
		MediaRow longer = image(teacherA, 200, 3);
		imageItem(teacherA, longPart, longer.id(), 1);
		String longToken = insertLessonLink(teacherA, longLesson);
		java.nio.file.Files.write(storageRoot().resolve(longer.storageKey()), bytes(260, 3));
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID target = createCourse(teacherB, "Мой английский", "en", "en");
		TestClient clientB = loggedInAs("b@example.com");
		Set<String> keysBefore = new HashSet<>(storedKeys());
		Written before = written();

		// when teacher B copies the lesson
		Response response = copyShared(clientB, token, lesson, target);
		// and the lesson with the longer bytes
		Response longResponse = copyShared(clientB, longToken, longLesson, target);

		// then each response is 404 NOT_FOUND, nothing is written and no new stored file remains
		response.then().statusCode(404).body("code", equalTo("NOT_FOUND")).body("$", not(hasKey("errors")));
		longResponse.then().statusCode(404).body("code", equalTo("NOT_FOUND")).body("$", not(hasKey("errors")));
		assertEquals(before, written());
		assertEquals(keysBefore, new HashSet<>(storedKeys()));
	}

	@Test
	@DisplayName("[content-sharing/R8-S9] A failure while copying files rolls everything back")
	void aFailureWhileCopyingFilesRollsEverythingBack() {
		// given a lesson link to a lesson with two image items (files P and Q)
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		UUID part = createPart(teacherA, lesson, "Look", 1);
		imageItem(teacherA, part, image(teacherA, 300, 1).id(), 1);
		imageItem(teacherA, part, image(teacherA, 200, 2).id(), 2);
		String token = insertLessonLink(teacherA, lesson);
		// and a logged-in teacher B with a course of the same language pair
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID target = createCourse(teacherB, "Мой английский", "en", "en");
		TestClient clientB = loggedInAs("b@example.com");
		// and a storage that fails the second file write
		RecordingFailingStorage failing = RecordingFailingStorage.failingOnPut(storage.disk(), 2);
		storage.use(failing);
		Written before = written();

		// when teacher B copies the lesson
		Response response = copyShared(clientB, token, lesson, target);
		Written after = written();
		// and a later copy with a working storage
		storage.reset();
		Response later = copyShared(clientB, token, lesson, target);

		// then the response is 500 with code INTERNAL_ERROR and no internal details in the body
		response.then().statusCode(500).body("code", equalTo("INTERNAL_ERROR"));
		assertNoText(response, "Exception", "Simulated", "at com.teachdash", "storage");
		// and no lesson, part, item, item_media or media_files row is created
		// and no new stored file remains in the storage (the one written before the failure is deleted)
		assertEquals(before, after);
		// and the storage saw the first write and its deletion
		assertEquals(2, failing.puts().size(), "puts " + failing.puts());
		assertTrue(failing.deletes().contains(failing.puts().get(0)), "deletes " + failing.deletes());
		// and a later copy with a working storage is 201
		later.then().statusCode(201);
	}

	@Test
	@DisplayName("[content-sharing/R8-S24] A read failure in the pre-copy does not fail the lesson copy")
	void aReadErrorOfASourceFileInThePreCopyDoesNotFailTheCopy() {
		assertReadFailureDoesNotFailTheCopy(false);
	}

	@Test
	@DisplayName("[content-sharing/R8-S24] A read failure in the middle of the stream in the pre-copy does not fail the lesson copy")
	void aReadErrorInTheMiddleOfTheStreamInThePreCopyDoesNotFailTheCopy() {
		assertReadFailureDoesNotFailTheCopy(true);
	}

	private void assertReadFailureDoesNotFailTheCopy(boolean midStream) {
		// given a lesson link L1 to a lesson with an image P and an audio file Q
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		UUID part = createPart(teacherA, lesson, "Look", 1);
		MediaRow fileP = image(teacherA, 300, 1);
		MediaRow fileQ = audio(teacherA, 200, 2);
		imageItem(teacherA, part, fileP.id(), 1);
		audioItem(teacherA, part, fileQ.id(), 2);
		String token = insertLessonLink(teacherA, lesson);
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID target = createCourse(teacherB, "Мой английский", "en", "en");
		TestClient clientB = loggedInAs("b@example.com");
		// and a storage whose first open of the bytes of P fails once (or whose stream of P fails after 100 bytes)
		RecordingFailingStorage failing = midStream
				? RecordingFailingStorage.failingFirstReadOf(storage.disk(), fileP.storageKey(), 100)
				: RecordingFailingStorage.failingFirstOpenOf(storage.disk(), fileP.storageKey());
		storage.use(failing);
		int keysBefore = storedKeys().size();

		// when teacher B copies the lesson
		Response response = copyShared(clientB, token, lesson, target);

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
	@DisplayName("[content-sharing/R8-S10] Parallel copies cannot exceed the quota")
	void parallelCopiesCannotExceedTheQuota() throws Exception {
		// given a lesson link to a lesson with one image of 100 bytes
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		UUID part = createPart(teacherA, lesson, "Look", 1);
		imageItem(teacherA, part, image(teacherA, 100, 1).id(), 1);
		String token = insertLessonLink(teacherA, lesson);
		// and a logged-in teacher B whose library holds 4750 bytes (the quota is 5000)
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		image(teacherB, 4750, 2);
		// and a course of the same language pair with room for 6 lessons
		UUID target = createCourse(teacherB, "Мой английский", "en", "en");
		for (int position = 1; position <= 94; position++) {
			createLesson(teacherB, target, "Урок " + position, position);
		}
		TestClient clientB = loggedInAs("b@example.com");
		Set<String> keysBefore = new HashSet<>(storedKeys());

		// when teacher B copies the lesson 6 times in parallel
		List<Callable<Response>> calls = new ArrayList<>();
		for (int i = 0; i < 6; i++) {
			calls.add(() -> copyShared(clientB, token, lesson, target));
		}
		List<Response> responses = Parallel.run(calls);
		long used = usedBytes(teacherB);
		List<String> newKeys = storedKeys().stream().filter(key -> !keysBefore.contains(key)).toList();

		// then exactly 2 responses are 201, the other 4 are 409 MEDIA_QUOTA_EXCEEDED, none is 500
		long created = responses.stream().filter(response -> response.statusCode() == 201).count();
		long refused = responses.stream().filter(response -> response.statusCode() == 409).count();
		assertEquals(2, created, statuses(responses));
		assertEquals(4, refused, statuses(responses));
		for (Response response : responses) {
			assertFalse(response.statusCode() == 500, statuses(responses));
			if (response.statusCode() == 409) {
				assertConflict(response, "MEDIA_QUOTA_EXCEEDED");
			}
		}
		// and usedBytes is 4950
		assertEquals(4950, used);
		// and the storage holds exactly 2 new files
		assertEquals(2, newKeys.size(), "new keys " + newKeys);
	}

	private static String statuses(List<Response> responses) {
		return responses.stream().map(response -> String.valueOf(response.statusCode())).toList().toString();
	}

	@Test
	@DisplayName("[content-sharing/R8-S19] The owner is not blocked while a lesson copy streams file bytes")
	void theOwnerIsNotBlockedWhileALessonCopyStreamsFileBytes() throws Exception {
		// given teacher A with a course with the lesson "Greetings" holding one image file P and a lesson link L1
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		ImageLesson greetings = imageLesson(teacherA, course, "Greetings", 1, 300, Duration.ZERO);
		String token = insertLessonLink(teacherA, greetings.lesson());
		// and a logged-in teacher B with a course of the same language pair
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID target = createCourse(teacherB, "Мой английский", "en", "en");
		TestClient clientB = loggedInAs("b@example.com");
		// and a storage that blocks while it streams the bytes of P
		BlockingPutStorage blocking = new BlockingPutStorage(storage.disk());

		// when teacher B copies "Greetings" with L1, and while the storage is streaming teacher A locks and edits the source course and lesson
		Response response = requestWhileStorageBlocks(blocking,
				() -> copyShared(clientB, token, greetings.lesson(), target),
				() -> ownerEditsWithoutWaiting(course, greetings.lesson(), teacherB));

		// then the edit finished without waiting (it did not throw), and the copy is 201 with the image and its own new file
		assertLessonCreated(response);
		List<MediaRow> copies = rowsOf(teacherB);
		assertEquals(1, copies.size());
		assertNotEquals(greetings.file().id(), copies.get(0).id());
		assertNotEquals(greetings.file().storageKey(), copies.get(0).storageKey());
		assertArrayEquals(storedBytes(greetings.file().storageKey()), storedBytes(copies.get(0).storageKey()));
	}

	@Test
	@DisplayName("[content-sharing/R8-S20] A file removed or added while the pre-copy runs is handled under the locks")
	void aFileRemovedOrAddedWhileThePreCopyRunsIsHandledUnderTheLocks() throws Exception {
		// given teacher A with the lesson "Greetings" holding one image item with file P and a lesson link L1
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		ImageLesson greetings = imageLesson(teacherA, course, "Greetings", 1, 300, Duration.ZERO);
		String token = insertLessonLink(teacherA, greetings.lesson());
		// and a logged-in teacher B with a course of the same language pair
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID target = createCourse(teacherB, "Мой английский", "en", "en");
		TestClient clientB = loggedInAs("b@example.com");
		// and a storage that blocks the first put (the pre-copy of P) until released
		BlockingPutStorage blocking = new BlockingPutStorage(storage.disk());
		MediaRow[] added = new MediaRow[1];
		int keysBefore = storedKeys().size();

		// when teacher B copies "Greetings" with L1, and while the storage is blocked teacher A removes the item that uses P and adds an image item with a new file Q
		Response response = requestWhileStorageBlocks(blocking,
				() -> copyShared(clientB, token, greetings.lesson(), target),
				() -> {
					jdbc.sql("delete from items where id = :item").param("item", greetings.item()).update();
					added[0] = image(teacherA, 200, 2);
					imageItem(teacherA, greetings.part(), added[0].id(), 1);
				});

		// then the response is 201 with a lesson that holds exactly one image item whose file is its own new copy of Q
		assertLessonCreated(response);
		List<MediaRow> copies = rowsOf(teacherB);
		assertEquals(1, copies.size());
		MediaRow copy = copies.get(0);
		assertNotEquals(added[0].id(), copy.id());
		assertNotEquals(added[0].storageKey(), copy.storageKey());
		assertArrayEquals(storedBytes(added[0].storageKey()), storedBytes(copy.storageKey()));
		assertEquals(1, imageItemsUsing(response, copy));
		// and teacher B has no row for P and the storage holds no other key with the bytes of P, and no pre-copied key is left behind
		assertEquals(1, keysWithBytesOf(greetings.file()));
		assertEquals(keysBefore + 2, storedKeys().size(), "keys " + storedKeys());
		// and usedBytes of teacher B is the size of Q
		assertEquals(200, usedBytes(teacherB));
	}

	private long imageItemsUsing(Response response, MediaRow copy) {
		return jdbc.sql("select count(*) from items i join parts p on p.id = i.part_id where p.lesson_id = :lesson"
				+ " and i.payload::text like :media")
				.param("lesson", UUID.fromString(response.path("id")))
				.param("media", "%" + copy.id() + "%")
				.query(Long.class)
				.single();
	}

	@Test
	@DisplayName("[content-sharing/R8-S23] Two parallel copies of one teacher pre-copy at most once at a time")
	void twoParallelCopiesOfOneTeacherPreCopyAtMostOnceAtATime() throws Exception {
		// given teacher A with the lesson "Greetings" holding one image file P and a lesson link L1
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		ImageLesson greetings = imageLesson(teacherA, course, "Greetings", 1, 300, Duration.ZERO);
		String token = insertLessonLink(teacherA, greetings.lesson());
		// and a logged-in teacher B with a course of the same language pair and usedBytes 0
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID target = createCourse(teacherB, "Мой английский", "en", "en");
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

		// when teacher B copies "Greetings" with L1; while the storage is blocked teacher B copies it a second time, and that request finishes; then the storage is released
		Response first = requestWhileStorageBlocks(blocking,
				() -> copyShared(clientB, token, greetings.lesson(), target),
				() -> second[0] = copyShared(clientB, token, greetings.lesson(), target));

		// then both responses are 201 and the storage received exactly two puts
		assertLessonCreated(first);
		assertLessonCreated(second[0]);
		assertEquals(2, blocking.putCount());
		// and the second copy did not pre-copy: its put ran while it held the copier's user row (lock not available, 55P03)
		assertEquals("55P03", secondPutProbe[0]);
		// and no key is left behind, teacher B's stored files are exactly the two copies' files and usedBytes is twice the size of P
		assertEquals(2, rowsOf(teacherB).size());
		assertEquals(keysBefore + 2, storedKeys().size(), "keys " + storedKeys());
		assertEquals(600, usedBytes(teacherB));
	}
}
