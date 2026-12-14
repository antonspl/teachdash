package com.teachdash.live.api;

import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertAll;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Callable;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.live.support.LiveSessionApiTest;
import com.teachdash.support.Parallel;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

class LiveSessionStartApiTest extends LiveSessionApiTest {

	@Test
	@DisplayName("[live-lesson/R1-S1] Start a session on an English lesson with two students")
	void startOnAnEnglishLessonWithTwoStudents() {
		// given a logged-in teacher A with the course "English B1", its lesson "Past simple", the students "Boris" and "anna" assigned with the lesson open for both, and the clock fixed
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID boris = openStudent(english, "Boris", "boris@example.com");
		UUID anna = openStudent(english, "anna", "anna@example.com");
		TestClient client = loggedInAs("a@example.com");
		Instant now = Instant.now(clock);

		// when teacher A starts a session on the lesson with the ids of "Boris" and "anna"
		Response response = start(client, english.course(), english.lesson(), boris, anna);

		// then the response is 201 with the ids, startedAt of the clock, endedAt null and the participants in order
		response.then().statusCode(201);
		assertSession(response, english.course(), english.lesson(), now, null, "anna", "Boris");
		// and exactly one session and two participants are stored, and the lesson is not copied
		assertAll(
				() -> assertEquals(1, countSessions()),
				() -> assertEquals(2, countParticipants()),
				() -> assertEquals(1, countRows("lessons")),
				() -> assertEquals(0, countRows("parts")));
	}

	@Test
	@DisplayName("[live-lesson/R1-S2] Start a session on a Russian course with Cyrillic names")
	void startOnARussianCourseWithCyrillicNames() {
		// given a logged-in teacher A with the course "Литература 9 класс" (instruction "ru", no target), its lesson "Падежи и склонения", and three students with the lesson open
		UUID teacherA = teacher("Teacher A", "a@example.com");
		UUID course = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID lesson = createLesson(teacherA, course, "Падежи и склонения", 1);
		UUID yana = openStudent(teacherA, course, lesson, "Яна Орлова", "yana@example.com");
		UUID yolka = openStudent(teacherA, course, lesson, "Ёлка", "yolka@example.com");
		UUID anna = openStudent(teacherA, course, lesson, "Анна Иванова", "anna@example.com");
		TestClient client = loggedInAs("a@example.com");
		Instant now = Instant.now(clock);

		// when teacher A starts a session on the lesson with the three student ids
		Response response = start(client, course, lesson, yana, yolka, anna);

		// then the response is 201 with the participants in order, named as the students are
		response.then().statusCode(201);
		assertSession(response, course, lesson, now, null, "Анна Иванова", "Ёлка", "Яна Орлова");
	}

	@Test
	@DisplayName("[live-lesson/R1-S3] The number of students is limited to 30")
	void theNumberOfStudentsIsLimitedTo30() {
		// given teacher A with a course, a lesson and 31 students with the lesson open, and a second teacher A2 with 30
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching teachingA = teaching(teacherA, "English B1", "Past simple");
		List<UUID> studentsA = new ArrayList<>();
		for (int i = 0; i < 31; i++) {
			studentsA.add(openStudent(teachingA, "Student " + i, "sa" + i + "@example.com"));
		}
		UUID teacherA2 = teacher("Teacher A2", "a2@example.com");
		Teaching teachingA2 = teaching(teacherA2, "English B2", "Present simple");
		List<UUID> studentsA2 = new ArrayList<>();
		for (int i = 0; i < 30; i++) {
			studentsA2.add(openStudent(teachingA2, "Pupil " + i, "sb" + i + "@example.com"));
		}
		TestClient clientA = loggedInAs("a@example.com");
		TestClient clientA2 = loggedInAs("a2@example.com");

		// when teacher A starts a session with all 31 students, and teacher A2 with all 30
		Response tooMany = start(clientA, teachingA.course(), teachingA.lesson(), studentsA.toArray());
		Response allowed = start(clientA2, teachingA2.course(), teachingA2.lesson(), studentsA2.toArray());

		// then teacher A's response is 400 TOO_LONG at studentIds and nothing is stored for A
		assertFieldError(tooMany, "studentIds", "TOO_LONG");
		assertEquals(0, jdbc.sql("select count(*) from live_sessions where teacher_id = :t")
				.param("t", teacherA).query(Long.class).single());
		// and teacher A2's response is 201 with 30 participants
		allowed.then().statusCode(201);
		assertEquals(30, json(allowed).get("participants").size());
	}

	@Test
	@DisplayName("[live-lesson/R1-S4] A malformed body is rejected with field errors")
	void aMalformedBodyIsRejectedWithFieldErrors() {
		// given a logged-in teacher A with a course, a lesson and a student "Anna" assigned with the lesson open
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		TestClient client = loggedInAs("a@example.com");
		String c = "\"courseId\":\"" + english.course() + "\"";
		String l = "\"lessonId\":\"" + english.lesson() + "\"";
		String a = "\"" + anna + "\"";

		// when teacher A starts a session with each of the ten malformed bodies
		List<Response> responses = new ArrayList<>();
		responses.add(start(client, "{" + c + "," + l + "}"));
		responses.add(start(client, "{" + c + "," + l + ",\"studentIds\":null}"));
		responses.add(start(client, "{" + c + "," + l + ",\"studentIds\":\"" + anna + "\"}"));
		responses.add(start(client, "{" + c + "," + l + ",\"studentIds\":[]}"));
		responses.add(start(client, "{" + c + "," + l + ",\"studentIds\":[" + a + "," + a + "]}"));
		responses.add(start(client, "{" + c + "," + l + ",\"studentIds\":[" + a + ",null]}"));
		responses.add(start(client, "{" + c + "," + l + ",\"studentIds\":[" + a + ",{}]}"));
		responses.add(start(client, "{" + l + ",\"studentIds\":[" + a + "]}"));
		responses.add(start(client, "{\"courseId\":null," + l + ",\"studentIds\":[" + a + "]}"));
		responses.add(start(client, "{" + c + ",\"studentIds\":[" + a + "]}"));

		// then each response is 400 VALIDATION_FAILED with the field error of the scenario
		assertAll(
				() -> assertFieldError(responses.get(0), "studentIds", "REQUIRED"),
				() -> assertFieldError(responses.get(1), "studentIds", "REQUIRED"),
				() -> assertFieldError(responses.get(2), "studentIds", "INVALID_TYPE"),
				() -> assertFieldError(responses.get(3), "studentIds", "REQUIRED"),
				() -> assertFieldError(responses.get(4), "studentIds", "INVALID_FORMAT"),
				() -> assertFieldError(responses.get(5), "studentIds", "INVALID_FORMAT"),
				() -> assertFieldError(responses.get(6), "studentIds[1]", "INVALID_TYPE"),
				() -> assertFieldError(responses.get(7), "courseId", "REQUIRED"),
				() -> assertFieldError(responses.get(8), "courseId", "REQUIRED"),
				() -> assertFieldError(responses.get(9), "lessonId", "REQUIRED"));
		// and no session is stored
		assertEquals(0, countSessions());
	}

	@Test
	@DisplayName("[live-lesson/R1-S5] Another teacher's, unknown and malformed ids are not found")
	void anotherTeachersUnknownAndMalformedIdsAreNotFound() {
		// given teacher A with two courses, a lesson in each, a student "Anna" with the lesson open, and the other people and data of the scenario
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID literature = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID grammar = createLesson(teacherA, literature, "Грамматика", 1);
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID teacherB = teacher("Teacher B", "b@example.com");
		Teaching maths = teaching(teacherB, "Maths", "Алгебра");
		UUID boris = assignedStudent(teacherB, maths.course(), "Борис", "boris@example.com");
		UUID vera = createUser("STUDENT", "Вера", "vera@example.com", null, true);
		UUID gleb = createUser("STUDENT", "Глеб", "gleb@example.com", null, true);
		assignStudent(teacherA, gleb);
		UUID admin = createAdmin("admin@example.com", "admin-password-1");
		TestClient client = loggedInAs("a@example.com");

		// when teacher A starts a session with the thirteen bodies of the scenario
		List<Response> responses = new ArrayList<>();
		responses.add(start(client, maths.course(), english.lesson(), anna));
		responses.add(start(client, UUID.randomUUID(), english.lesson(), anna));
		responses.add(start(client, "not-a-uuid", english.lesson(), anna));
		responses.add(start(client, english.course(), maths.lesson(), anna));
		responses.add(start(client, english.course(), UUID.randomUUID(), anna));
		responses.add(start(client, english.course(), "not-a-uuid", anna));
		responses.add(start(client, english.course(), grammar, anna));
		for (Object other : List.of(boris, vera, gleb, admin, UUID.randomUUID(), "not-a-uuid")) {
			responses.add(start(client, english.course(), english.lesson(), anna, other));
		}

		// then all thirteen responses are 404 NOT_FOUND with no errors and none names the other data
		assertEquals(13, responses.size());
		for (Response response : responses) {
			response.then().statusCode(404)
					.body("code", equalTo("NOT_FOUND"))
					.body("$", not(hasKey("errors")));
			for (String hidden : List.of("Борис", "Вера", "Глеб", "Алгебра", "Maths", "Грамматика")) {
				assertEquals(false, response.asString().contains(hidden), hidden);
			}
		}
		// and no session is stored
		assertEquals(0, countSessions());
	}

	@Test
	@DisplayName("[live-lesson/R1-S6] A student without the lesson open refuses the whole start")
	void aStudentWithoutTheLessonOpenRefusesTheWholeStart() {
		// given teacher A with a course, a lesson, "Anna" with the lesson open and "Борис" assigned with it closed
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID boris = assignedStudent(teacherA, english.course(), "Борис", "boris@example.com");
		TestClient client = loggedInAs("a@example.com");

		// when teacher A starts a session with both
		Response refused = start(client, english.course(), english.lesson(), anna, boris);

		// then the response is 409 LESSON_NOT_OPEN and nothing is stored
		assertConflict(refused, "LESSON_NOT_OPEN");
		assertEquals(0, countSessions());
		assertEquals(0, countParticipants());
		// and after teacher A opens the lesson for "Борис" the same start returns 201
		open(client, english.course(), boris, english.lesson()).then().statusCode(204);
		start(client, english.course(), english.lesson(), anna, boris).then().statusCode(201);
	}

	@Test
	@DisplayName("[live-lesson/R1-S7] A second session is refused while one is active")
	void aSecondSessionIsRefusedWhileOneIsActive() {
		// given teacher A with two lessons open for "Anna" and "Борис", an active session on the first lesson with "Anna", and teacher B with an own lesson and student
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching first = teaching(teacherA, "English B1", "Past simple");
		UUID second = anotherLesson(first, "Present perfect");
		UUID anna = openStudent(first, "Anna", "anna@example.com");
		UUID boris = assignedStudent(teacherA, first.course(), "Борис", "boris@example.com");
		createAccess(first.course(), boris, first.lesson());
		createAccess(first.course(), boris, second);
		UUID existing = activeSession(first, anna);
		UUID teacherB = teacher("Teacher B", "b@example.com");
		Teaching maths = teaching(teacherB, "Maths", "Algebra");
		UUID glen = openStudent(maths, "Glen", "glen@example.com");
		TestClient clientA = loggedInAs("a@example.com");
		TestClient clientB = loggedInAs("b@example.com");

		// when teacher A starts a session on the second lesson with "Борис", and teacher B starts a session
		Response refused = start(clientA, first.course(), second, boris);
		Response other = start(clientB, maths.course(), maths.lesson(), glen);

		// then teacher A's response is 409 LIVE_SESSION_ACTIVE with no errors and only the first session is stored for A
		assertConflict(refused, "LIVE_SESSION_ACTIVE");
		assertEquals(List.of(existing), readSessions().stream()
				.filter(row -> row.teacherId().equals(teacherA)).map(SessionRow::id).toList());
		// and teacher B's response is 201
		other.then().statusCode(201);
	}

	@Test
	@DisplayName("[live-lesson/R1-S8] Two starts at the same time give one session")
	void twoStartsAtTheSameTimeGiveOneSession() throws Exception {
		// given teacher A with a course, a lesson and "Anna" with the lesson open, and no session
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		TestClient first = loggedInAs("a@example.com");
		TestClient second = first.snapshot();

		// when teacher A sends two starts with the same body at the same time
		List<Callable<Response>> calls = List.of(
				() -> start(first, english.course(), english.lesson(), anna),
				() -> start(second, english.course(), english.lesson(), anna));
		List<Response> responses = Parallel.run(calls);

		// then one response is 201 and the other is 409 LIVE_SESSION_ACTIVE, none is a 500
		List<Integer> statuses = responses.stream().map(Response::statusCode).sorted().toList();
		assertEquals(List.of(201, 409), statuses);
		Response conflict = responses.stream().filter(r -> r.statusCode() == 409).findFirst().orElseThrow();
		assertConflict(conflict, "LIVE_SESSION_ACTIVE");
		// and exactly one active session of teacher A is stored
		assertEquals(1, countActiveSessionsOf(teacherA));
	}

	@Test
	@DisplayName("[live-lesson/R1-S9] Only active teachers start, and a write needs the CSRF token")
	void onlyActiveTeachersStartAndAWriteNeedsTheCsrfToken() {
		// given a course, a lesson and a student with the lesson open of teacher A, and the logged-in admin, student, deactivated teacher A, a client with no session and teacher B
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		createAdmin("admin@example.com", "admin-password-1");
		teacher("Teacher B", "b@example.com");
		TestClient admin = loggedInAs("admin@example.com");
		TestClient student = loggedInAs("anna@example.com");
		TestClient deactivated = loggedInAs("a@example.com");
		deactivate(teacherA);
		TestClient anonymous = newClient();
		TestClient noCsrf = loggedInAs("b@example.com").withoutCsrfHeader();

		// when each of them starts a session on the lesson
		Response adminResponse = start(admin, english.course(), english.lesson(), anna);
		Response studentResponse = start(student, english.course(), english.lesson(), anna);
		Response deactivatedResponse = start(deactivated, english.course(), english.lesson(), anna);
		Response anonymousResponse = start(anonymous, english.course(), english.lesson(), anna);
		Response csrfResponse = start(noCsrf, english.course(), english.lesson(), anna);

		// then the responses are 403, 403, 401, 401 and 403 CSRF_INVALID, and no session is stored
		assertForbidden(adminResponse);
		assertForbidden(studentResponse);
		assertUnauthenticated(deactivatedResponse);
		assertUnauthenticated(anonymousResponse);
		assertCsrf(csrfResponse);
		assertEquals(0, countSessions());
	}

	@Test
	@DisplayName("[live-lesson/R1-S10] Checks run in a fixed order")
	void checksRunInAFixedOrder() {
		// given a logged-in admin, teacher A who is then deactivated, and teacher B with an own course, lessons and two students, one of them in an active session, and a lesson of teacher A's
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching teachingA = teaching(teacherA, "English B1", "Past simple");
		createAdmin("admin@example.com", "admin-password-1");
		UUID teacherB = teacher("Teacher B", "b@example.com");
		Teaching teachingB = teaching(teacherB, "Maths", "Algebra");
		UUID closedLesson = anotherLesson(teachingB, "Geometry");
		UUID busy = openStudent(teachingB, "Busy", "busy@example.com");
		UUID late = openStudent(teachingB, "Late", "late@example.com");
		createAccess(teachingB.course(), busy, closedLesson);
		UUID active = activeSession(teachingB, busy);
		TestClient admin = loggedInAs("admin@example.com");
		TestClient deactivated = loggedInAs("a@example.com");
		deactivate(teacherA);
		TestClient clientB = loggedInAs("b@example.com");
		String malformed = "{\"courseId\":\"not-a-uuid\",\"lessonId\":\"not-a-uuid\",\"studentIds\":[]}";

		// when the admin and teacher A start with an empty studentIds and malformed ids, and teacher B starts three times
		Response adminResponse = start(admin, malformed);
		Response deactivatedResponse = start(deactivated, malformed);
		Response invalid = start(clientB, teachingB.course(), teachingA.lesson());
		Response hidden = start(clientB, teachingB.course(), teachingA.lesson(), busy);
		Response conflict = start(clientB, teachingB.course(), closedLesson, busy, late);

		// then the responses are 403, 401, 400 VALIDATION_FAILED, 404 NOT_FOUND and 409 LIVE_SESSION_ACTIVE
		assertForbidden(adminResponse);
		assertUnauthenticated(deactivatedResponse);
		assertFieldError(invalid, "studentIds", "REQUIRED");
		hidden.then().statusCode(404).body("code", equalTo("NOT_FOUND"));
		assertConflict(conflict, "LIVE_SESSION_ACTIVE");
		// and no new session is stored
		assertEquals(List.of(active), readSessions().stream().map(SessionRow::id).toList());
	}
}
