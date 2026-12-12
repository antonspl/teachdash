package com.teachdash.sharelinks.api;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.nullValue;
import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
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
import com.teachdash.sharelinks.support.ShareCopyCourseApiTest;
import com.teachdash.support.TestClient;

/** content-sharing R9: a signed-in teacher copies a shared course as a new own course. */
class ShareCopyCourseTest extends ShareCopyCourseApiTest {

	@Test
	@DisplayName("[content-sharing/R9-S1] Teacher B copies an English course with two lessons, image and audio, the bytes are copied")
	void teacherBCopiesAnEnglishCourseWithTwoLessonsImageAndAudioTheBytesAreCopied() {
		// given teacher A with the course "English B1" (en, en) with the lesson "Greetings" holding a gap-fill item and an image item
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		MediaRow fileP = image(teacherA, 300, 1);
		MediaRow fileS = audio(teacherA, 500, 2);
		UUID hello = createPart(teacherA, greetings, "Hello", 1);
		createItem(teacherA, hello, "gap-fill", null,
				"{\"segments\":[{\"type\":\"text\",\"text\":\"Hello, \"},{\"type\":\"gap\",\"answers\":[\"ZXQ-answer\"]}]}",
				1, 3);
		captionedImage(teacherA, hello, fileP.id(), "Greeting card", "Welcome", 2);
		// and the lesson "Food" with the part "Listen" holding an audio item with a hidden script
		UUID food = createLesson(teacherA, english, "Food", 2);
		UUID listen = createPart(teacherA, food, "Listen", 1);
		UUID audioItem = createItem(teacherA, listen, "audio", null,
				"{\"mediaId\":\"" + fileS.id() + "\",\"script\":\"Hidden script\",\"scriptHidden\":true}", 1, 1);
		link(audioItem, fileS.id());
		// and a course link
		String token = insertCourseLink(teacherA, english);
		// and a logged-in teacher B with a library of 1000 bytes and one other course
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		createCourse(teacherB, "My Russian", "ru", null);
		image(teacherB, 1000, 3);
		TestClient clientB = loggedInAs("b@example.com");
		Set<UUID> knownB = idsOf(rowsOf(teacherB));
		List<LessonContent> originalsBefore = lessonsOf(english);
		var courseBefore = snapshot(english);
		List<MediaRow> aRowsBefore = rowsOf(teacherA);
		byte[] bytesP = storedBytes(fileP.storageKey());
		byte[] bytesS = storedBytes(fileS.storageKey());
		long linksP = links(fileP.id());
		long linksS = links(fileS.id());

		// when teacher B copies the course with the course link and the title "My English"
		Response response = copyCourse(clientB, token, "My English");

		// then the response is 201 with a new id, the title, the languages and exactly the properties of the course-create body
		assertCourseCreated(response);
		UUID copyCourse = UUID.fromString(response.path("id"));
		assertNotEquals(english, copyCourse);
		response.then()
				.body("title", equalTo("My English"))
				.body("instructionLanguage", equalTo("en"))
				.body("targetLanguage", equalTo("en"));
		// and the new course is owned by teacher B
		assertEquals(teacherB, readCourse(copyCourse).teacherId());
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
		// and the lessons are at positions 1 and 2 with their parts and items in order, the same type, title, payload and version 1, all ids new
		assertCopiedLessons(copyCourse, originalsBefore, Map.of(fileP.id(), copyP.id(), fileS.id(), copyS.id()),
				teacherB);
		// and the media ids in the payloads and the item_media rows of the copy are the new ids
		List<LessonContent> copies = lessonsOf(copyCourse);
		assertEquals(Set.of(copyP.id()), payloadIds(copies.get(0).items().get(1).payload()));
		assertEquals(Set.of(copyS.id()), payloadIds(copies.get(1).items().get(0).payload()));
		assertEquals(Set.of(copyP.id()), itemMediaIds(copies.get(0).items().get(1).id()));
		assertEquals(Set.of(copyS.id()), itemMediaIds(copies.get(1).items().get(0).id()));
		// and teacher A's course, lessons, files and rows are unchanged
		assertEquals(courseBefore, snapshot(english));
		assertEquals(aRowsBefore, rowsOf(teacherA));
		assertEquals(linksP, links(fileP.id()));
		assertEquals(linksS, links(fileS.id()));
		// and teacher B's usedBytes is 1800
		assertEquals(1800, usedBytes(teacherB));
	}

	@Test
	@DisplayName("[content-sharing/R9-S2] A Russian course without a target language is copied through a course link, text verbatim")
	void aRussianCourseWithoutATargetLanguageIsCopiedThroughACourseLinkTextVerbatim() {
		// given teacher A "Ольга Петрова" with the course "Литература 9 класс" (ru, no target) with the lessons "Сказуемое" and "Басни Крылова: «Ворона и лисица»?"
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID literature = createCourse(teacherA, "Литература 9 класс", "ru", null);
		createLesson(teacherA, literature, "Сказуемое", 1);
		UUID fables = createLesson(teacherA, literature, "Басни Крылова: «Ворона и лисица»?", 2);
		// and a part "Разминка" with a free-text item with Russian text and a picture item with a Russian title and the file P
		UUID warmUp = createPart(teacherA, fables, "Разминка", 1);
		createItem(teacherA, warmUp, "free-text", null,
				"{\"prompt\":\"Прочитайте басню «Ворона и лисица» и ответьте: кто хитрее?\"}", 1, 2);
		MediaRow fileP = image(teacherA, 200, 4);
		captionedImage(teacherA, warmUp, fileP.id(), "Ворона на ёлке", "Картина к басне", 2);
		// and a course link
		String token = insertCourseLink(teacherA, literature);
		// and a logged-in teacher B with a course "Мой русский"
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID mine = createCourse(teacherB, "Мой русский", "ru", null);
		createLesson(teacherB, mine, "Урок первый", 1);
		TestClient clientB = loggedInAs("b@example.com");
		List<LessonContent> originalsBefore = lessonsOf(literature);
		var mineBefore = snapshot(mine);

		// when teacher B copies the course with the title "Литература: копия"
		Response response = copyCourse(clientB, token, "Литература: копия");

		// then the response is 201 with exactly that title, instructionLanguage "ru" and targetLanguage null
		assertCourseCreated(response);
		response.then()
				.body("title", equalTo("Литература: копия"))
				.body("instructionLanguage", equalTo("ru"))
				.body("targetLanguage", nullValue());
		UUID copyCourse = UUID.fromString(response.path("id"));
		// and the new course has the two lessons at positions 1 and 2 with their titles, the part, the item title and payload byte for byte
		MediaRow copyP = present(sameContent(rowsOf(teacherB), fileP), "copy of P");
		assertCopiedLessons(copyCourse, originalsBefore, Map.of(fileP.id(), copyP.id()), teacherB);
		assertEquals(List.of(1, 2), lessonPositions(copyCourse));
		// and its picture item refers to a new file of teacher B with the bytes of P
		LessonContent copiedFables = lessonsOf(copyCourse).get(1);
		assertEquals(Set.of(copyP.id()), itemMediaIds(copiedFables.items().get(1).id()));
		assertArrayEquals(storedBytes(fileP.storageKey()), storedBytes(copyP.storageKey()));
		// and "Мой русский" is unchanged
		assertEquals(mineBefore, snapshot(mine));
	}

	@Test
	@DisplayName("[content-sharing/R9-S3] A file used in several lessons is copied once, and every media id is rewritten")
	void aFileUsedInSeveralLessonsIsCopiedOnceAndEveryMediaIdIsRewritten() {
		// given teacher A with a course link to a course with the lesson "One" (an image item with the image file P, 200 bytes, and an audio item with the file S, 50 bytes)
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		MediaRow fileP = image(teacherA, 200, 5);
		MediaRow fileQ = image(teacherA, 100, 6);
		MediaRow fileS = audio(teacherA, 50, 7);
		UUID one = createLesson(teacherA, course, "One", 1);
		UUID onePart = createPart(teacherA, one, "Look", 1);
		imageItem(teacherA, onePart, fileP.id(), 1);
		audioItem(teacherA, onePart, fileS.id(), 2);
		// and the lesson "Two" (a label-pictures item with three labelled pictures, two with the file Q, 100 bytes, and one with P)
		UUID two = createLesson(teacherA, course, "Two", 2);
		UUID twoPart = createPart(teacherA, two, "Label", 1);
		UUID labels = createItem(teacherA, twoPart, "label-pictures",
				LabelPicturesPayloads.json(LabelPicturesPayloads.pick(
						LabelPicturesPayloads.picture(fileQ.id(), "cat"),
						LabelPicturesPayloads.picture(fileQ.id(), "kitten"),
						LabelPicturesPayloads.picture(fileP.id(), "dog"))),
				1);
		link(labels, fileQ.id());
		link(labels, fileP.id());
		String token = insertCourseLink(teacherA, course);
		// and a logged-in teacher B with an empty library
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		TestClient clientB = loggedInAs("b@example.com");
		Set<UUID> teacherAFiles = Set.of(fileP.id(), fileQ.id(), fileS.id());

		// when teacher B copies the course with the title "Copy of Two Lessons"
		Response response = copyCourse(clientB, token, "Copy of Two Lessons");

		// then the response is 201
		assertCourseCreated(response);
		UUID copyCourse = UUID.fromString(response.path("id"));
		List<LessonContent> copies = lessonsOf(copyCourse);
		// and exactly three new files exist for teacher B (copies of P, Q and S), usedBytes 350
		List<MediaRow> created = rowsOf(teacherB);
		assertEquals(3, created.size());
		MediaRow copyP = present(sameContent(created, fileP), "copy of P");
		MediaRow copyQ = present(sameContent(created, fileQ), "copy of Q");
		MediaRow copyS = present(sameContent(created, fileS), "copy of S");
		assertEquals(350, usedBytes(teacherB));
		// and the media ids in the payloads of the copied image, audio and label-pictures items are the ids of those three files only
		assertEquals(2, copies.size());
		JsonNode labelsPayload = copies.get(1).items().get(0).payload();
		assertEquals(copyQ.id().toString(), labelsPayload.get("pictures").get(0).get("mediaId").asString());
		assertEquals(copyQ.id().toString(), labelsPayload.get("pictures").get(1).get("mediaId").asString());
		assertEquals(copyP.id().toString(), labelsPayload.get("pictures").get(2).get("mediaId").asString());
		assertEquals(Set.of(copyP.id()), payloadIds(copies.get(0).items().get(0).payload()));
		assertEquals(Set.of(copyS.id()), payloadIds(copies.get(0).items().get(1).payload()));
		Set<UUID> allPayloadIds = new HashSet<>();
		copies.forEach(lesson -> lesson.items().forEach(item -> allPayloadIds.addAll(payloadIds(item.payload()))));
		assertEquals(Set.of(copyP.id(), copyQ.id(), copyS.id()), allPayloadIds);
		// and none is an id of teacher A
		allPayloadIds.forEach(id -> assertFalse(teacherAFiles.contains(id)));
		// and the item_media rows of the copied items point to those three files
		assertEquals(Set.of(copyP.id()), itemMediaIds(copies.get(0).items().get(0).id()));
		assertEquals(Set.of(copyS.id()), itemMediaIds(copies.get(0).items().get(1).id()));
		assertEquals(Set.of(copyQ.id(), copyP.id()), itemMediaIds(copies.get(1).items().get(0).id()));
	}

	@Test
	@DisplayName("[content-sharing/R9-S4] Nothing of the course level is copied or readable through the link")
	void nothingOfTheCourseLevelIsCopiedOrReadableThroughTheLink() {
		// given teacher A with the course "English B1" assigned to the students "Анна Иванова" and "Borys", with the lesson "Greetings" open for both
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
		// and stored answers and results of both, an answer file of "Borys" in A's library, a course link and a lesson link
		createAnswer(anna, freeText);
		createAnswer(borys, freeText);
		com.teachdash.media.support.AnswerFiles.Row answerFile = answerFiles().create(borys, teacherA, bytes(80, 9));
		String token = insertCourseLink(teacherA, course);
		insertLessonLink(teacherA, greetings);
		// and a logged-in teacher B
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		TestClient clientB = loggedInAs("b@example.com");
		long accessBefore = countRows("lesson_access");
		long answersBefore = countRows("answers");
		long answerMediaBefore = countRows("answer_media");
		long assignmentsBefore = countRows("course_assignments");
		long linksBefore = countRows("share_links");
		long teacherStudentsBefore = countRows("teacher_students");

		// when teacher B copies the course with the title "English copy" and reads the new course and its lessons
		Response response = copyCourse(clientB, token, "English copy");
		UUID copyCourse = copiedCourseId(response);
		Response courseRead = clientB.get(coursePath(copyCourse));
		Response lessonsRead = clientB.get(lessonsPath(copyCourse));

		// then the response is 201
		assertCourseCreated(response);
		// and its body and the two reads contain no student name, id, email, answer, result or assignment
		for (Response read : List.of(response, courseRead, lessonsRead)) {
			assertNoText(read, "Анна Иванова", "Borys", "anna@example.com", "borys@example.com", anna.toString(),
					borys.toString(), "My day", "unchecked", "assignment");
		}
		// and the new course has no course_assignments row
		assertEquals(0, countRows("course_assignments") - assignmentsBefore);
		assertEquals(0, jdbc.sql("select count(*) from course_assignments where course_id = :course")
				.param("course", copyCourse).query(Long.class).single());
		// and its lessons have no lesson_access row, no answer, no answer file and no share_links row
		for (UUID lesson : lessonIdsOf(copyCourse)) {
			assertEquals(0, accessRows(lesson));
			assertEquals(0, answersOfLesson(lesson));
		}
		assertEquals(1, lessonIdsOf(copyCourse).size());
		assertEquals(linksBefore, countRows("share_links"));
		assertEquals(0, jdbc.sql("select count(*) from share_links where course_id = :course")
				.param("course", copyCourse).query(Long.class).single());
		// and teacher B's library holds no file with a student, and no new file has the SHA-256 of the answer file
		assertEquals(0,
				jdbc.sql("select count(*) from media_files where teacher_id = :teacher and student_id is not null")
						.param("teacher", teacherB).query(Long.class).single());
		assertEquals(0, rowsOf(teacherB).stream().filter(row -> row.sha256().equals(answerFile.sha256())).count());
		// and teacher A's assignments, access rows, answers, results, answer file and links are unchanged
		assertEquals(accessBefore, countRows("lesson_access"));
		assertEquals(answersBefore, countRows("answers"));
		assertEquals(answerMediaBefore, countRows("answer_media"));
		assertEquals(assignmentsBefore, countRows("course_assignments"));
		assertEquals(teacherStudentsBefore, countRows("teacher_students"));
		assertTrue(bytesExist(answerFile.storageKey()));
	}

	@Test
	@DisplayName("[content-sharing/R9-S5] Renaming, editing and unlinking the original does not change the copy")
	void renamingEditingAndUnlinkingTheOriginalDoesNotChangeTheCopy() {
		// given teacher A with the course "English B1" with the lesson "Greetings" with an image item (file P) and a course link
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID courseA = createCourse(teacherA, "English B1", "en", "en");
		ImageLesson original = imageLesson(teacherA, courseA, "Greetings", 1, 100, Duration.ZERO);
		String token = insertCourseLink(teacherA, courseA);
		// and a logged-in teacher B
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		TestClient clientA = loggedInAs("a@example.com");
		TestClient clientB = loggedInAs("b@example.com");
		// and teacher B's copy "My English" of it, with a snapshot S0 of the copy
		Response copied = copyCourse(clientB, token, "My English");
		UUID copyCourse = copiedCourseId(copied);
		var s0 = snapshot(copyCourse);

		// when teacher A renames the course and "Greetings", edits the item, regenerates the course link and then disables it
		Response renameCourse = clientA.patch(coursePath(courseA), Map.of("title", "English B2"));
		Response renameLesson = clientA.patch(lessonPath(courseA, original.lesson()), Map.of("title", "Hello"));
		Response edit = clientA.patch(
				lessonPath(courseA, original.lesson()) + "/parts/" + original.part() + "/items/" + original.item(),
				Map.of("version", 1, "payload", ImagePayloads.withCaption(original.file().id(), "Changed")));
		Response regenerated = clientA.post(courseLinkPath(courseA));
		Response disabled = clientA.delete(courseLinkPath(courseA));

		// then the copy was created, with the file P' owned by teacher B
		assertCourseCreated(copied);
		assertEquals(1, rowsOf(teacherB).size());
		assertEquals(1, s0.files().size());
		// and A's changes were accepted
		renameCourse.then().statusCode(200);
		renameLesson.then().statusCode(200);
		edit.then().statusCode(200);
		regenerated.then().statusCode(200);
		disabled.then().statusCode(204);
		// and a new snapshot of the copy is equal to S0
		assertEquals(s0, snapshot(copyCourse));
	}

	@Test
	@DisplayName("[content-sharing/R9-S6] Deleting the original and cleaning up its media keeps the copy's file and its student reads")
	void deletingTheOriginalAndCleaningUpItsMediaKeepsTheCopysFileAndItsStudentReads() {
		// given teacher A with the course "English B1" with the lesson "Greetings" with an image item (file P, 100 bytes, older than the cleanup grace) and a course link
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID courseA = createCourse(teacherA, "English B1", "en", "en");
		ImageLesson original = imageLesson(teacherA, courseA, "Greetings", 1, 100, GRACE.plusDays(1));
		String token = insertCourseLink(teacherA, courseA);
		// and a logged-in teacher B and a student Mila of teacher B, logged in
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID mila = createUser("STUDENT", "Mila", "mila@example.com", STUDENT_PASSWORD, true);
		assignStudent(teacherB, mila);
		TestClient clientA = loggedInAs("a@example.com");
		TestClient clientB = loggedInAs("b@example.com");
		TestClient clientMila = loggedInAs("mila@example.com");
		byte[] bytesP = storedBytes(original.file().storageKey());
		// and teacher B's copy "My English" of the course, Mila assigned and the lesson open for her, with a snapshot S0
		Response copied = copyCourse(clientB, token, "My English");
		UUID copyCourse = copiedCourseId(copied);
		assignCourse(copyCourse, mila);
		List<UUID> copyLessons = lessonIdsOf(copyCourse);
		if (!copyLessons.isEmpty()) {
			openLesson(copyCourse, mila, copyLessons.get(0));
		}
		var s0 = snapshot(copyCourse);
		List<MediaRow> copiedFiles = rowsOf(teacherB);
		UUID copyFile = copiedFiles.isEmpty() ? UUID.randomUUID() : copiedFiles.get(0).id();
		String copyKey = copiedFiles.isEmpty() ? "none" : copiedFiles.get(0).storageKey();

		// when teacher A deletes the course and media cleanup runs, and then Mila requests the copy's file
		Response deletion = clientA.delete(coursePath(courseA));
		cleanup.run();
		Response read = clientMila.get("/api/media/" + copyFile);

		// then the copy was created and the original deleted
		assertCourseCreated(copied);
		deletion.then().statusCode(204);
		// and teacher A's file P is removed by the cleanup
		assertFalse(rowExists(original.file().id()));
		assertFalse(bytesExist(original.file().storageKey()));
		// and P' is still stored and linked
		assertEquals(1, copiedFiles.size());
		assertTrue(rowExists(copyFile));
		assertTrue(bytesExist(copyKey));
		assertEquals(1, links(copyFile));
		// and Mila's request is 200 with the bytes of P
		assertEquals(200, read.statusCode());
		assertArrayEquals(bytesP, read.asByteArray());
		// and a new snapshot of the copy is equal to S0
		assertEquals(s0, snapshot(copyCourse));
	}

	@Test
	@DisplayName("[content-sharing/R9-S7] Changing or deleting a second copy does not change the original or the first copy")
	void changingOrDeletingASecondCopyDoesNotChangeTheOriginalOrTheFirstCopy() {
		// given teacher A with the course "English B1" with the lesson "Greetings" with an image item (file P) and a course link
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID courseA = createCourse(teacherA, "English B1", "en", "en");
		ImageLesson original = imageLesson(teacherA, courseA, "Greetings", 1, 100, Duration.ZERO);
		String token = insertCourseLink(teacherA, courseA);
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID teacherC = namedTeacher("Вера Кузнецова", "c@example.com");
		TestClient clientB = loggedInAs("b@example.com");
		TestClient clientC = loggedInAs("c@example.com");
		// and teacher B's copy "My English" with the file P' and teacher C's copy with the file P''
		Response firstCopy = copyCourse(clientB, token, "My English");
		Response secondCopy = copyCourse(clientC, token, "Мой английский");
		UUID copyB = copiedCourseId(firstCopy);
		UUID copyC = copiedCourseId(secondCopy);
		// and snapshots of the original and of teacher B's copy
		var originalBefore = snapshot(courseA);
		var firstBefore = snapshot(copyB);
		LessonContent lessonC = firstLessonOf(copyC);
		List<MediaRow> filesC = rowsOf(teacherC);
		UUID fileC = filesC.isEmpty() ? UUID.randomUUID() : filesC.get(0).id();

		// when teacher C renames the second copy and its lesson, edits its item and deletes its course
		Response renameCourse = clientC.patch(coursePath(copyC), Map.of("title", "Мой курс"));
		Response renameLesson = clientC.patch(lessonPath(copyC, lessonC.id()), Map.of("title", "Привет"));
		Response edit = clientC.patch(
				lessonPath(copyC, lessonC.id()) + "/parts/" + lessonC.firstPartIdOrRandom() + "/items/"
						+ lessonC.firstItemIdOrRandom(),
				Map.of("version", 1, "payload", ImagePayloads.withCaption(fileC, "Changed")));
		Response deletion = clientC.delete(coursePath(copyC));

		// then both copies were created and teacher C's changes were accepted
		assertCourseCreated(firstCopy);
		assertCourseCreated(secondCopy);
		renameCourse.then().statusCode(200);
		renameLesson.then().statusCode(200);
		edit.then().statusCode(200);
		deletion.then().statusCode(204);
		// and a new snapshot of the original and of teacher B's copy are equal to the ones taken before
		assertEquals(originalBefore, snapshot(courseA));
		assertEquals(firstBefore, snapshot(copyB));
		// and P and P' are still stored
		assertTrue(bytesExist(original.file().storageKey()));
		assertEquals(1, rowsOf(teacherB).size());
		assertTrue(bytesExist(rowsOf(teacherB).get(0).storageKey()));
	}
}
