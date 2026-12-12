package com.teachdash.sharelinks.api;

import static org.junit.jupiter.api.Assertions.assertArrayEquals;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;

import com.teachdash.items.support.ImagePayloads;
import com.teachdash.sharelinks.support.ShareCopyCourseApiTest;
import com.teachdash.support.TestClient;

/** content-sharing R9, scope: the copy is readable and changeable by its owner only, at every level; quota edge cases. */
class ShareCopyCourseScopeTest extends ShareCopyCourseApiTest {

	/** The ids of a course copied by teacher B: its course, lesson, part, item and file, random ids when there is no copy. */
	private record CopyIds(
			UUID course,
			UUID lesson,
			UUID part,
			UUID item,
			UUID file) {
	}

	private CopyIds copyIds(Response copied, UUID teacherB) {
		UUID course = copiedCourseId(copied);
		LessonContent lesson = firstLessonOf(course);
		List<MediaRow> files = rowsOf(teacherB);
		return new CopyIds(course, lesson.id(), lesson.firstPartIdOrRandom(), lesson.firstItemIdOrRandom(),
				files.isEmpty() ? UUID.randomUUID() : files.get(0).id());
	}

	private static String partsPath(Object course, Object lesson) {
		return lessonPath(course, lesson) + "/parts";
	}

	private static String itemsPath(Object course, Object lesson, Object part) {
		return partsPath(course, lesson) + "/" + part + "/items";
	}

	/** A course of the teacher with a lesson, a part and an image item. */
	private record OwnCourse(
			UUID course,
			UUID lesson,
			UUID part,
			UUID item) {
	}

	private OwnCourse ownCourse(UUID teacherId, String title, int seed) {
		UUID course = createCourse(teacherId, title, "en", "en");
		UUID lesson = createLesson(teacherId, course, "Own lesson " + title, 1);
		UUID part = createPart(teacherId, lesson, "Own part " + title, 1);
		UUID item = imageItem(teacherId, part, image(teacherId, 50, seed).id(), 1);
		return new OwnCourse(course, lesson, part, item);
	}

	@Test
	@DisplayName("[content-sharing/R9-S8] Only the owner reads the copy, at every level")
	void onlyTheOwnerReadsTheCopyAtEveryLevel() {
		// given teacher A with the course "English B1" with a lesson, a part, an image item (file P) and a course link
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID courseA = createCourse(teacherA, "English B1", "en", "en");
		ImageLesson shared = imageLesson(teacherA, courseA, "Greetings", 1, 100, java.time.Duration.ZERO);
		String token = insertCourseLink(teacherA, courseA);
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID teacherC = namedTeacher("Вера Кузнецова", "c@example.com");
		// and teacher A's own course a and teacher C's own course g each with a lesson, a part and an item
		OwnCourse a = ownCourse(teacherA, "Course of A", 51);
		OwnCourse g = ownCourse(teacherC, "Course of C", 52);
		TestClient clientA = loggedInAs("a@example.com");
		TestClient clientB = loggedInAs("b@example.com");
		TestClient clientC = loggedInAs("c@example.com");
		// and teacher B's copy "My English" with the copy's course, lesson, part, item and file
		Response copied = copyCourse(clientB, token, "My English");
		CopyIds copy = copyIds(copied, teacherB);
		byte[] bytesP = storedBytes(shared.file().storageKey());

		// when teacher B reads the course, its lessons, parts, items and the file
		List<Response> ownerReads = reads(clientB, copy, copy.course());
		// and teacher A and teacher C each read the same five URLs and the parts and items with their own course id
		List<Response> foreign = new ArrayList<>(reads(clientA, copy, copy.course()));
		foreign.addAll(otherCourseReads(clientA, copy, a.course()));
		foreign.addAll(reads(clientC, copy, copy.course()));
		foreign.addAll(otherCourseReads(clientC, copy, g.course()));

		// then the copy was created
		assertCourseCreated(copied);
		// and all five reads of teacher B are 200, the media read with the bytes of P
		for (Response read : ownerReads) {
			read.then().statusCode(200);
		}
		assertArrayEquals(bytesP, ownerReads.get(4).asByteArray());
		// and all other reads of teacher A and teacher C are 404 with code NOT_FOUND and no errors property, bodies equal apart from instance, with none of the copy's titles
		assertEquals(14, foreign.size());
		assertUniformNotFound(foreign, "My English", "Greetings", "Look");
	}

	private static List<Response> reads(TestClient client, CopyIds copy, UUID course) {
		return List.of(
				client.get(coursePath(course)),
				client.get(lessonsPath(course)),
				client.get(partsPath(course, copy.lesson())),
				client.get(itemsPath(course, copy.lesson(), copy.part())),
				client.get("/api/media/" + copy.file()));
	}

	private static List<Response> otherCourseReads(TestClient client, CopyIds copy, UUID ownCourse) {
		return List.of(
				client.get(partsPath(ownCourse, copy.lesson())),
				client.get(itemsPath(ownCourse, copy.lesson(), copy.part())));
	}

	@Test
	@DisplayName("[content-sharing/R9-S9] Only the owner changes the copy, at every level")
	void onlyTheOwnerChangesTheCopyAtEveryLevel() {
		// given teacher A with the course "English B1" with a lesson, a part, an image item and a course link
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID courseA = createCourse(teacherA, "English B1", "en", "en");
		imageLesson(teacherA, courseA, "Greetings", 1, 100, java.time.Duration.ZERO);
		String token = insertCourseLink(teacherA, courseA);
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		UUID teacherC = namedTeacher("Вера Кузнецова", "c@example.com");
		// and the courses a of teacher A and g of teacher C
		OwnCourse a = ownCourse(teacherA, "Course of A", 51);
		OwnCourse g = ownCourse(teacherC, "Course of C", 52);
		TestClient clientA = loggedInAs("a@example.com");
		TestClient clientB = loggedInAs("b@example.com");
		TestClient clientC = loggedInAs("c@example.com");
		// and teacher B's copy with a snapshot S0
		Response copied = copyCourse(clientB, token, "My English");
		CopyIds copy = copyIds(copied, teacherB);
		var s0 = snapshot(copy.course());

		// when teacher A and teacher C each rename the copy's course, delete the copy's lesson and, with their own course id, edit the copy's part and item
		List<Response> writes = new ArrayList<>();
		for (TestClient client : List.of(clientA, clientC)) {
			UUID own = client == clientA ? a.course() : g.course();
			writes.add(client.patch(coursePath(copy.course()), Map.of("title", "Taken over")));
			writes.add(client.delete(lessonPath(copy.course(), copy.lesson())));
			writes.add(client.patch(partsPath(own, copy.lesson()) + "/" + copy.part(), Map.of("title", "Taken over")));
			writes.add(client.patch(itemsPath(own, copy.lesson(), copy.part()) + "/" + copy.item(),
					Map.of("version", 1, "payload", ImagePayloads.withCaption(copy.file(), "Taken over"))));
		}

		// then the copy was created
		assertCourseCreated(copied);
		// and all eight writes are 404 with code NOT_FOUND and no errors property
		assertEquals(8, writes.size());
		assertUniformNotFound(writes, "My English", "Greetings", "Taken over");
		// and a new snapshot of the copy is equal to S0
		assertEquals(s0, snapshot(copy.course()));
	}

	@Test
	@DisplayName("[content-sharing/R9-S10] The owner copies their own shared course")
	void theOwnerCopiesTheirOwnSharedCourse() {
		// given teacher A with the course "Литература 9 класс" with the lesson "Басни Крылова" with an image item (file P, 100 bytes), a course link and a library of 100 bytes
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID literature = createCourse(teacherA, "Литература 9 класс", "ru", null);
		ImageLesson fables = imageLesson(teacherA, literature, "Басни Крылова", 1, 100, java.time.Duration.ZERO);
		String token = insertCourseLink(teacherA, literature);
		TestClient clientA = loggedInAs("a@example.com");
		var before = snapshot(literature);
		var knownA = idsOf(rowsOf(teacherA));

		// when teacher A copies the course with the link and the title "Литература 9 класс (копия)"
		Response response = copyCourse(clientA, token, "Литература 9 класс (копия)");

		// then the response is 201 with exactly that title
		assertCourseCreated(response);
		response.then().body("title", org.hamcrest.Matchers.equalTo("Литература 9 класс (копия)"));
		UUID copyCourse = UUID.fromString(response.path("id"));
		// and the new course has the lesson "Басни Крылова" at position 1 whose image item refers to a new file of teacher A with the bytes of P
		List<LessonContent> lessons = lessonsOf(copyCourse);
		assertEquals(1, lessons.size());
		assertEquals("Басни Крылова", lessons.get(0).title());
		assertEquals(1, lessons.get(0).position());
		List<MediaRow> created = newRowsOf(teacherA, knownA);
		assertEquals(1, created.size());
		MediaRow copyP = created.get(0);
		org.junit.jupiter.api.Assertions.assertNotEquals(fables.file().id(), copyP.id());
		assertEquals(java.util.Set.of(copyP.id()), payloadIds(lessons.get(0).items().get(0).payload()));
		assertEquals(java.util.Set.of(copyP.id()), itemMediaIds(lessons.get(0).items().get(0).id()));
		assertArrayEquals(storedBytes(fables.file().storageKey()), storedBytes(copyP.storageKey()));
		// and usedBytes is 200
		assertEquals(200, usedBytes(teacherA));
		// and the course "Литература 9 класс" is unchanged
		assertEquals(before, snapshot(literature));
	}

	@Test
	@DisplayName("[content-sharing/R9-S11] A course with no lessons is copied with no quota room")
	void aCourseWithNoLessonsIsCopiedWithNoQuotaRoom() {
		// given teacher A with the empty course "Draft" (en, en) with a course link
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID draft = createCourse(teacherA, "Draft", "en", "en");
		String token = insertCourseLink(teacherA, draft);
		// and a logged-in teacher B whose library already holds the whole quota (5000 bytes)
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		image(teacherB, 5000, 10);
		TestClient clientB = loggedInAs("b@example.com");
		List<String> keysBefore = storedKeys();
		long rowsBefore = countRows("media_files");

		// when teacher B copies the course with the title "Draft copy"
		Response response = copyCourse(clientB, token, "Draft copy");

		// then the response is 201 with the title "Draft copy", instructionLanguage "en" and targetLanguage "en"
		assertCourseCreated(response);
		response.then()
				.body("title", org.hamcrest.Matchers.equalTo("Draft copy"))
				.body("instructionLanguage", org.hamcrest.Matchers.equalTo("en"))
				.body("targetLanguage", org.hamcrest.Matchers.equalTo("en"));
		// and the new course has no lesson, no file is stored, and usedBytes is still 5000
		assertEquals(0, countLessons(UUID.fromString(response.path("id"))));
		assertEquals(keysBefore, storedKeys());
		assertEquals(rowsBefore, countRows("media_files"));
		assertEquals(5000, usedBytes(teacherB));
	}

	@Test
	@DisplayName("[content-sharing/R9-S12] Reaching the quota exactly is accepted")
	void reachingTheQuotaExactlyIsAccepted() {
		// given a course link to a course whose lessons use the image file P of 60 bytes in two lessons and the file Q of 40 bytes
		UUID teacherA = namedTeacher("Ольга Петрова", "a@example.com");
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		MediaRow fileP = image(teacherA, 60, 61);
		MediaRow fileQ = image(teacherA, 40, 62);
		UUID first = createLesson(teacherA, course, "First", 1);
		imageItem(teacherA, createPart(teacherA, first, "Look", 1), fileP.id(), 1);
		UUID second = createLesson(teacherA, course, "Second", 2);
		UUID secondPart = createPart(teacherA, second, "Look", 1);
		imageItem(teacherA, secondPart, fileP.id(), 1);
		imageItem(teacherA, secondPart, fileQ.id(), 2);
		String token = insertCourseLink(teacherA, course);
		// and a logged-in teacher B whose library holds 4900 bytes (the quota is 5000)
		UUID teacherB = namedTeacher("Борис Орлов", "b@example.com");
		image(teacherB, 4900, 63);
		TestClient clientB = loggedInAs("b@example.com");
		var knownB = idsOf(rowsOf(teacherB));

		// when teacher B copies the course with the title "Exact fit"
		Response response = copyCourse(clientB, token, "Exact fit");

		// then the response is 201
		assertCourseCreated(response);
		// and exactly two new files are stored (P once and Q once)
		List<MediaRow> created = newRowsOf(teacherB, knownB);
		assertEquals(2, created.size());
		present(sameContent(created, fileP), "copy of P");
		present(sameContent(created, fileQ), "copy of Q");
		// and usedBytes is exactly 5000
		assertEquals(5000, usedBytes(teacherB));
	}
}
