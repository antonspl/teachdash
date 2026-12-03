package com.teachdash.studentcontent.api;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

import com.teachdash.studentcontent.support.StudentContentApiTest;
import com.teachdash.support.TestClient;

/** student-content R1. */
class ListStudentCoursesTest extends StudentContentApiTest {

	private static String courseAssignment(Object courseId, Object studentId) {
		return "/api/teacher/courses/" + courseId + "/students/" + studentId;
	}

	private static UUID courseId(int suffix) {
		return UUID.fromString("00000000-0000-0000-0000-00000000000" + suffix);
	}

	@Test
	@DisplayName("[student-content/R1-S1] Courses are listed most recently assigned first with the exact properties")
	void coursesAreListedMostRecentlyAssignedFirstWithTheExactProperties() {
		// given a logged-in student "Anna Smith" of teacher A
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID anna = teacherStudent(teacherA, "Anna Smith", "anna@example.com");
		// and the courses created in the order "Литература 9 класс", "Maths", "English B1"
		Instant base = Instant.now(clock);
		UUID literature = createCourse(teacherA, "Литература 9 класс", "ru", null, base);
		UUID maths = createCourse(teacherA, "Maths", "en", null, base.plus(Duration.ofMinutes(1)));
		UUID english = createCourse(teacherA, "English B1", "en", "en", base.plus(Duration.ofMinutes(2)));
		// and "English B1" assigned at the oldest time, "Maths" at a middle time and "Литература 9 класс" at the newest time
		assignCourse(english, anna, base.plus(Duration.ofHours(1)));
		assignCourse(maths, anna, base.plus(Duration.ofHours(2)));
		assignCourse(literature, anna, base.plus(Duration.ofHours(3)));
		TestClient student = loggedInAs("anna@example.com");

		// when Anna lists her courses
		Response response = listCourses(student);

		// then the response is 200 with no-store, the titles in order and every item with exactly the four properties
		List<String> titles = courseTitles(response);
		assertEquals(List.of("Литература 9 класс", "Maths", "English B1"), titles);
		// and each item has the course's own values, with targetLanguage present and null for the two courses without a target
		JsonNode body = tree(response);
		assertEquals(literature.toString(), body.get(0).get("id").asString());
		assertEquals("ru", body.get(0).get("instructionLanguage").asString());
		assertTrue(body.get(0).get("targetLanguage").isNull());
		assertEquals(maths.toString(), body.get(1).get("id").asString());
		assertEquals("en", body.get(1).get("instructionLanguage").asString());
		assertTrue(body.get(1).get("targetLanguage").isNull());
		assertEquals(english.toString(), body.get(2).get("id").asString());
		assertEquals("en", body.get(2).get("instructionLanguage").asString());
		assertEquals("en", body.get(2).get("targetLanguage").asString());
		// and there is no createdAt, teacherId or assignedAt anywhere in the body
		response.then().body(not(containsString("createdAt")))
				.body(not(containsString("teacherId")))
				.body(not(containsString("assignedAt")));
	}

	@Test
	@DisplayName("[student-content/R1-S2] Courses assigned at the same time are ordered by id")
	void coursesAssignedAtTheSameTimeAreOrderedById() {
		// given a logged-in student with three courses of teacher A assigned at the same time, with the fixed course ids ending in 0001, 0002 and 0003
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID student = teacherStudent(teacherA, "Anna", "anna@example.com");
		Instant created = Instant.now(clock);
		createCourse(courseId(1), teacherA, "First", "en", "en", created);
		createCourse(courseId(2), teacherA, "Second", "en", "en", created);
		createCourse(courseId(3), teacherA, "Third", "en", "en", created);
		// and assigned in the order 0002, 0003, 0001
		Instant assigned = created.plus(Duration.ofHours(1));
		assignCourse(courseId(2), student, assigned);
		assignCourse(courseId(3), student, assigned);
		assignCourse(courseId(1), student, assigned);
		TestClient client = loggedInAs("anna@example.com");

		// when the student lists their courses
		Response response = listCourses(client);

		// then the response is 200 with the three courses in the order of ids 0001, 0002, 0003
		assertEquals(List.of("First", "Second", "Third"), courseTitles(response));
		JsonNode body = tree(response);
		assertEquals(courseId(1).toString(), body.get(0).get("id").asString());
		assertEquals(courseId(2).toString(), body.get(1).get("id").asString());
		assertEquals(courseId(3).toString(), body.get(2).get("id").asString());
	}

	@Test
	@DisplayName("[student-content/R1-S3] Only the courses assigned to the student are listed")
	void onlyTheCoursesAssignedToTheStudentAreListed() {
		// given teacher A with the courses "English B1" and "Maths" and the students "Anna" (assigned to "English B1" only) and "Борис" (assigned to "Maths" only)
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID maths = createCourse(teacherA, "Maths", "en", null);
		assignedStudent(teacherA, english, "Anna", "anna@example.com");
		assignedStudent(teacherA, maths, "Борис", "boris@example.com");
		// and teacher B with the course "Грамматика" and the student "Вера" assigned to it
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID grammar = createCourse(teacherB, "Грамматика", "ru", "ru");
		assignedStudent(teacherB, grammar, "Вера", "vera@example.com");
		TestClient annaClient = loggedInAs("anna@example.com");
		TestClient borisClient = loggedInAs("boris@example.com");
		TestClient veraClient = loggedInAs("vera@example.com");

		// when "Anna" lists her courses, then "Борис", then "Вера"
		Response anna = listCourses(annaClient);
		Response boris = listCourses(borisClient);
		Response vera = listCourses(veraClient);

		// then "Anna" gets only "English B1", "Борис" gets only "Maths", "Вера" gets only "Грамматика"
		assertEquals(List.of("English B1"), courseTitles(anna));
		assertEquals(List.of("Maths"), courseTitles(boris));
		assertEquals(List.of("Грамматика"), courseTitles(vera));
		// and no response contains a title of a course that is not in its own list
		anna.then().body(not(containsString("Maths"))).body(not(containsString("Грамматика")));
		boris.then().body(not(containsString("English B1"))).body(not(containsString("Грамматика")));
		vera.then().body(not(containsString("English B1"))).body(not(containsString("Maths")));
	}

	@Test
	@DisplayName("[student-content/R1-S4] No assignments, a removed student and a student of a deactivated teacher get an empty list")
	void noAssignmentsARemovedStudentAndAStudentOfADeactivatedTeacherGetAnEmptyList() {
		// given teacher A with the students "Anna" and "Борис" assigned to the same course and "Вера" assigned to no course
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		assignedStudent(teacherA, course, "Anna", "anna@example.com");
		UUID boris = assignedStudent(teacherA, course, "Борис", "boris@example.com");
		teacherStudent(teacherA, "Вера", "vera@example.com");
		// and teacher B with a student "Дина" assigned to a course
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID courseB = createCourse(teacherB, "Грамматика", "ru", "ru");
		assignedStudent(teacherB, courseB, "Дина", "dina@example.com");
		TestClient annaClient = loggedInAs("anna@example.com");
		TestClient borisClient = loggedInAs("boris@example.com");
		TestClient veraClient = loggedInAs("vera@example.com");
		TestClient dinaClient = loggedInAs("dina@example.com");
		TestClient teacher = loggedInAs("a@example.com");
		TestClient admin = loggedInAdmin();

		// when "Вера" lists her courses
		Response vera = listCourses(veraClient);
		// and teacher A removes "Борис" as a student and "Борис" lists his courses
		var removal = teacher.delete("/api/teacher/students/" + boris);
		Response borisResponse = listCourses(borisClient);
		// and the admin deactivates teacher B and "Дина" lists her courses
		var deactivation = admin.post("/api/admin/teachers/" + teacherB + "/deactivate");
		Response dina = listCourses(dinaClient);
		// and "Anna" lists her courses
		Response anna = listCourses(annaClient);

		// then the responses for "Вера", "Борис" and "Дина" are 200 with an empty array and no-store
		assertEmptyList(vera);
		assertEmptyList(borisResponse);
		assertEmptyList(dina);
		removal.then().statusCode(204);
		deactivation.then().statusCode(204);
		// and the response for "Anna" has her course
		assertEquals(List.of("English B1"), courseTitles(anna));
	}

	@Test
	@DisplayName("[student-content/R1-S5] The list follows the teacher's assignments on the next read")
	void theListFollowsTheTeachersAssignmentsOnTheNextRead() {
		// given a logged-in student of teacher A with the course "English B1" assigned and the teacher's assignment endpoints, and a second course "Maths" not assigned
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		Instant created = Instant.now(clock);
		UUID english = createCourse(teacherA, "English B1", "en", "en", created);
		UUID maths = createCourse(teacherA, "Maths", "en", null, created.plusSeconds(1));
		UUID anna = assignedStudent(teacherA, english, "Anna", "anna@example.com");
		TestClient student = loggedInAs("anna@example.com");
		TestClient teacher = loggedInAs("a@example.com");

		// when the student lists their courses, the teacher assigns "Maths" a minute later, the student lists again, the teacher removes the assignment of "English B1", and the student lists a third time
		Response first = listCourses(student);
		testClock().advance(Duration.ofMinutes(1));
		var assign = teacher.put(courseAssignment(maths, anna));
		Response second = listCourses(student);
		var unassign = teacher.delete(courseAssignment(english, anna));
		Response third = listCourses(student);

		// then the three lists are "English B1"; "Maths" then "English B1"; and "Maths"
		assertEquals(List.of("English B1"), courseTitles(first));
		assign.then().statusCode(204);
		assertEquals(List.of("Maths", "English B1"), courseTitles(second));
		unassign.then().statusCode(204);
		assertEquals(List.of("Maths"), courseTitles(third));
	}

	@Test
	@DisplayName("[student-content/R1-S6] Only students read, and only with an active session")
	void onlyStudentsReadAndOnlyWithAnActiveSession() {
		// given a logged-in teacher A, a logged-in admin, a client with no session
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		TestClient teacher = loggedInAs("a@example.com");
		TestClient admin = loggedInAdmin();
		TestClient anonymous = newClient();
		// and a logged-in student with an assigned course
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID anna = assignedStudent(teacherA, course, "Anna", "anna@example.com");
		TestClient student = loggedInAs("anna@example.com");
		// and the student's session works while the account is active
		Response whileActive = listCourses(student);
		// and the account is then set inactive directly in the database
		setInactive(anna);

		// when teacher A, the admin and the client each list the courses, and the student lists them with the old session
		Response teacherResponse = listCourses(teacher);
		Response adminResponse = listCourses(admin);
		Response anonymousResponse = listCourses(anonymous);
		Response inactive = listCourses(student);

		// then the student's session was valid while the account was active
		assertEquals(List.of("English B1"), courseTitles(whileActive));
		// and the teacher's and the admin's responses are 403 FORBIDDEN
		assertForbidden(teacherResponse);
		assertForbidden(adminResponse);
		// and the client's and the student's responses are 401 UNAUTHENTICATED
		assertUnauthenticated(anonymousResponse);
		assertUnauthenticated(inactive);
	}
}
