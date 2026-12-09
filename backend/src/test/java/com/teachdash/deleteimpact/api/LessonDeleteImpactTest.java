package com.teachdash.deleteimpact.api;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;

import com.teachdash.deleteimpact.support.DeleteImpactApiTest;
import com.teachdash.support.TestClient;

/** content-delete-impact R1. */
class LessonDeleteImpactTest extends DeleteImpactApiTest {

	@Test
	@DisplayName("[content-delete-impact/R1-S1] Only students with the lesson open are counted, in en and ru courses")
	void onlyStudentsWithTheLessonOpenAreCounted() {
		// given a logged-in teacher A with the course "English B1" with the lessons "Greetings" and "Food", ten students assigned
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID food = createLesson(teacherA, english, "Food", 2);
		List<UUID> students = assignedStudents(teacherA, english, 10, "Student");
		// "Greetings" open for two of them and "Food" open for three
		createAccess(english, students.get(0), greetings);
		createAccess(english, students.get(1), greetings);
		createAccess(english, students.get(1), food);
		createAccess(english, students.get(3), food);
		createAccess(english, students.get(4), food);
		// and the course "Литература 9 класс" with the lesson "Басни Крылова", "Анна Иванова" and "Борис" assigned, the lesson open for "Анна Иванова" only
		UUID literature = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID fables = createLesson(teacherA, literature, "Басни Крылова", 1);
		UUID anna = teacherStudent(teacherA, "Анна Иванова", "anna@example.com");
		UUID boris = teacherStudent(teacherA, "Борис", "boris@example.com");
		assignCourse(literature, anna);
		assignCourse(literature, boris);
		createAccess(literature, anna, fables);
		// and answers: one of the two students has answers in "Greetings", one has none, and a third has answers but no access
		UUID part = createPart(teacherA, greetings, "Warm-up", 1);
		UUID item = noteItem(teacherA, part, "Note", 1);
		createAnswer(students.get(0), item);
		createAnswer(students.get(2), item);
		TestClient teacher = loggedInAs("a@example.com");
		createAccess(english, students.get(2), greetings);
		close(teacher, english, students.get(2), greetings).then().statusCode(204);

		// when teacher A reads the delete impact of "Greetings", of "Food" and of "Басни Крылова"
		var greetingsResponse = lessonImpact(teacher, english, greetings);
		var foodResponse = lessonImpact(teacher, english, food);
		var fablesResponse = lessonImpact(teacher, literature, fables);

		// then the responses are 200 with affectedStudents 2, 3 and 1, each body with exactly the one property
		assertAffected(greetingsResponse, 2);
		assertAffected(foodResponse, 3);
		assertAffected(fablesResponse, 1);
	}

	@Test
	@DisplayName("[content-delete-impact/R1-S2] A lesson open for nobody counts zero")
	void aLessonOpenForNobodyCountsZero() {
		// given a logged-in teacher A with "English B1" with the lessons "Greetings" (two students assigned, closed for both) and "Food"
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		createLesson(teacherA, english, "Food", 2);
		assignedStudents(teacherA, english, 2, "Student");
		// and a course "Maths" with a lesson "Algebra" and no assigned student
		UUID maths = createCourse(teacherA, "Maths", "en", null);
		UUID algebra = createLesson(teacherA, maths, "Algebra", 1);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A reads the delete impact of "Greetings" and of "Algebra"
		var greetingsResponse = lessonImpact(teacher, english, greetings);
		var algebraResponse = lessonImpact(teacher, maths, algebra);

		// then both responses are 200 with affectedStudents 0
		assertAffected(greetingsResponse, 0);
		assertAffected(algebraResponse, 0);
	}

	@Test
	@DisplayName("[content-delete-impact/R1-S3] Removed access, other lessons, other courses and other teachers are not counted")
	void removedAccessOtherLessonsCoursesAndTeachersAreNotCounted() {
		// given a logged-in teacher A with "English B1" (lessons "Greetings" and "Food") and "Литература 9 класс" (lesson "Басни Крылова")
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID teacherB = createTeacher("b@example.com", PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID food = createLesson(teacherA, english, "Food", 2);
		UUID literature = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID fables = createLesson(teacherA, literature, "Басни Крылова", 1);
		// the students "Anna", "Борис", "Вера" and "Дина" assigned to "English B1" with "Greetings" open for all four
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		UUID boris = teacherStudent(teacherA, "Борис", "boris@example.com");
		UUID vera = teacherStudent(teacherA, "Вера", "vera@example.com");
		UUID dina = teacherStudent(teacherA, "Дина", "dina@example.com");
		for (UUID student : List.of(anna, boris, vera, dina)) {
			assignCourse(english, student);
			createAccess(english, student, greetings);
		}
		// "Anna" and "Борис" also assigned to "Литература 9 класс" with "Басни Крылова" open for both; "Food" open for "Anna" only
		for (UUID student : List.of(anna, boris)) {
			assignCourse(literature, student);
			createAccess(literature, student, fables);
		}
		createAccess(english, anna, food);
		// and teacher B with a course, a lesson and a student with the lesson open
		UUID grammar = createCourse(teacherB, "Грамматика", "ru", null);
		UUID cases = createLesson(teacherB, grammar, "Падежи", 1);
		UUID studentB = teacherStudent(teacherB, "Егор", "egor@example.com");
		assignCourse(grammar, studentB);
		createAccess(grammar, studentB, cases);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A reads the impact of "Greetings", then unassigns "Anna" and reads it again, then removes "Борис" and reads it again
		var first = lessonImpact(teacher, english, greetings);
		var unassign = teacher.delete("/api/teacher/courses/" + english + "/students/" + anna);
		var second = lessonImpact(teacher, english, greetings);
		var removal = teacher.delete("/api/teacher/students/" + boris);
		var third = lessonImpact(teacher, english, greetings);

		// then the three reads of "Greetings" are 200 with affectedStudents 4, 3 and 2
		unassign.then().statusCode(204);
		removal.then().statusCode(204);
		assertAffected(first, 4);
		assertAffected(second, 3);
		assertAffected(third, 2);
		// and afterwards "Food" is 0, "Басни Крылова" is 1, and teacher B's lesson still has its access stored
		assertAffected(lessonImpact(teacher, english, food), 0);
		assertAffected(lessonImpact(teacher, literature, fables), 1);
		assertEquals(true, accessKeys().contains(key(grammar, studentB, cases)));
	}

	@Test
	@DisplayName("[content-delete-impact/R1-S4] Another teacher's, unknown, malformed and misplaced ids are not found")
	void anotherTeachersUnknownMalformedAndMisplacedIdsAreNotFound() {
		// given teacher A with "English B1" (lesson "Greetings") and "Maths" (lesson "Algebra"), and teacher B's course "Грамматика" with the lesson "Падежи", both open for a student
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID teacherB = createTeacher("b@example.com", PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID maths = createCourse(teacherA, "Maths", "en", null);
		UUID algebra = createLesson(teacherA, maths, "Algebra", 1);
		UUID studentA = teacherStudent(teacherA, "Anna", "anna@example.com");
		assignCourse(english, studentA);
		assignCourse(maths, studentA);
		createAccess(english, studentA, greetings);
		createAccess(maths, studentA, algebra);
		UUID grammar = createCourse(teacherB, "Грамматика", "ru", null);
		UUID cases = createLesson(teacherB, grammar, "Падежи", 1);
		UUID studentB = teacherStudent(teacherB, "Борис", "boris@example.com");
		assignCourse(grammar, studentB);
		createAccess(grammar, studentB, cases);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A reads the delete impact of the eight foreign, unknown, malformed and misplaced ids
		List<Response> responses = List.of(
				lessonImpact(teacher, grammar, cases),
				lessonImpact(teacher, english, cases),
				lessonImpact(teacher, grammar, greetings),
				lessonImpact(teacher, english, algebra),
				lessonImpact(teacher, english, UUID.randomUUID()),
				lessonImpact(teacher, english, "not-a-uuid"),
				lessonImpact(teacher, UUID.randomUUID(), greetings),
				lessonImpact(teacher, "not-a-uuid", greetings));

		// then all eight responses are 404 NOT_FOUND with no errors property, none naming the foreign resources or returning affectedStudents
		assertEquals(8, responses.size());
		for (Response response : responses) {
			assertNotFoundWithoutAffected(response);
			response.then()
					.body(not(containsString("Грамматика")))
					.body(not(containsString("Падежи")));
		}
	}

	@Test
	@DisplayName("[content-delete-impact/R1-S5] Only active teachers read the impact, and role and session errors come first")
	void onlyActiveTeachersReadTheImpactAndRoleAndSessionErrorsComeFirst() {
		// given a lesson of teacher A open for a student
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		createTeacher("b@example.com", PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		assignCourse(course, anna);
		createAccess(course, anna, lesson);
		// and a logged-in admin, a logged-in student, a logged-in teacher A who is then deactivated, a client with no session, and a logged-in teacher B
		TestClient admin = loggedInAdmin();
		TestClient student = loggedInAs("anna@example.com");
		TestClient deactivated = loggedInAs("a@example.com");
		jdbc.sql("update users set active = false where email = 'a@example.com'").update();
		TestClient anonymous = newClient();
		TestClient teacherB = loggedInAs("b@example.com").withoutCsrfHeader();

		// when each reads the impact of the lesson, teacher B without a CSRF token, and the admin and teacher A read "not-a-uuid" in "not-a-uuid"
		var adminResponse = lessonImpact(admin, course, lesson);
		var studentResponse = lessonImpact(student, course, lesson);
		var deactivatedResponse = lessonImpact(deactivated, course, lesson);
		var anonymousResponse = lessonImpact(anonymous, course, lesson);
		var teacherBResponse = lessonImpact(teacherB, course, lesson);
		var adminMalformed = lessonImpact(admin, "not-a-uuid", "not-a-uuid");
		var deactivatedMalformed = lessonImpact(deactivated, "not-a-uuid", "not-a-uuid");

		// then the admin's and the student's responses are 403 FORBIDDEN
		for (Response response : List.of(adminResponse, studentResponse)) {
			response.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		}
		// and the deactivated teacher's and the client's are 401 UNAUTHENTICATED
		for (Response response : List.of(deactivatedResponse, anonymousResponse)) {
			response.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		}
		// and teacher B's response is 404 NOT_FOUND
		assertNotFound(teacherBResponse);
		// and for the malformed ids the admin's response is 403 and teacher A's is 401
		adminMalformed.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		deactivatedMalformed.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
	}

	@Test
	@DisplayName("[content-delete-impact/R1-S6] Reading the impact changes nothing and follows a later delete")
	void readingTheImpactChangesNothingAndFollowsALaterDelete() {
		// given a logged-in teacher A with a lesson open for two students, and the lesson's updatedAt, position and accesses recorded
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		List<UUID> students = assignedStudents(teacherA, course, 2, "Student");
		for (UUID student : students) {
			createAccess(course, student, lesson);
		}
		String stateBefore = lessonState(lesson);
		var accessBefore = readAccess();
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A reads the impact twice, deletes the lesson, and reads the impact again
		var first = lessonImpact(teacher, course, lesson);
		var second = lessonImpact(teacher, course, lesson);
		// then the first two responses are 200 with affectedStudents 2 and the lesson and its accesses are exactly as recorded
		assertAffected(first, 2);
		assertAffected(second, 2);
		assertEquals(stateBefore, lessonState(lesson));
		assertEquals(accessBefore, readAccess());
		teacher.delete(lessonPath(course, lesson)).then().statusCode(204);
		var last = lessonImpact(teacher, course, lesson);
		// and the last response is 404 NOT_FOUND
		assertNotFound(last);
		assertEquals(Set.of(), accessKeys());
	}
}
