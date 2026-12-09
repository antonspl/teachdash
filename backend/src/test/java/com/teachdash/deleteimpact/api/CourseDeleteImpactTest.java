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

/** courses R7. */
class CourseDeleteImpactTest extends DeleteImpactApiTest {

	private static String coursePath(Object courseId) {
		return "/api/teacher/courses/" + courseId;
	}

	private static Response courseImpact(TestClient client, Object courseId) {
		return client.get(coursePath(courseId) + "/delete-impact");
	}

	@Test
	@DisplayName("[courses/R7-S1] Students with a lesson open are counted once, in en and ru courses")
	void studentsWithALessonOpenAreCountedOnce() {
		// given a logged-in teacher A with the course "English B1" (instruction "en", target "en") with the lessons "Greetings", "Food" and "Travel", ten students assigned
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID food = createLesson(teacherA, english, "Food", 2);
		createLesson(teacherA, english, "Travel", 3);
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		UUID boris = teacherStudent(teacherA, "Борис", "boris@example.com");
		UUID vera = teacherStudent(teacherA, "Вера", "vera@example.com");
		UUID dina = teacherStudent(teacherA, "Дина", "dina@example.com");
		for (UUID student : List.of(anna, boris, vera, dina)) {
			assignCourse(english, student);
		}
		assignedStudents(teacherA, english, 6, "Student");
		// "Greetings" open for "Anna" and "Борис", "Food" open for "Anna" and "Вера", and "Travel" open for nobody
		createAccess(english, anna, greetings);
		createAccess(english, boris, greetings);
		createAccess(english, anna, food);
		createAccess(english, vera, food);
		// and the course "Литература 9 класс" (instruction "ru", no target) with the lesson "Басни Крылова" open for "Анна Иванова" only, and "Борис" assigned to it with no lesson open
		UUID literature = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID fables = createLesson(teacherA, literature, "Басни Крылова", 1);
		UUID annaIvanova = teacherStudent(teacherA, "Анна Иванова", "anna.ivanova@example.com");
		assignCourse(literature, annaIvanova);
		assignCourse(literature, boris);
		createAccess(literature, annaIvanova, fables);
		// and answers: "Anna" has answers in "Greetings", "Борис" has none, and "Дина" has answers in "Food" but has had the access removed
		UUID greetingsItem = noteItem(teacherA, createPart(teacherA, greetings, "Warm-up", 1), "Hello", 1);
		UUID foodItem = noteItem(teacherA, createPart(teacherA, food, "Menu", 1), "Menu", 1);
		createAnswer(anna, greetingsItem);
		createAccess(english, dina, food);
		createAnswer(dina, foodItem);
		jdbc.sql("delete from lesson_access where student_id = :student").param("student", dina).update();
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A reads the delete impact of "English B1" and of "Литература 9 класс"
		var englishResponse = courseImpact(teacher, english);
		var literatureResponse = courseImpact(teacher, literature);

		// then the responses are 200 with affectedStudents 3 and 1, and each body has exactly the one property affectedStudents
		assertAffected(englishResponse, 3);
		assertAffected(literatureResponse, 1);
	}

	@Test
	@DisplayName("[courses/R7-S2] A course with nothing open counts zero")
	void aCourseWithNothingOpenCountsZero() {
		// given a logged-in teacher A with the course "English B1" with a lesson and two students assigned, the lesson closed for both
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		createLesson(teacherA, english, "Greetings", 1);
		assignedStudents(teacherA, english, 2, "Student");
		// and a course "Maths" with a lesson and no assigned student
		UUID maths = createCourse(teacherA, "Maths", "en", null);
		createLesson(teacherA, maths, "Algebra", 1);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A reads the delete impact of "English B1" and of "Maths"
		var englishResponse = courseImpact(teacher, english);
		var mathsResponse = courseImpact(teacher, maths);

		// then both responses are 200 with affectedStudents 0
		assertAffected(englishResponse, 0);
		assertAffected(mathsResponse, 0);
	}

	@Test
	@DisplayName("[courses/R7-S3] Removed access, other courses and other teachers are not counted")
	void removedAccessOtherCoursesAndOtherTeachersAreNotCounted() {
		// given a logged-in teacher A with the courses "English B1" and "Литература 9 класс"
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID teacherB = createTeacher("b@example.com", PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID literature = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID fables = createLesson(teacherA, literature, "Басни Крылова", 1);
		// the students "Anna", "Борис" and "Вера" assigned to both with a lesson open in each course for all three
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		UUID boris = teacherStudent(teacherA, "Борис", "boris@example.com");
		UUID vera = teacherStudent(teacherA, "Вера", "vera@example.com");
		for (UUID student : List.of(anna, boris, vera)) {
			assignCourse(english, student);
			assignCourse(literature, student);
			createAccess(english, student, greetings);
			createAccess(literature, student, fables);
		}
		// and teacher B with a course, a lesson and a student with the lesson open
		UUID grammar = createCourse(teacherB, "Грамматика", "ru", null);
		UUID cases = createLesson(teacherB, grammar, "Падежи", 1);
		UUID egor = teacherStudent(teacherB, "Егор", "egor@example.com");
		assignCourse(grammar, egor);
		createAccess(grammar, egor, cases);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A reads the impact of "English B1", then unassigns "Anna" from "English B1" and reads it again, then removes "Борис" and reads it again
		var first = courseImpact(teacher, english);
		var unassign = teacher.delete(coursePath(english) + "/students/" + anna);
		var second = courseImpact(teacher, english);
		var removal = teacher.delete("/api/teacher/students/" + boris);
		var third = courseImpact(teacher, english);

		// then the three reads are 200 with affectedStudents 3, 2 and 1
		unassign.then().statusCode(204);
		removal.then().statusCode(204);
		assertAffected(first, 3);
		assertAffected(second, 2);
		assertAffected(third, 1);
		// and the impact of "Литература 9 класс" is then 2 ("Anna" and "Вера"; "Борис" is removed)
		assertAffected(courseImpact(teacher, literature), 2);
		// and teacher B's access is still stored
		assertEquals(true, accessKeys().contains(key(grammar, egor, cases)));
	}

	@Test
	@DisplayName("[courses/R7-S4] Another teacher's, unknown and malformed ids are not found")
	void anotherTeachersUnknownAndMalformedIdsAreNotFound() {
		// given teacher A logged in with the course "English B1" with a lesson open for a student
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID teacherB = createTeacher("b@example.com", PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID anna = teacherStudent(teacherA, "Anna", "anna@example.com");
		assignCourse(english, anna);
		createAccess(english, anna, greetings);
		// and teacher B's course "Грамматика" with the lesson "Падежи" open for a student
		UUID grammar = createCourse(teacherB, "Грамматика", "ru", null);
		UUID cases = createLesson(teacherB, grammar, "Падежи", 1);
		UUID vera = teacherStudent(teacherB, "Вера", "vera@example.com");
		assignCourse(grammar, vera);
		createAccess(grammar, vera, cases);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A reads the delete impact of teacher B's course, of an unknown course id and of the course id "not-a-uuid"
		List<Response> responses = List.of(
				courseImpact(teacher, grammar),
				courseImpact(teacher, UUID.randomUUID()),
				courseImpact(teacher, "not-a-uuid"));

		// then all three responses are 404 NOT_FOUND with no errors property, none containing "Грамматика" or "Падежи", and no affectedStudents is returned
		for (Response response : responses) {
			assertNotFoundWithoutAffected(response);
			response.then()
					.body(not(containsString("Грамматика")))
					.body(not(containsString("Падежи")));
		}
	}

	@Test
	@DisplayName("[courses/R7-S5] Only active teachers read the impact, and role and session errors come first")
	void onlyActiveTeachersReadTheImpactAndRoleAndSessionErrorsComeFirst() {
		// given a course of teacher A with a lesson open for a student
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

		// when the admin, the student, teacher A and the client each read the impact of the course
		var adminResponse = courseImpact(admin, course);
		var studentResponse = courseImpact(student, course);
		var deactivatedResponse = courseImpact(deactivated, course);
		var anonymousResponse = courseImpact(anonymous, course);
		// and teacher B reads it without a CSRF token
		var teacherBResponse = courseImpact(teacherB, course);
		// and the admin and teacher A each read the course id "not-a-uuid"
		var adminMalformed = courseImpact(admin, "not-a-uuid");
		var deactivatedMalformed = courseImpact(deactivated, "not-a-uuid");

		// then the admin's and the student's responses are 403 FORBIDDEN
		for (Response response : List.of(adminResponse, studentResponse)) {
			response.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		}
		// and the deactivated teacher's and the client's are 401 UNAUTHENTICATED
		for (Response response : List.of(deactivatedResponse, anonymousResponse)) {
			response.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		}
		// and teacher B's response is 404 NOT_FOUND (the GET needs no CSRF token)
		assertNotFound(teacherBResponse);
		// and for the malformed id the admin's response is 403 and teacher A's is 401, neither is a 404
		adminMalformed.then().statusCode(403).body("code", equalTo("FORBIDDEN"));
		deactivatedMalformed.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
	}

	@Test
	@DisplayName("[courses/R7-S6] Reading the impact changes nothing and follows a later delete")
	void readingTheImpactChangesNothingAndFollowsALaterDelete() {
		// given a logged-in teacher A with a course with a lesson open for two students
		UUID teacherA = createTeacher("a@example.com", PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID lesson = createLesson(teacherA, course, "Greetings", 1);
		List<UUID> students = assignedStudents(teacherA, course, 2, "Student");
		for (UUID student : students) {
			createAccess(course, student, lesson);
		}
		// and the course's updatedAt, its lessons and both accesses recorded
		var courseBefore = readCourse(course);
		String lessonBefore = lessonState(lesson);
		var accessBefore = readAccess();
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A reads the impact twice, deletes the course, and reads the impact again
		var first = courseImpact(teacher, course);
		var second = courseImpact(teacher, course);
		// then the first two responses are 200 with affectedStudents 2
		assertAffected(first, 2);
		assertAffected(second, 2);
		// and, before the delete, the course, its updatedAt, its lessons and both accesses are exactly as recorded
		assertEquals(courseBefore, readCourse(course));
		assertEquals(lessonBefore, lessonState(lesson));
		assertEquals(accessBefore, readAccess());
		teacher.delete(coursePath(course)).then().statusCode(204);
		var last = courseImpact(teacher, course);
		// and the last response is 404 NOT_FOUND
		assertNotFound(last);
	}
}
