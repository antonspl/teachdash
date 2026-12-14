package com.teachdash.homework.api;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.homework.support.HomeworkReviewApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

/** homework R9: the teacher reads the count of homework waiting for review. */
class HomeworkWaitingApiTest extends HomeworkReviewApiTest {

	private static final List<String> STUDENT_KEYS = List.of("count", "courses", "studentId");
	private static final List<String> COURSE_KEYS = List.of("count", "courseId", "courseTitle");

	/** A student of a teacher with a fresh item in a lesson open for them in the course. */
	private record Pupil(
			UUID id,
			UUID course,
			UUID item) {
	}

	private Pupil pupil(UUID teacher, UUID course, String name, String email) {
		UUID student = assignedStudent(teacher, course, name, email);
		return new Pupil(student, course, openItem(teacher, course, student));
	}

	private UUID openItem(UUID teacher, UUID course, UUID student) {
		UUID lesson = createLesson(teacher, course, "Lesson " + UUID.randomUUID(), (int) countLessons(course) + 1);
		createAccess(course, student, lesson);
		return createGapFillItem(teacher, createPart(teacher, lesson, "Hello", 1), "Item", 1, 1, gap("cat"));
	}

	private UUID homework(UUID teacher, Pupil pupil, String status) {
		return homeworkOf(teacher, pupil.course(), pupil.id(), status, pupil.item());
	}

	private static JsonNode okWaiting(Response response) {
		response.then().statusCode(200).header("Cache-Control", containsString("no-store"));
		JsonNode body = tree(response);
		assertEquals(List.of("students", "total"), List.copyOf(keysOf(body)));
		return body;
	}

	private static void assertGroup(JsonNode student, UUID id, int count) {
		assertEquals(STUDENT_KEYS, List.copyOf(keysOf(student)));
		assertEquals(id.toString(), student.get("studentId").asString());
		assertEquals(count, student.get("count").asInt());
	}

	private static void assertCourse(JsonNode course, UUID id, String title, int count) {
		assertEquals(COURSE_KEYS, List.copyOf(keysOf(course)));
		assertEquals(id.toString(), course.get("courseId").asString());
		assertEquals(title, course.get("courseTitle").asString());
		assertEquals(count, course.get("count").asInt());
	}

	@Test
	@DisplayName("[homework/R9-S1] The count groups the on-review homework by student and course in name and title order, in en and ru")
	void theCountGroupsByStudentAndCourseInNameAndTitleOrder() {
		// given teacher A with the courses "English B1" and "Литература 9 класс" and the students of the scenario
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID english = createCourse(teacher, "English B1", "en", "en");
		UUID literature = createCourse(teacher, "Литература 9 класс", "ru", null);
		Pupil boris = pupil(teacher, english, "Борис Орлов", "boris@example.com");
		assignCourse(literature, boris.id());
		Pupil borisLiterature = new Pupil(boris.id(), literature, openItem(teacher, literature, boris.id()));
		Pupil anna = pupil(teacher, english, "Anna Smith", "anna@example.com");
		Pupil lowerOne = pupil(teacher, english, "anna smith", "anna1@example.com");
		Pupil lowerTwo = pupil(teacher, english, "anna smith", "anna2@example.com");
		Pupil eva = pupil(teacher, english, "eva", "eva@example.com");
		Pupil evaAccent = pupil(teacher, english, "Éva", "eva2@example.com");
		Pupil vera = pupil(teacher, english, "Вера", "vera@example.com");
		// and on review homework: one for each of the students but "Вера", and 2 more for "Борис Орлов" in "English B1"
		for (Pupil pupil : List.of(borisLiterature, anna, lowerOne, lowerTwo, eva, evaAccent)) {
			homework(teacher, pupil, "on review");
		}
		homework(teacher, boris, "on review");
		homework(teacher, boris, "on review");
		// and "Вера" with homework of the statuses new, returned and completed only
		for (String status : List.of("new", "returned", "completed")) {
			homework(teacher, vera, status);
		}
		// and teacher B with a student and an on review homework
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID courseB = createCourse(teacherB, "Грамматика", "ru", null);
		homework(teacherB, pupil(teacherB, courseB, "Anna Smith", "annab@example.com"), "on review");
		TestClient client = loggedInAs("a@example.com");

		// when teacher A reads GET /api/teacher/homework/waiting
		Response response = client.get(waitingPath());

		// then it is 200 with no-store and total 8
		JsonNode body = okWaiting(response);
		assertEquals(8, body.get("total").asInt());
		// and the students are in the order "anna smith" (smaller id), "anna smith" (larger id), "Anna Smith", "eva", "Éva", "Борис Орлов"
		List<UUID> lowers = new ArrayList<>(List.of(lowerOne.id(), lowerTwo.id()));
		lowers.sort((x, y) -> x.toString().compareTo(y.toString()));
		JsonNode students = body.get("students");
		assertEquals(6, students.size());
		assertGroup(students.get(0), lowers.get(0), 1);
		assertGroup(students.get(1), lowers.get(1), 1);
		assertGroup(students.get(2), anna.id(), 1);
		assertGroup(students.get(3), eva.id(), 1);
		assertGroup(students.get(4), evaAccent.id(), 1);
		// and "Борис Орлов" has count 3 and the courses ("English B1", 2) and ("Литература 9 класс", 1)
		assertGroup(students.get(5), boris.id(), 3);
		JsonNode courses = students.get(5).get("courses");
		assertEquals(2, courses.size());
		assertCourse(courses.get(0), english, "English B1", 2);
		assertCourse(courses.get(1), literature, "Литература 9 класс", 1);
		assertEquals(1, students.get(0).get("courses").size());
		assertCourse(students.get(0).get("courses").get(0), english, "English B1", 1);
	}

	@Test
	@DisplayName("[homework/R9-S2] The count is empty when nothing waits and follows the send, the return, the completion and the removal")
	void theCountFollowsTheSendTheReturnTheCompletionAndTheRemoval() {
		// given teacher A with "Anna" and "Boris" assigned to a course, a new homework of Boris with an item done and an on review homework of Anna with an item todo
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "en", "en");
		Pupil anna = pupil(teacher, course, "Anna", "anna@example.com");
		Pupil boris = pupil(teacher, course, "Boris", "boris@example.com");
		UUID annaHomework = homework(teacher, anna, "on review");
		UUID borisHomework = homework(teacher, boris, "new");
		setItemState(borisHomework, boris.item(), "done");
		TestClient client = loggedInAs("a@example.com");
		TestClient borisClient = loggedInAs("boris@example.com");
		TestClient annaClient = loggedInAs("anna@example.com");

		// when teacher A reads the count, Boris sends and A reads, A returns Anna's and reads, A completes Boris's and reads
		JsonNode first = okWaiting(client.get(waitingPath()));
		Response send = sendHomework(borisClient, borisHomework);
		JsonNode second = okWaiting(client.get(waitingPath()));
		Response returned = client.post(returnPath(course, anna.id(), annaHomework), VALID_COMMENT);
		JsonNode third = okWaiting(client.get(waitingPath()));
		Response state = putState(client, statePath(course, boris.id(), borisHomework, boris.item()), STATE_DONE);
		Response completed = client.post(completePath(course, boris.id(), borisHomework), VALID_COMMENT);
		JsonNode fourth = okWaiting(client.get(waitingPath()));
		// and Anna sends hers again and A reads, then A removes Anna's assignment to the course and reads
		Response sendAgain = sendHomework(annaClient, annaHomework);
		JsonNode fifth = okWaiting(client.get(waitingPath()));
		Response removed = client.delete("/api/teacher/courses/" + course + "/students/" + anna.id());
		JsonNode sixth = okWaiting(client.get(waitingPath()));

		// then the reads give total 1 (Anna), 2 (Anna and Boris), 1 (Boris), 0, 1 (Anna) and 0
		for (Response response : List.of(send, returned, state, completed, sendAgain)) {
			assertEquals(204, response.statusCode(), response.asString());
		}
		assertEquals(204, removed.statusCode(), removed.asString());
		assertEquals(List.of(1, 2, 1, 0, 1, 0), List.of(first.get("total").asInt(), second.get("total").asInt(),
				third.get("total").asInt(), fourth.get("total").asInt(), fifth.get("total").asInt(),
				sixth.get("total").asInt()));
		// and the groups follow the totals, the empty ones being []
		assertEquals(1, first.get("students").size());
		assertGroup(first.get("students").get(0), anna.id(), 1);
		assertEquals(2, second.get("students").size());
		assertGroup(second.get("students").get(0), anna.id(), 1);
		assertGroup(second.get("students").get(1), boris.id(), 1);
		assertEquals(1, third.get("students").size());
		assertGroup(third.get("students").get(0), boris.id(), 1);
		assertTrue(fourth.get("students").isArray());
		assertEquals(0, fourth.get("students").size());
		assertEquals(1, fifth.get("students").size());
		assertGroup(fifth.get("students").get(0), anna.id(), 1);
		assertTrue(sixth.get("students").isArray());
		assertEquals(0, sixth.get("students").size());
	}

	@Test
	@DisplayName("[homework/R9-S3] A student and an admin get 403, a deactivated teacher and a visitor get 401, and another teacher's homework is not counted")
	void rolesAreRefusedAndAnotherTeachersHomeworkIsNotCounted() {
		// given teacher A with a student and an on review homework, teacher B with a student and two on review homework
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID courseA = createCourse(teacherA, "Secret course A", "en", "en");
		Pupil studentA = pupil(teacherA, courseA, "Secret Student A", "studenta@example.com");
		homework(teacherA, studentA, "on review");
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID courseB = createCourse(teacherB, "Secret course B", "en", "en");
		Pupil studentB = pupil(teacherB, courseB, "Secret Student B", "studentb@example.com");
		homework(teacherB, studentB, "on review");
		homework(teacherB, studentB, "on review");
		// and an admin, a visitor and teacher C logged in and then deactivated
		createTeacher("c@example.com", TEACHER_PASSWORD);
		TestClient student = loggedInAs("studenta@example.com");
		TestClient admin = loggedInAdmin();
		TestClient visitor = newClient();
		TestClient teacherC = loggedInAs("c@example.com");
		deactivate(admin, "c@example.com");

		// when the student and the admin, then the visitor and teacher C, read the count, and teachers A and B read it
		List<Response> forbidden = List.of(student.get(waitingPath()), admin.get(waitingPath()));
		List<Response> unauthenticated = List.of(visitor.get(waitingPath()), teacherC.get(waitingPath()));
		JsonNode totalA = okWaiting(loggedInAs("a@example.com").get(waitingPath()));
		JsonNode totalB = okWaiting(loggedInAs("b@example.com").get(waitingPath()));

		// then the student and the admin get 403 and the visitor and teacher C get 401, with no name or title
		for (Response response : forbidden) {
			assertPlainError(response, 403, "FORBIDDEN");
			response.then().body(not(containsString("Secret")));
		}
		for (Response response : unauthenticated) {
			assertPlainError(response, 401, "UNAUTHENTICATED");
			response.then().body(not(containsString("Secret")));
		}
		// and teacher A's total is 1 and teacher B's 2
		assertEquals(1, totalA.get("total").asInt());
		assertEquals(2, totalB.get("total").asInt());
	}
}
