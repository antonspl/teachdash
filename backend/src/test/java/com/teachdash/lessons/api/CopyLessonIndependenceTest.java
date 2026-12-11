package com.teachdash.lessons.api;

import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.lessons.support.LessonCopyApiTest;

/** content-copy R1: media, independence and student data of a copy (R1-S4 to R1-S6). */
class CopyLessonIndependenceTest extends LessonCopyApiTest {

	private static String itemPath(UUID course, UUID lesson, UUID part, UUID item) {
		return lessonPath(course, lesson) + "/parts/" + part + "/items/" + item;
	}

	@Test
	@DisplayName("[content-copy/R1-S4] Media is reused and kept after the original is deleted")
	void mediaIsReusedAndKeptAfterTheOriginalIsDeleted() {
		// given teacher A with a lesson whose image item refers to the media file M, older than the cleanup grace
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID source = createCourse(teacherA, "English B1", "en", "en");
		UUID target = createCourse(teacherA, "English B2", "en", "en");
		var file = storedFile(teacherA, 100, GRACE.plusDays(1));
		UUID original = createLesson(teacherA, source, "Pictures", 1);
		UUID part = createPart(teacherA, original, "Look", 1);
		imageItem(teacherA, part, file.id(), 1);
		// and a student Mila assigned to the target course
		UUID mila = assignedStudent(teacherA, target, "Mila", "mila@example.com");
		var teacher = loggedInAs("a@example.com");
		var student = loggedInAs("mila@example.com");

		// when teacher A copies the lesson into the other course and the copy is opened for Mila
		var response = copy(teacher, target, original);
		UUID copyId = copiedId(response);
		if (lessonExists(copyId)) {
			openLesson(target, mila, copyId);
		}
		long linksBeforeDeletion = links(file.id());
		int filesBeforeDeletion = mediaRows().size();
		long copyLinksBeforeDeletion = itemMediaOfLesson(copyId);
		byte[] bytesBeforeDeletion = storedBytes(file.storageKey());
		// and teacher A deletes the original, the clock passes the grace period, cleanup runs and Mila reads the file
		teacher.delete(lessonPath(source, original)).then().statusCode(204);
		advance(GRACE.plusDays(1));
		cleanup.run();
		var read = student.get("/api/media/" + file.id());
		boolean keptAfterFirstCleanup = rowExists(file.id()) && bytesExist(file.storageKey());
		// and the copy is deleted too and cleanup runs again
		var copyDeletion = teacher.delete(lessonPath(target, copyId));
		advance(Duration.ofMinutes(1));
		cleanup.run();

		// then the copy was created
		response.then().statusCode(201);
		copyDeletion.then().statusCode(204);
		// and before the deletion the copy's item had its own item_media row for M and no new file was stored
		assertEquals(2, linksBeforeDeletion);
		assertEquals(1, filesBeforeDeletion);
		assertEquals(1, copyLinksBeforeDeletion);
		// and after the cleanup file M is still stored and Mila reads the bytes
		assertTrue(keptAfterFirstCleanup);
		assertEquals(200, read.statusCode());
		assertArrayEquals(bytesBeforeDeletion, read.asByteArray());
		// and once the copy is deleted too and cleanup runs again, file M is removed
		assertFalse(rowExists(file.id()));
		assertFalse(bytesExist(file.storageKey()));
	}

	@Test
	@DisplayName("[content-copy/R1-S5] The copy and the original are independent")
	void theCopyAndTheOriginalAreIndependent() {
		// given teacher A with the lesson "Grammar" with one part and one item, and two copies of it in the same course
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID original = createLesson(teacherA, course, "Grammar", 1);
		UUID part = createPart(teacherA, original, "Rules", 1);
		createItem(teacherA, part, "test-note", "{\"text\": \"Original text\"}", 1);
		var teacher = loggedInAs("a@example.com");
		var firstCopy = copy(teacher, course, original);
		var secondCopy = copy(teacher, course, original);
		UUID firstId = copiedId(firstCopy);
		UUID secondId = copiedId(secondCopy);
		firstCopy.then().statusCode(201);
		secondCopy.then().statusCode(201);
		var originalBefore = readLesson(original);
		var firstBefore = readLesson(firstId);

		// when teacher A edits the second copy, adds an item to it and deletes it
		var second = readLesson(secondId);
		teacher.patch(itemPath(course, secondId, second.firstPartIdOrRandom(), second.firstItemIdOrRandom()),
				Map.of("version", 1, "payload", Map.of("text", "Changed in the copy"))).then().statusCode(200);
		teacher.post(lessonPath(course, secondId) + "/parts/" + second.firstPartIdOrRandom() + "/items",
				Map.of("type", "test-note", "payload", Map.of("text", "Added to the copy"))).then().statusCode(201);
		var originalAfterCopyEdits = readLesson(original);
		teacher.delete(lessonPath(course, secondId)).then().statusCode(204);
		var originalAfterCopyDelete = readLesson(original);
		// and renames the original, edits its item, adds a part to it and deletes it
		teacher.patch(lessonPath(course, original), Map.of("title", "Grammar 1")).then().statusCode(200);
		teacher.patch(itemPath(course, original, part, originalBefore.firstItemIdOrRandom()),
				Map.of("version", 1, "payload", Map.of("text", "Changed in the original"))).then().statusCode(200);
		teacher.post(lessonPath(course, original) + "/parts", Map.of("title", "Extra")).then().statusCode(201);
		teacher.delete(lessonPath(course, original)).then().statusCode(204);

		// then both copies were created
		firstCopy.then().statusCode(201);
		secondCopy.then().statusCode(201);
		// and the edits and the deletion of the second copy left the original unchanged
		assertEquals(originalBefore, originalAfterCopyEdits);
		assertEquals(originalBefore, originalAfterCopyDelete);
		// and the first copy keeps its title, its item and its parts as copied, at the position after the gap closes
		var firstAfter = readLesson(firstId);
		assertEquals("Grammar", firstAfter.title());
		assertEquals(firstBefore.shape(), firstAfter.shape());
		assertEquals(firstBefore.ids(), firstAfter.ids());
		assertEquals(originalBefore.shape(), firstAfter.shape());
		assertEquals(1, firstAfter.position());
		assertEquals(List.of(1), lessonPositions(course));
	}

	@Test
	@DisplayName("[content-copy/R1-S6] Student data and access are not copied")
	void studentDataAndAccessAreNotCopied() {
		// given teacher A with the course "English B1" assigned to the student Mila, the lesson "Present Simple" open for her and an answer of hers
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID original = createPresentSimple(teacherA, course, 1);
		UUID mila = assignedStudent(teacherA, course, "Mila", "mila@example.com");
		openLesson(course, mila, original);
		var originalContent = readLesson(original);
		createAnswer(mila, originalContent.items().get(1).id());
		var teacher = loggedInAs("a@example.com");
		var student = loggedInAs("mila@example.com");

		// when teacher A copies "Present Simple" into "English B1"
		var response = copy(teacher, course, original);

		// then the response is 201
		response.then().statusCode(201);
		UUID copyId = UUID.fromString(response.path("id"));
		// and the copy has no lesson_access row and no answers, and no answer media
		assertEquals(0, accessRows(copyId));
		assertEquals(0, answersOfLesson(copyId));
		assertEquals(0, countRows("answer_media"));
		// and the original's access row and answer are unchanged
		assertEquals(1, accessRows(original));
		assertEquals(1, answersOfLesson(original));
		assertEquals(1, countRows("answers"));
		// and Mila's lesson list shows both lessons, the original open and the copy closed
		var list = student.get("/api/student/courses/" + course + "/lessons");
		list.then().statusCode(200);
		assertEquals(List.of("Present Simple", "Present Simple"), titlesOf(list));
		assertEquals(List.of(true, false), openMarks(list));
		// and Mila's read of the copy is 404 NOT_FOUND
		student.get("/api/student/courses/" + course + "/lessons/" + copyId).then().statusCode(404)
				.body("code", equalTo("NOT_FOUND"));
	}
}
