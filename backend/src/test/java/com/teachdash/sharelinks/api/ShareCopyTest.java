package com.teachdash.sharelinks.api;

import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

import com.teachdash.items.support.ImagePayloads;
import com.teachdash.items.support.LabelPicturesPayloads;
import com.teachdash.sharelinks.support.ShareCopyApiTest;
import com.teachdash.support.TestClient;

/** content-sharing R7: a signed-in teacher copies a shared lesson into an own course. */
class ShareCopyTest extends ShareCopyApiTest {

	@Test
	@DisplayName("[content-sharing/R7-S1] Teacher B copies an English lesson with image and audio, the bytes are copied")
	void teacherBCopiesAnEnglishLessonWithImageAndAudioTheBytesAreCopied() {
		// given teacher A with the lesson "Greetings" in the course "English B1" with the part "Hello" holding a gap-fill item and an image item
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		MediaRow fileP = image(teacherA, 300, 1);
		MediaRow fileS = audio(teacherA, 500, 2);
		UUID hello = createPart(teacherA, greetings, "Hello", 1);
		createItem(teacherA, hello, "gap-fill", null,
				"{\"segments\":[{\"type\":\"text\",\"text\":\"Hello, \"},{\"type\":\"gap\",\"answers\":[\"ZXQ-answer\"]}]}",
				1, 1);
		captionedImage(teacherA, hello, fileP.id(), "Greeting card", "Welcome", 2);
		// and the part "Listen" with an audio item with a hidden script
		UUID listen = createPart(teacherA, greetings, "Listen", 2);
		UUID audioItem = createItem(teacherA, listen, "audio", null,
				"{\"mediaId\":\"" + fileS.id() + "\",\"script\":\"Hidden script\",\"scriptHidden\":true}", 1, 1);
		link(audioItem, fileS.id());
		// and a lesson link
		String token = insertLessonLink(teacherA, greetings);
		// and a logged-in teacher B with the course "My English" holding one lesson and a library of 1000 bytes
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID myEnglish = createCourse(teacherB, "My English", "en", "en");
		createLesson(teacherB, myEnglish, "Existing", 1);
		image(teacherB, 1000, 3);
		TestClient clientB = loggedInAs("b@example.com");
		Set<UUID> knownB = idsOf(rowsOf(teacherB));
		var originalBefore = readLesson(greetings);
		List<MediaRow> aRowsBefore = rowsOf(teacherA);
		byte[] bytesP = storedBytes(fileP.storageKey());
		byte[] bytesS = storedBytes(fileS.storageKey());
		long linksP = links(fileP.id());
		long linksS = links(fileS.id());

		// when teacher B copies "Greetings" into "My English" with the lesson link
		Response response = copyShared(clientB, token, greetings, myEnglish);

		// then the response is 201 with a new id, the title "Greetings", position 2 and exactly the lesson-create properties
		assertLessonCreated(response);
		UUID copyId = UUID.fromString(response.path("id"));
		assertNotEquals(greetings, copyId);
		response.then().body("title", equalTo("Greetings")).body("position", equalTo(2));
		// and the two new files are owned by teacher B with the same kind, content type, size and SHA-256, and new storage keys
		List<MediaRow> created = newRowsOf(teacherB, knownB);
		assertEquals(2, created.size());
		MediaRow copyP = present(sameContent(created, fileP), "copy of P");
		MediaRow copyS = present(sameContent(created, fileS), "copy of S");
		assertEquals(List.of("image", "image/png", 300L),
				List.of(copyP.kind(), copyP.contentType(), copyP.sizeBytes()));
		assertEquals(List.of("audio", "audio/mpeg", 500L),
				List.of(copyS.kind(), copyS.contentType(), copyS.sizeBytes()));
		assertNotEquals(fileP.storageKey(), copyP.storageKey());
		assertNotEquals(fileS.storageKey(), copyS.storageKey());
		// and the bytes of the new files equal the bytes of P and S
		assertArrayEquals(bytesP, storedBytes(copyP.storageKey()));
		assertArrayEquals(bytesS, storedBytes(copyS.storageKey()));
		// and the copy has the parts and items in order with the same type, title, payload and version 1, the media ids being the new ones
		var copy = readLesson(copyId);
		assertEquals(shapeWithMedia(originalBefore, Map.of(fileP.id(), copyP.id(), fileS.id(), copyS.id())),
				shapeWithMedia(copy, Map.of()));
		// and all ids are new and owned by teacher B
		Set<UUID> shared = new HashSet<>(copy.ids());
		shared.retainAll(originalBefore.ids());
		assertTrue(shared.isEmpty());
		assertEquals(Set.of(teacherB), ownersOf(copy));
		// and the media ids in the image payload, in the audio payload and in the item_media rows are the new ids
		UUID imageCopy = copy.items().get(1).id();
		UUID audioCopy = copy.items().get(2).id();
		assertEquals(Set.of(copyP.id()), payloadIds(copy.items().get(1).payload()));
		assertEquals(Set.of(copyS.id()), payloadIds(copy.items().get(2).payload()));
		assertEquals(Set.of(copyP.id()), itemMediaIds(imageCopy));
		assertEquals(Set.of(copyS.id()), itemMediaIds(audioCopy));
		// and teacher A's lesson, files and rows are unchanged
		assertEquals(originalBefore, readLesson(greetings));
		assertEquals(aRowsBefore, rowsOf(teacherA));
		assertEquals(linksP, links(fileP.id()));
		assertEquals(linksS, links(fileS.id()));
		// and teacher B's usedBytes is 1800
		assertEquals(1800, usedBytes(teacherB));
	}

	@Test
	@DisplayName("[content-sharing/R7-S2] A Russian lesson is copied through a course link, text verbatim")
	void aRussianLessonIsCopiedThroughACourseLinkTextVerbatim() {
		// given teacher A "Ольга Петрова" with the course "Литература 9 класс" with the lessons "Сказуемое" and "Басни Крылова: «Ворона и лисица»?"
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID literature = createCourse(teacherA, "Литература 9 класс", "ru", null);
		createLesson(teacherA, literature, "Сказуемое", 1);
		String fablesTitle = "Басни Крылова: «Ворона и лисица»?";
		UUID fables = createLesson(teacherA, literature, fablesTitle, 2);
		// and a part "Разминка" with a free-text item with Russian text and a picture item with a Russian title and the file P
		UUID warmUp = createPart(teacherA, fables, "Разминка", 1);
		createItem(teacherA, warmUp, "free-text", null,
				"{\"prompt\":\"Прочитайте басню «Ворона и лисица» и ответьте: кто хитрее?\"}", 1, 1);
		MediaRow fileP = image(teacherA, 200, 4);
		captionedImage(teacherA, warmUp, fileP.id(), "Ворона на ёлке", "Картина к басне", 2);
		String token = insertCourseLink(teacherA, literature);
		// and teacher B with the course "Мой русский" with two lessons
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID mine = createCourse(teacherB, "Мой русский", "ru", null);
		createLesson(teacherB, mine, "Урок первый", 1);
		createLesson(teacherB, mine, "Урок второй", 2);
		TestClient clientB = loggedInAs("b@example.com");
		var originalBefore = readLesson(fables);

		// when teacher B copies the fables lesson into "Мой русский" with the course link
		Response response = copyShared(clientB, token, fables, mine);

		// then the response is 201 with exactly that title and position 3
		assertLessonCreated(response);
		response.then().body("title", equalTo(fablesTitle)).body("position", equalTo(3));
		UUID copyId = UUID.fromString(response.path("id"));
		// and the copy has the part, the Russian item title and payload byte for byte, and the picture item refers to a new file of teacher B with the bytes of P
		var copy = readLesson(copyId);
		MediaRow copyP = present(sameContent(rowsOf(teacherB), fileP), "copy of P");
		assertEquals(shapeWithMedia(originalBefore, Map.of(fileP.id(), copyP.id())), shapeWithMedia(copy, Map.of()));
		assertEquals(Set.of(copyP.id()), itemMediaIds(copy.items().get(1).id()));
		assertArrayEquals(storedBytes(fileP.storageKey()), storedBytes(copyP.storageKey()));
		// and the lessons of "Мой русский" are at positions 1, 2, 3 without gaps, and "Сказуемое" was not copied
		assertEquals(List.of(1, 2, 3), lessonPositions(mine));
		assertEquals(3, countLessons(mine));
		assertEquals(0, jdbc.sql("select count(*) from lessons where course_id = :course and title = 'Сказуемое'")
				.param("course", mine).query(Long.class).single());
	}

	@Test
	@DisplayName("[content-sharing/R7-S3] A file used by several items is copied once, and every media id of the payload is rewritten")
	void aFileUsedByAnyItemsIsCopiedOnceAndEveryMediaIdOfThePayloadIsRewritten() {
		// given teacher A with a lesson link to a lesson whose image item uses the image file P (200 bytes)
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Pictures", 1);
		UUID part = createPart(teacherA, lesson, "Look", 1);
		MediaRow fileP = image(teacherA, 200, 5);
		MediaRow fileQ = image(teacherA, 100, 6);
		MediaRow fileS = audio(teacherA, 50, 7);
		imageItem(teacherA, part, fileP.id(), 1);
		// and a label-pictures item with three labelled pictures, two with the file Q and one with P
		UUID labels = createItem(teacherA, part, "label-pictures",
				LabelPicturesPayloads.json(LabelPicturesPayloads.pick(
						LabelPicturesPayloads.picture(fileQ.id(), "cat"),
						LabelPicturesPayloads.picture(fileQ.id(), "kitten"),
						LabelPicturesPayloads.picture(fileP.id(), "dog"))),
				2);
		link(labels, fileQ.id());
		link(labels, fileP.id());
		// and an audio item with the audio file S (50 bytes)
		audioItem(teacherA, part, fileS.id(), 3);
		String token = insertLessonLink(teacherA, lesson);
		// and a logged-in teacher B with an empty library and a course of the same language pair
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID target = createCourse(teacherB, "My English", "en", "en");
		TestClient clientB = loggedInAs("b@example.com");
		var originalBefore = readLesson(lesson);
		Set<UUID> teacherAFiles = Set.of(fileP.id(), fileQ.id(), fileS.id());

		// when teacher B copies the lesson into that course
		Response response = copyShared(clientB, token, lesson, target);

		// then the response is 201
		assertLessonCreated(response);
		var copy = readLesson(UUID.fromString(response.path("id")));
		// and exactly three new files exist for teacher B (copies of P, Q and S), usedBytes 350
		List<MediaRow> created = rowsOf(teacherB);
		assertEquals(3, created.size());
		MediaRow copyP = present(sameContent(created, fileP), "copy of P");
		MediaRow copyQ = present(sameContent(created, fileQ), "copy of Q");
		MediaRow copyS = present(sameContent(created, fileS), "copy of S");
		assertEquals(350, usedBytes(teacherB));
		// and the media ids in the payloads are the ids of those three files only, the three pictures pointing to the copies of Q, Q and P
		JsonNode labelsPayload = copy.items().get(1).payload();
		assertEquals(copyQ.id().toString(), labelsPayload.get("pictures").get(0).get("mediaId").asString());
		assertEquals(copyQ.id().toString(), labelsPayload.get("pictures").get(1).get("mediaId").asString());
		assertEquals(copyP.id().toString(), labelsPayload.get("pictures").get(2).get("mediaId").asString());
		assertEquals(Set.of(copyP.id()), payloadIds(copy.items().get(0).payload()));
		assertEquals(Set.of(copyS.id()), payloadIds(copy.items().get(2).payload()));
		Set<UUID> allPayloadIds = new HashSet<>();
		copy.items().forEach(item -> allPayloadIds.addAll(payloadIds(item.payload())));
		assertEquals(Set.of(copyP.id(), copyQ.id(), copyS.id()), allPayloadIds);
		// and none is an id of teacher A
		allPayloadIds.forEach(id -> assertFalse(teacherAFiles.contains(id)));
		// and the item_media rows of the copy items point to those three files
		assertEquals(Set.of(copyP.id()), itemMediaIds(copy.items().get(0).id()));
		assertEquals(Set.of(copyQ.id(), copyP.id()), itemMediaIds(copy.items().get(1).id()));
		assertEquals(Set.of(copyS.id()), itemMediaIds(copy.items().get(2).id()));
		assertEquals(originalBefore, readLesson(lesson));
	}

	@Test
	@DisplayName("[content-sharing/R7-S4] No student data is copied or readable through the link")
	void noStudentDataIsCopiedOrReadableThroughTheLink() {
		// given teacher A with the course "English B1" assigned to the students "Анна Иванова" and "Borys" with the lesson "Greetings" open for both
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, course, "Greetings", 1);
		UUID part = createPart(teacherA, greetings, "Hello", 1);
		UUID freeText = createItem(teacherA, part, "free-text", null, "{\"prompt\":\"Say hello.\"}", 1, 1);
		MediaRow fileP = image(teacherA, 100, 8);
		imageItem(teacherA, part, fileP.id(), 2);
		UUID anna = assignedStudent(teacherA, course, "Анна Иванова", "anna@example.com");
		UUID borys = assignedStudent(teacherA, course, "Borys", "borys@example.com");
		openLesson(course, anna, greetings);
		openLesson(course, borys, greetings);
		// and stored answers and results of both, an answer file of "Borys" in A's library
		createAnswer(anna, freeText);
		createAnswer(borys, freeText);
		com.teachdash.media.support.AnswerFiles.Row answerFile = answerFiles().create(borys, teacherA, bytes(80, 9));
		String token = insertLessonLink(teacherA, greetings);
		// and a logged-in teacher B with a course of the same language pair
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID target = createCourse(teacherB, "My English", "en", "en");
		TestClient clientB = loggedInAs("b@example.com");
		long accessBefore = countRows("lesson_access");
		long answersBefore = countRows("answers");
		long answerMediaBefore = countRows("answer_media");
		var answerBefore = jdbc.sql("select count(*) from media_files where id = :id")
				.param("id", answerFile.id()).query(Long.class).single();

		// when teacher B copies "Greetings" and reads the copy
		Response response = copyShared(clientB, token, greetings, target);
		UUID copyId = response.statusCode() == 201 ? UUID.fromString(response.path("id")) : UUID.randomUUID();
		Response parts = clientB.get(lessonsPath(target) + "/" + copyId + "/parts");
		var copy = readLesson(copyId);
		Response items = clientB
				.get(lessonsPath(target) + "/" + copyId + "/parts/" + copy.firstPartIdOrRandom() + "/items");

		// then the response is 201
		assertLessonCreated(response);
		// and its body and the read of the copy contain no student name, id, email, answer, result or assignment
		for (Response read : List.of(response, parts, items)) {
			assertNoText(read, "Анна Иванова", "Borys", "anna@example.com", "borys@example.com", anna.toString(),
					borys.toString(), "My day", "unchecked", "assignment");
		}
		// and the copy has no lesson_access row, no answer and no answer file
		assertEquals(0, accessRows(copyId));
		assertEquals(0, answersOfLesson(copyId));
		assertEquals(0,
				jdbc.sql("select count(*) from media_files where teacher_id = :teacher and student_id is not null")
						.param("teacher", teacherB).query(Long.class).single());
		// and teacher B's library holds no file with a student, and no new file has the SHA-256 of the answer file
		assertEquals(0, rowsOf(teacherB).stream().filter(row -> row.sha256().equals(answerFile.sha256())).count());
		// and A's answers, results, access rows and answer file are unchanged
		assertEquals(accessBefore, countRows("lesson_access"));
		assertEquals(answersBefore, countRows("answers"));
		assertEquals(answerMediaBefore, countRows("answer_media"));
		assertEquals(1, answerBefore);
		assertTrue(bytesExist(answerFile.storageKey()));
	}

	@Test
	@DisplayName("[content-sharing/R7-S5] The copy and its files survive every change of the original and of the link")
	void theCopyAndItsFilesSurviveEveryChangeOfTheOriginalAndOfTheLink() {
		// given teacher A with a lesson "Greetings" with an image item (file P, created longer ago than the cleanup grace) and a lesson link
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID courseA = createCourse(teacherA, "English B1", "en", "en");
		ImageLesson original = imageLesson(teacherA, courseA, "Greetings", 1, 100, GRACE.plusDays(1));
		String token = insertLessonLink(teacherA, original.lesson());
		// and teacher B with the course "My English" and a student Mila of teacher B assigned to it
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID courseB = createCourse(teacherB, "My English", "en", "en");
		UUID mila = assignedStudent(teacherB, courseB, "Mila", "mila@example.com");
		TestClient clientA = loggedInAs("a@example.com");
		TestClient clientB = loggedInAs("b@example.com");
		TestClient clientMila = loggedInAs("mila@example.com");
		byte[] bytesP = storedBytes(original.file().storageKey());

		// when teacher B copies "Greetings" and the copy is opened for Mila
		Response copied = copyShared(clientB, token, original.lesson(), courseB);
		UUID copyId = copiedId(copied);
		if (lessonExists(copyId)) {
			openLesson(courseB, mila, copyId);
		}
		var copyBefore = readLesson(copyId);
		List<MediaRow> copiedFiles = rowsOf(teacherB);
		UUID copyFile = copiedFiles.isEmpty() ? UUID.randomUUID() : copiedFiles.get(0).id();
		String copyKey = copiedFiles.isEmpty() ? "none" : copiedFiles.get(0).storageKey();
		// and teacher A renames "Greetings", edits its item, regenerates then disables the link, deletes the lesson
		Response rename = clientA.patch(lessonPath(courseA, original.lesson()), Map.of("title", "Hello"));
		Response edit = clientA.patch(
				lessonPath(courseA, original.lesson()) + "/parts/" + original.part() + "/items/" + original.item(),
				Map.of("version", 1, "payload", ImagePayloads.withCaption(original.file().id(), "Changed")));
		Response regenerated = clientA.post(lessonLinkPath(courseA, original.lesson()));
		Response disabled = clientA.delete(lessonLinkPath(courseA, original.lesson()));
		Response deletion = clientA.delete(lessonPath(courseA, original.lesson()));
		// and the clock passes the grace period and media cleanup runs, and then Mila requests the copy's file
		advance(GRACE.plusDays(1));
		cleanup.run();
		Response read = clientMila.get("/api/media/" + copyFile);

		// then the copy was created
		copied.then().statusCode(201);
		rename.then().statusCode(200);
		edit.then().statusCode(200);
		regenerated.then().statusCode(200);
		disabled.then().statusCode(204);
		deletion.then().statusCode(204);
		// and the copy keeps its title, parts, items and payload
		assertEquals("Greetings", copyBefore.title());
		assertEquals(copyBefore, readLesson(copyId));
		// and file P' is still stored and linked
		assertEquals(1, copiedFiles.size());
		assertTrue(rowExists(copyFile));
		assertTrue(bytesExist(copyKey));
		assertEquals(1, links(copyFile));
		// and Mila's request is 200 with the bytes of P
		assertEquals(200, read.statusCode());
		assertArrayEquals(bytesP, read.asByteArray());
		// and teacher A's file P is removed by the cleanup while P' stays
		assertFalse(rowExists(original.file().id()));
		assertFalse(bytesExist(original.file().storageKey()));
		assertTrue(rowExists(copyFile));
	}

	@Test
	@DisplayName("[content-sharing/R7-S6] A lesson with no media needs no quota room")
	void aLessonWithNoMediaNeedsNoQuotaRoom() {
		// given a lesson link to a lesson with one part and a free-text item and no media
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		UUID part = createPart(teacherA, lesson, "Hello", 1);
		createItem(teacherA, part, "free-text", null, "{\"prompt\":\"Say hello.\"}", 1, 1);
		String token = insertLessonLink(teacherA, lesson);
		// and a logged-in teacher B whose library already holds the whole quota (5000 bytes) and a course of the same language pair
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID target = createCourse(teacherB, "My English", "en", "en");
		image(teacherB, 5000, 10);
		TestClient clientB = loggedInAs("b@example.com");
		List<String> keysBefore = storedKeys();
		long rowsBefore = countRows("media_files");

		// when teacher B copies the lesson
		Response response = copyShared(clientB, token, lesson, target);

		// then the response is 201 with the part and the item
		assertLessonCreated(response);
		var copy = readLesson(UUID.fromString(response.path("id")));
		assertEquals(1, copy.parts().size());
		assertEquals(1, copy.items().size());
		// and no file is stored, and usedBytes is still 5000
		assertEquals(keysBefore, storedKeys());
		assertEquals(rowsBefore, countRows("media_files"));
		assertEquals(5000, usedBytes(teacherB));
	}

	@Test
	@DisplayName("[content-sharing/R7-S7] Reaching the quota exactly is accepted")
	void reachingTheQuotaExactlyIsAccepted() {
		// given a lesson link to a lesson with the image file P of 100 bytes
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		ImageLesson shared = imageLesson(teacherA, course, "Greetings", 1, 100, java.time.Duration.ZERO);
		String token = insertLessonLink(teacherA, shared.lesson());
		// and a logged-in teacher B whose library holds 4900 bytes (the quota is 5000)
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID target = createCourse(teacherB, "My English", "en", "en");
		image(teacherB, 4900, 11);
		TestClient clientB = loggedInAs("b@example.com");
		Set<UUID> knownB = idsOf(rowsOf(teacherB));

		// when teacher B copies the lesson
		Response response = copyShared(clientB, token, shared.lesson(), target);

		// then the response is 201
		assertLessonCreated(response);
		// and the new file is stored, and usedBytes is exactly 5000
		List<MediaRow> created = newRowsOf(teacherB, knownB);
		assertEquals(1, created.size());
		assertTrue(bytesExist(created.get(0).storageKey()));
		assertEquals(5000, usedBytes(teacherB));
	}

	@Test
	@DisplayName("[content-sharing/R7-S8] The owner copies their own shared lesson")
	void theOwnerCopiesTheirOwnSharedLesson() {
		// given teacher A with the lesson "Басни Крылова" in the course "Литература 9 класс" with an image item (file P, 100 bytes), a lesson link, and a library of 100 bytes
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID course = createCourse(teacherA, "Литература 9 класс", "ru", null);
		ImageLesson fables = imageLesson(teacherA, course, "Басни Крылова", 1, 100, java.time.Duration.ZERO);
		String token = insertLessonLink(teacherA, fables.lesson());
		TestClient clientA = loggedInAs("a@example.com");
		Set<UUID> knownA = idsOf(rowsOf(teacherA));

		// when teacher A copies the lesson into the same course with the link
		Response response = copyShared(clientA, token, fables.lesson(), course);

		// then the response is 201 with the title "Басни Крылова" and position 2
		assertLessonCreated(response);
		response.then().body("title", equalTo("Басни Крылова")).body("position", equalTo(2));
		// and the copy refers to a new file of teacher A with the bytes of P (not the file P)
		var copy = readLesson(UUID.fromString(response.path("id")));
		List<MediaRow> created = newRowsOf(teacherA, knownA);
		assertEquals(1, created.size());
		MediaRow copyP = created.get(0);
		assertNotEquals(fables.file().id(), copyP.id());
		assertEquals(Set.of(copyP.id()), payloadIds(copy.items().get(0).payload()));
		assertEquals(Set.of(copyP.id()), itemMediaIds(copy.items().get(0).id()));
		assertArrayEquals(storedBytes(fables.file().storageKey()), storedBytes(copyP.storageKey()));
		// and usedBytes is 200
		assertEquals(200, usedBytes(teacherA));
	}

	@Test
	@DisplayName("[content-sharing/R7-S9] Changes and deletion of the copy do not touch the original")
	void changesAndDeletionOfTheCopyDoNotTouchTheOriginal() {
		// given teacher A with a lesson "Greetings" with an image item (file P) and a lesson link
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID courseA = createCourse(teacherA, "English B1", "en", "en");
		ImageLesson original = imageLesson(teacherA, courseA, "Greetings", 1, 100, java.time.Duration.ZERO);
		String token = insertLessonLink(teacherA, original.lesson());
		// and teacher B with the course "My English"
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID courseB = createCourse(teacherB, "My English", "en", "en");
		TestClient clientA = loggedInAs("a@example.com");
		TestClient clientB = loggedInAs("b@example.com");
		var originalBefore = readLesson(original.lesson());
		List<MediaRow> aRowsBefore = rowsOf(teacherA);
		byte[] bytesP = storedBytes(original.file().storageKey());
		long linksP = links(original.file().id());

		// when teacher B copies "Greetings" into the course
		Response copied = copyShared(clientB, token, original.lesson(), courseB);
		UUID copyId = copiedId(copied);
		var copyBefore = readLesson(copyId);
		List<MediaRow> copiedFiles = rowsOf(teacherB);
		UUID copyFile = copiedFiles.isEmpty() ? UUID.randomUUID() : copiedFiles.get(0).id();
		// and renames the copy, edits its item and then deletes the copy
		Response rename = clientB.patch(lessonPath(courseB, copyId), Map.of("title", "Hi"));
		Response edit = clientB.patch(
				lessonPath(courseB, copyId) + "/parts/" + copyBefore.firstPartIdOrRandom() + "/items/"
						+ copyBefore.firstItemIdOrRandom(),
				Map.of("version", 1, "payload", ImagePayloads.withCaption(copyFile, "Changed")));
		Response deletion = clientB.delete(lessonPath(courseB, copyId));
		// and then teacher A previews the link
		Response preview = clientA.post("/api/teacher/share/preview", Map.of("token", token));

		// then the copy was created, renamed, edited and deleted
		copied.then().statusCode(201);
		rename.then().statusCode(200);
		edit.then().statusCode(200);
		deletion.then().statusCode(204);
		// and teacher A's lesson keeps its title, parts, item and payload
		assertEquals(originalBefore, readLesson(original.lesson()));
		// and file P is still stored, linked and readable by teacher A
		assertTrue(rowExists(original.file().id()));
		assertTrue(bytesExist(original.file().storageKey()));
		assertEquals(linksP, links(original.file().id()));
		Response read = clientA.get("/api/media/" + original.file().id());
		assertEquals(200, read.statusCode());
		assertArrayEquals(bytesP, read.asByteArray());
		// and the link still works (the preview is 200)
		assertEquals(200, preview.statusCode());
		// and no row or file of teacher A changed
		assertEquals(aRowsBefore, rowsOf(teacherA));
	}
}
