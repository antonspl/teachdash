package com.teachdash.deleteimpact.api;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;

import com.teachdash.deleteimpact.support.DeleteImpactApiTest;
import com.teachdash.support.TestClient;

/** content-delete-impact R2. */
class PartItemDeleteImpactTest extends DeleteImpactApiTest {

	private static void assertNotFoundNaming(List<Response> responses, int expected, String... absent) {
		assertEquals(expected, responses.size());
		for (Response response : responses) {
			assertNotFoundWithoutAffected(response);
			for (String text : absent) {
				response.then().body(not(containsString(text)));
			}
		}
	}

	@Test
	@DisplayName("[content-delete-impact/R2-S1] A part and an item give the count of their lesson, in en and ru courses")
	void aPartAndAnItemGiveTheCountOfTheirLesson() {
		// given a logged-in teacher A with "English B1" with the lesson "Greetings" open for two of ten assigned students, with the parts "Warm-up" and "Wrap-up", and an item in each
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		List<UUID> students = assignedStudents(teacherA, english, 10, "Student");
		createAccess(english, students.get(0), greetings);
		createAccess(english, students.get(1), greetings);
		UUID warmUp = createPart(teacherA, greetings, "Warm-up", 1);
		UUID wrapUp = createPart(teacherA, greetings, "Wrap-up", 2);
		UUID warmUpItem = noteItem(teacherA, warmUp, "Note 1", 1);
		UUID wrapUpItem = noteItem(teacherA, wrapUp, "Note 2", 1);
		// and "Литература 9 класс" with the lesson "Басни Крылова" open for one student, with the part "Разминка" and the item "Стрекоза"
		UUID literature = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID fables = createLesson(teacherA, literature, "Басни Крылова", 1);
		UUID anna = teacherStudent(teacherA, "Анна Иванова", "anna@example.com");
		assignCourse(literature, anna);
		createAccess(literature, anna, fables);
		UUID razminka = createPart(teacherA, fables, "Разминка", 1);
		UUID dragonfly = noteItem(teacherA, razminka, "Стрекоза", 1);
		// and answers: one of the two students has answers, one has none, and a third has answers but no access
		createAnswer(students.get(0), warmUpItem);
		createAnswer(students.get(2), warmUpItem);
		TestClient teacher = loggedInAs("a@example.com");
		createAccess(english, students.get(2), greetings);
		close(teacher, english, students.get(2), greetings).then().statusCode(204);

		// when teacher A reads the delete impact of both parts and both items of "Greetings", and of "Разминка" and "Стрекоза"
		var warmUpResponse = partImpact(teacher, english, greetings, warmUp);
		var wrapUpResponse = partImpact(teacher, english, greetings, wrapUp);
		var warmUpItemResponse = itemImpact(teacher, english, greetings, warmUp, warmUpItem);
		var wrapUpItemResponse = itemImpact(teacher, english, greetings, wrapUp, wrapUpItem);
		var razminkaResponse = partImpact(teacher, literature, fables, razminka);
		var dragonflyResponse = itemImpact(teacher, literature, fables, razminka, dragonfly);

		// then the four of "Greetings" have affectedStudents 2 and the two of "Басни Крылова" have 1, each with exactly the one property
		for (Response response : List.of(warmUpResponse, wrapUpResponse, warmUpItemResponse, wrapUpItemResponse)) {
			assertAffected(response, 2);
		}
		for (Response response : List.of(razminkaResponse, dragonflyResponse)) {
			assertAffected(response, 1);
		}
	}

	@Test
	@DisplayName("[content-delete-impact/R2-S2] A part or item of a lesson open for nobody counts zero, and removed access is not counted")
	void aPartOrItemOfALessonOpenForNobodyCountsZero() {
		// given a logged-in teacher A with the lesson "Greetings" with a part and an item, and three students assigned, the lesson open for two of them
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		UUID part = createPart(teacherA, lesson, "Warm-up", 1);
		UUID item = noteItem(teacherA, part, "Note", 1);
		List<UUID> students = assignedStudents(teacherA, course, 3, "Student");
		createAccess(course, students.get(0), lesson);
		createAccess(course, students.get(1), lesson);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A reads the impact of the part and the item, unassigns one student and reads both again, then closes the lesson for the other and reads both again
		var firstPart = partImpact(teacher, course, lesson, part);
		var firstItem = itemImpact(teacher, course, lesson, part, item);
		var unassign = teacher.delete("/api/teacher/courses/" + course + "/students/" + students.get(0));
		var secondPart = partImpact(teacher, course, lesson, part);
		var secondItem = itemImpact(teacher, course, lesson, part, item);
		var close = close(teacher, course, students.get(1), lesson);
		var thirdPart = partImpact(teacher, course, lesson, part);
		var thirdItem = itemImpact(teacher, course, lesson, part, item);

		// then the responses are 200 with affectedStudents 2 and 2, then 1 and 1, then 0 and 0
		unassign.then().statusCode(204);
		close.then().statusCode(204);
		assertAffected(firstPart, 2);
		assertAffected(firstItem, 2);
		assertAffected(secondPart, 1);
		assertAffected(secondItem, 1);
		assertAffected(thirdPart, 0);
		assertAffected(thirdItem, 0);
	}

	@Test
	@DisplayName("[content-delete-impact/R2-S3] Another teacher's, unknown, malformed and misplaced ids are not found for a part")
	void foreignUnknownMalformedAndMisplacedIdsAreNotFoundForAPart() {
		// given teacher A with "English B1" and "Maths", the lessons "Fractions" and "Decimals" in "Maths" with the parts "Halves" and "Tenths", and teacher B's "Грамматика" with the lesson "Падежи" and the part "Разминка", all open for a student
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID teacherB = createTeacher("b@example.com", PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID maths = createCourse(teacherA, "Maths", "en", null);
		UUID fractions = createLesson(teacherA, maths, "Fractions", 1);
		UUID decimals = createLesson(teacherA, maths, "Decimals", 2);
		UUID halves = createPart(teacherA, fractions, "Halves", 1);
		UUID tenths = createPart(teacherA, decimals, "Tenths", 1);
		UUID studentA = teacherStudent(teacherA, "Anna", "anna@example.com");
		assignCourse(maths, studentA);
		createAccess(maths, studentA, fractions);
		createAccess(maths, studentA, decimals);
		UUID grammar = createCourse(teacherB, "Грамматика", "ru", null);
		UUID cases = createLesson(teacherB, grammar, "Падежи", 1);
		UUID razminka = createPart(teacherB, cases, "Разминка", 1);
		UUID studentB = teacherStudent(teacherB, "Борис", "boris@example.com");
		assignCourse(grammar, studentB);
		createAccess(grammar, studentB, cases);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A reads the delete impact of the ten foreign, unknown, malformed and misplaced parts
		List<Response> responses = List.of(
				partImpact(teacher, grammar, cases, razminka),
				partImpact(teacher, maths, fractions, razminka),
				partImpact(teacher, grammar, cases, halves),
				partImpact(teacher, maths, fractions, UUID.randomUUID()),
				partImpact(teacher, maths, fractions, "not-a-uuid"),
				partImpact(teacher, maths, fractions, tenths),
				partImpact(teacher, english, fractions, halves),
				partImpact(teacher, maths, UUID.randomUUID(), halves),
				partImpact(teacher, maths, "not-a-uuid", halves),
				partImpact(teacher, UUID.randomUUID(), fractions, halves));

		// then all responses are 404 NOT_FOUND with no errors property, and none names the foreign resources
		assertNotFoundNaming(responses, 10, "Грамматика", "Падежи", "Разминка");
	}

	@Test
	@DisplayName("[content-delete-impact/R2-S4] Another teacher's, unknown, malformed and misplaced ids are not found for an item")
	void foreignUnknownMalformedAndMisplacedIdsAreNotFoundForAnItem() {
		// given teacher A with "Maths", the lesson "Fractions" with the parts "Halves" (item "One half") and "Thirds" (item "One third"), the lesson "Decimals" with the part "Tenths", and teacher B's "Грамматика" with "Падежи", "Разминка" and the item "Родительный", all open for a student
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID teacherB = createTeacher("b@example.com", PASSWORD);
		UUID maths = createCourse(teacherA, "Maths", "en", null);
		UUID fractions = createLesson(teacherA, maths, "Fractions", 1);
		UUID decimals = createLesson(teacherA, maths, "Decimals", 2);
		UUID halves = createPart(teacherA, fractions, "Halves", 1);
		UUID thirds = createPart(teacherA, fractions, "Thirds", 2);
		UUID tenths = createPart(teacherA, decimals, "Tenths", 1);
		UUID oneHalf = noteItem(teacherA, halves, "One half", 1);
		UUID oneThird = noteItem(teacherA, thirds, "One third", 1);
		UUID studentA = teacherStudent(teacherA, "Anna", "anna@example.com");
		assignCourse(maths, studentA);
		createAccess(maths, studentA, fractions);
		createAccess(maths, studentA, decimals);
		UUID grammar = createCourse(teacherB, "Грамматика", "ru", null);
		UUID cases = createLesson(teacherB, grammar, "Падежи", 1);
		UUID razminka = createPart(teacherB, cases, "Разминка", 1);
		UUID genitive = noteItem(teacherB, razminka, "Родительный", 1);
		UUID studentB = teacherStudent(teacherB, "Борис", "boris@example.com");
		assignCourse(grammar, studentB);
		createAccess(grammar, studentB, cases);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A reads the delete impact of the ten foreign, unknown, malformed and misplaced items
		List<Response> responses = List.of(
				itemImpact(teacher, grammar, cases, razminka, genitive),
				itemImpact(teacher, maths, fractions, halves, genitive),
				itemImpact(teacher, grammar, cases, razminka, oneHalf),
				itemImpact(teacher, maths, fractions, halves, UUID.randomUUID()),
				itemImpact(teacher, maths, fractions, halves, "not-a-uuid"),
				itemImpact(teacher, maths, fractions, halves, oneThird),
				itemImpact(teacher, maths, decimals, tenths, oneHalf),
				itemImpact(teacher, maths, decimals, halves, oneHalf),
				itemImpact(teacher, maths, fractions, UUID.randomUUID(), oneHalf),
				itemImpact(teacher, maths, fractions, "not-a-uuid", oneHalf));

		// then all responses are 404 NOT_FOUND with no errors property, and none names the foreign resources
		assertNotFoundNaming(responses, 10, "Грамматика", "Падежи", "Разминка", "Родительный");
	}

	@Test
	@DisplayName("[content-delete-impact/R2-S5] Only active teachers read the impact of a part or item, and role and session errors come first")
	void onlyActiveTeachersReadThePartAndItemImpactAndRoleAndSessionErrorsComeFirst() {
		// given a part with an item in a lesson of teacher A open for a student
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		createTeacher("b@example.com", PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		UUID part = createPart(teacherA, lesson, "Warm-up", 1);
		UUID item = noteItem(teacherA, part, "Note", 1);
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		assignCourse(course, anna);
		createAccess(course, anna, lesson);
		// and a logged-in admin, a logged-in student, a logged-in teacher A who is then deactivated, a client with no session, and a logged-in teacher B
		TestClient admin = loggedInAdmin();
		TestClient student = loggedInAs("anna@example.com");
		TestClient deactivated = loggedInAs("a@example.com");
		jdbc.sql("update users set active = false where email = 'a@example.com'").update();
		TestClient anonymous = newClient();
		TestClient teacherB = loggedInAs("b@example.com");

		// when each reads the impact of the part and of the item, and the admin and teacher A read the item "not-a-uuid" under "not-a-uuid"
		List<TestClient> forbidden = List.of(admin, student);
		List<TestClient> unauthenticated = List.of(deactivated, anonymous);
		List<Response> forbiddenResponses = new java.util.ArrayList<>();
		List<Response> unauthenticatedResponses = new java.util.ArrayList<>();
		for (TestClient client : forbidden) {
			forbiddenResponses.add(partImpact(client, course, lesson, part));
			forbiddenResponses.add(itemImpact(client, course, lesson, part, item));
		}
		for (TestClient client : unauthenticated) {
			unauthenticatedResponses.add(partImpact(client, course, lesson, part));
			unauthenticatedResponses.add(itemImpact(client, course, lesson, part, item));
		}
		var teacherBPart = partImpact(teacherB, course, lesson, part);
		var teacherBItem = itemImpact(teacherB, course, lesson, part, item);
		var adminMalformed = itemImpact(admin, "not-a-uuid", "not-a-uuid", "not-a-uuid", "not-a-uuid");
		var deactivatedMalformed = itemImpact(deactivated, "not-a-uuid", "not-a-uuid", "not-a-uuid", "not-a-uuid");

		// then the admin's and the student's responses are 403 FORBIDDEN
		for (Response response : forbiddenResponses) {
			response.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		}
		// and the deactivated teacher's and the client's are 401 UNAUTHENTICATED
		for (Response response : unauthenticatedResponses) {
			response.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		}
		// and teacher B's are 404 NOT_FOUND
		assertNotFound(teacherBPart);
		assertNotFound(teacherBItem);
		// and for the malformed ids the admin's response is 403 and teacher A's is 401
		adminMalformed.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		deactivatedMalformed.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
	}

	@Test
	@DisplayName("[content-delete-impact/R2-S6] Reading the impact changes nothing and follows a later delete")
	void readingTheImpactChangesNothingAndFollowsALaterDelete() {
		// given a logged-in teacher A with a lesson open for two students, with a part with two items, and the updatedAt, positions and accesses recorded
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		UUID part = createPart(teacherA, lesson, "Warm-up", 1);
		UUID first = noteItem(teacherA, part, "Note 1", 1);
		UUID second = noteItem(teacherA, part, "Note 2", 2);
		for (UUID student : assignedStudents(teacherA, course, 2, "Student")) {
			createAccess(course, student, lesson);
		}
		String lessonBefore = lessonState(lesson);
		String partBefore = partState(part);
		String firstBefore = itemState(first);
		String secondBefore = itemState(second);
		var accessBefore = readAccess();
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A reads the impact of the part and of the first item twice
		var partOne = partImpact(teacher, course, lesson, part);
		var itemOne = itemImpact(teacher, course, lesson, part, first);
		var partTwo = partImpact(teacher, course, lesson, part);
		var itemTwo = itemImpact(teacher, course, lesson, part, first);
		// then the four reads are 200 with affectedStudents 2 and everything is exactly as recorded
		for (Response response : List.of(partOne, itemOne, partTwo, itemTwo)) {
			assertAffected(response, 2);
		}
		assertEquals(lessonBefore, lessonState(lesson));
		assertEquals(partBefore, partState(part));
		assertEquals(firstBefore, itemState(first));
		assertEquals(secondBefore, itemState(second));
		assertEquals(accessBefore, readAccess());

		// when teacher A deletes the first item and reads the impact of that item and of the part
		teacher.delete(itemPath(course, lesson, part, first)).then().statusCode(204);
		var deletedItem = itemImpact(teacher, course, lesson, part, first);
		var remainingPart = partImpact(teacher, course, lesson, part);
		// then the item's read is 404 and the part's read is 200 with 2
		assertNotFound(deletedItem);
		assertAffected(remainingPart, 2);

		// when teacher A deletes the part and reads the impact of the part and of the second item
		teacher.delete(partPath(course, lesson, part)).then().statusCode(204);
		var deletedPart = partImpact(teacher, course, lesson, part);
		var deletedSecond = itemImpact(teacher, course, lesson, part, second);
		// then both reads are 404 NOT_FOUND
		assertNotFound(deletedPart);
		assertNotFound(deletedSecond);
	}
}
