package com.teachdash.homework.api;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.homework.support.StudentHomeworkApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

/** homework R4-S4 and R5-S4: scoping to the student, one 404 for every miss, and the refusals of the other roles. */
class StudentHomeworkRefusalsApiTest extends StudentHomeworkApiTest {

	private static final String ANNA_TITLE = "Неделя Анны";

	private static final String BORIS_TITLE = "Неделя Бориса";

	private static final String ANNA_INSTRUCTION = "Инструкция Анны";

	private static final String BORIS_INSTRUCTION = "Инструкция Бориса";

	/** A student with a homework of one item in a course of the teacher. */
	private record Pupil(
			UUID id,
			UUID homework) {
	}

	private Pupil pupil(UUID teacher, UUID course, UUID part, String name, String email, String title,
			String instruction, String status) {
		UUID student = assignedStudent(teacher, course, name, email);
		UUID item = createGapFillItem(teacher, part, title, (int) countRows("items") + 1, 1, gap("cat"));
		UUID homework = createHomework(teacher, course, student, title, instruction, "2026-03-20", status,
				Instant.now(clock), item);
		return new Pupil(student, homework);
	}

	@Test
	@DisplayName("[homework/R4-S4] Another student's, an unknown and a malformed homework are one 404, and a teacher, an admin and a visitor are refused")
	void anotherStudentsUnknownAndMalformedHomeworkAreOne404() {
		// given teacher A with the students "Anna" and "Boris" assigned to a course with a homework each
		UUID teacherA = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacherA, "English B1", "en", "en");
		UUID part = createPart(teacherA, createLesson(teacherA, course, "Greetings", 1), "Hello", 1);
		Pupil anna = pupil(teacherA, course, part, "Anna", "anna@example.com", ANNA_TITLE, ANNA_INSTRUCTION, "new");
		Pupil boris = pupil(teacherA, course, part, "Boris", "boris@example.com", BORIS_TITLE, BORIS_INSTRUCTION,
				"new");
		// and teacher B with a student "Глеб" with a homework
		UUID teacherB = createTeacher("b@example.com", TEACHER_PASSWORD);
		UUID courseB = createCourse(teacherB, "Грамматика", "ru", null);
		UUID partB = createPart(teacherB, createLesson(teacherB, courseB, "Глагол", 1), "Часть", 1);
		Pupil gleb = pupil(teacherB, courseB, partB, "Глеб", "gleb@example.com", "Неделя Глеба", "Инструкция Глеба",
				"new");
		// and a student "Вера" of teacher A with a homework and a valid session whom teacher A then removes
		Pupil vera = pupil(teacherA, course, part, "Вера", "vera@example.com", "Неделя Веры", "Инструкция Веры",
				"new");
		TestClient veraClient = loggedInAs("vera@example.com");
		TestClient teacherAClient = loggedInAs("a@example.com");
		teacherAClient.delete("/api/teacher/students/" + vera.id()).then().statusCode(204);
		// and a student "Ян" of teacher B with a homework and a valid session, whose teacher B the admin then deactivates
		Pupil yan = pupil(teacherB, courseB, partB, "Ян", "yan@example.com", "Неделя Яна", "Инструкция Яна", "new");
		TestClient yanClient = loggedInAs("yan@example.com");
		TestClient admin = loggedInAdmin();
		TestClient teacherBClient = loggedInAs("b@example.com");
		admin.post("/api/admin/teachers/" + teacherB + "/deactivate").then().statusCode(204);
		// and a client with no session
		TestClient visitor = newClient();
		TestClient annaClient = loggedInAs("anna@example.com");

		// when "Anna" reads Boris's, Глеб's, an unknown, "abc" and "123", and "Вера" and "Ян" list and read their own
		Response borisRead = readHomework(annaClient, boris.homework());
		Response glebRead = readHomework(annaClient, gleb.homework());
		Response unknownRead = readHomework(annaClient, UUID.randomUUID());
		Response abcRead = readHomework(annaClient, "abc");
		Response numberRead = readHomework(annaClient, "123");
		Response veraList = listHomework(veraClient);
		Response veraRead = readHomework(veraClient, vera.homework());
		Response yanList = listHomework(yanClient);
		Response yanRead = readHomework(yanClient, yan.homework());
		// and teacher A and the admin send the list and the read of Anna's, deactivated teacher B and the client send both
		List<Response> refused = List.of(
				listHomework(teacherAClient), readHomework(teacherAClient, anna.homework()),
				listHomework(admin), readHomework(admin, anna.homework()));
		Response teacherBList = listHomework(teacherBClient);
		Response teacherBRead = readHomework(teacherBClient, anna.homework());
		Response visitorList = listHomework(visitor);
		Response visitorRead = readHomework(visitor, anna.homework());
		Response annaList = listHomework(annaClient);

		// then Anna's five responses and the reads of "Вера" and of "Ян" are 404 NOT_FOUND with equal bodies
		assertSameNotFound(borisRead, glebRead, unknownRead, abcRead, numberRead, veraRead, yanRead);
		// and the lists of "Вера" and "Ян" are 200 []
		okList(veraList, 0);
		okList(yanList, 0);
		// and none of them contains a title or an instruction of another student
		for (Response response : List.of(borisRead, glebRead, unknownRead, abcRead, numberRead, veraRead, yanRead)) {
			response.then().body(not(containsString(BORIS_TITLE))).body(not(containsString(ANNA_TITLE)))
					.body(not(containsString(BORIS_INSTRUCTION))).body(not(containsString(ANNA_INSTRUCTION)));
		}
		// and teacher A's and the admin's are 403 FORBIDDEN, deactivated teacher B's and the client's are 401 UNAUTHENTICATED
		refused.forEach(StudentHomeworkRefusalsApiTest::assertForbidden);
		assertUnauthenticated(teacherBList);
		assertUnauthenticated(teacherBRead);
		assertUnauthenticated(visitorList);
		assertUnauthenticated(visitorRead);
		// and Anna's list holds only her homework
		JsonNode list = okList(annaList, 1);
		assertEquals(anna.homework().toString(), list.get(0).get("id").asString());
		assertEquals(ANNA_TITLE, list.get(0).get("title").asString());
	}

	@Test
	@DisplayName("[homework/R5-S4] Another student's, an unknown and a malformed homework are one 404 before the status check, and a teacher, an admin and a visitor are refused")
	void aSendOfAnotherStudentsUnknownAndMalformedHomeworkIsOne404() {
		// given teacher A with the students "Anna" and "Boris" assigned to a course, Boris's homework on review and Anna's new
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "en", "en");
		UUID part = createPart(teacher, createLesson(teacher, course, "Greetings", 1), "Hello", 1);
		Pupil anna = pupil(teacher, course, part, "Anna", "anna@example.com", ANNA_TITLE, ANNA_INSTRUCTION, "new");
		Pupil boris = pupil(teacher, course, part, "Boris", "boris@example.com", BORIS_TITLE, BORIS_INSTRUCTION,
				"on review");
		// and a student "Вера" of teacher A with a new homework and a valid session whom teacher A then removes
		Pupil vera = pupil(teacher, course, part, "Вера", "vera@example.com", "Неделя Веры", "Инструкция Веры",
				"new");
		TestClient veraClient = loggedInAs("vera@example.com");
		TestClient teacherClient = loggedInAs("a@example.com");
		teacherClient.delete("/api/teacher/students/" + vera.id()).then().statusCode(204);
		// and an admin and a client with no session
		TestClient admin = loggedInAdmin();
		TestClient visitor = newClient();
		TestClient annaClient = loggedInAs("anna@example.com");
		List<HomeworkRow> homeworkBefore = readAllHomework();
		List<HomeworkItemRow> itemsBefore = readAllHomeworkItems();

		// when "Anna" sends Boris's homework, an unknown id, "abc" and "123"; "Вера" sends hers; teacher A and the admin send Anna's; the client sends
		Response borisSend = sendHomework(annaClient, boris.homework());
		Response unknownSend = sendHomework(annaClient, UUID.randomUUID());
		Response abcSend = sendHomework(annaClient, "abc");
		Response numberSend = sendHomework(annaClient, "123");
		Response veraSend = sendHomework(veraClient, vera.homework());
		Response teacherSend = sendHomework(teacherClient, anna.homework());
		Response adminSend = sendHomework(admin, anna.homework());
		Response visitorSend = sendHomework(visitor, anna.homework());

		// then Anna's four responses and "Вера"'s are 404 NOT_FOUND with equal bodies
		assertSameNotFound(borisSend, unknownSend, abcSend, numberSend, veraSend);
		// and the teacher's and the admin's are 403 FORBIDDEN, the client's is 401 UNAUTHENTICATED
		assertForbidden(teacherSend);
		assertForbidden(adminSend);
		assertUnauthenticated(visitorSend);
		// and no row has changed
		assertEquals(homeworkBefore, readAllHomework());
		assertEquals(itemsBefore, readAllHomeworkItems());
	}
}
