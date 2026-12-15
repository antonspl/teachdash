package com.teachdash.live.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.live.support.LiveEventApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

class LivePresenceReadApiTest extends LiveEventApiTest {

	private static final String STUDENT_PRESENCE = "/api/student/live-session/presence";

	private static final Set<String> TEACHER_KEYS = Set.of("participants", "teacherConnected");

	private static final Set<String> STUDENT_KEYS = Set.of("teacherConnected");

	private static final Set<String> ENTRY_KEYS = Set.of("studentId", "name", "connected");

	private static String teacherPresence(Object sessionId) {
		return START + "/" + sessionId + "/presence";
	}

	/** Opens the stream and waits for its first event, so the hub holds the stream before the next step. */
	private void connect(TestClient client, String path) {
		stream(client, path).awaitEvent("state");
	}

	/** The participants of the body as "name:connected" in the order given, each with exactly the three keys. */
	private static List<String> entries(JsonNode body) {
		List<String> entries = new ArrayList<>();
		for (JsonNode participant : body.get("participants")) {
			assertEquals(ENTRY_KEYS, keys(participant));
			entries.add(participant.get("name").asString() + ":" + participant.get("connected").asBoolean());
		}
		return entries;
	}

	@Test
	@DisplayName("[live-lesson/R9-S1] The teacher reads who is connected, ordered by name")
	void theTeacherReadsWhoIsConnectedOrderedByName() {
		// given an active session of teacher A with "Boris", "anna" and "Вера", open streams of "Boris", "Вера" and teacher A, and no stream of "anna"
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID boris = openStudent(english, "Boris", "boris@example.com");
		UUID anna = openStudent(english, "anna", "anna@example.com");
		UUID vera = openStudent(english, "Вера", "vera@example.com");
		UUID session = activeSession(english, boris, anna, vera);
		TestClient teacher = loggedInAs("a@example.com");
		connect(loggedInAs("boris@example.com"), STUDENT_EVENTS);
		connect(loggedInAs("vera@example.com"), STUDENT_EVENTS);
		connect(teacher, teacherEvents(session));

		// when teacher A reads /api/teacher/live-sessions/{id}/presence
		Response response = teacher.get(teacherPresence(session));

		// then the response is 200 with no-store and a body of exactly participants and teacherConnected true
		response.then().statusCode(200);
		assertNoStore(response);
		JsonNode body = json(response);
		assertEquals(TEACHER_KEYS, keys(body));
		assertEquals(true, body.get("teacherConnected").asBoolean());
		// and the participants "anna" (false), "Boris" (true) and "Вера" (true) in that order, each with exactly studentId, name and connected
		assertEquals(List.of("anna:false", "Boris:true", "Вера:true"), entries(body));
		assertEquals(anna.toString(), body.get("participants").get(0).get("studentId").asString());
	}

	@Test
	@DisplayName("[live-lesson/R9-S2] A student reads only whether the teacher is connected")
	void aStudentReadsOnlyWhetherTheTeacherIsConnected() {
		// given an active session of "Мария Петрова" with "Анна Иванова" and "Ёлка", an open stream of "Ёлка" and no stream of the teacher
		UUID teacher = teacher("Мария Петрова", "maria@example.com");
		UUID course = createCourse(teacher, "Литература 9 класс", "ru", null);
		UUID lesson = createLesson(teacher, course, "Падежи и склонения", 1);
		UUID anna = openStudent(teacher, course, lesson, "Анна Иванова", "anna@example.com");
		UUID elka = openStudent(teacher, course, lesson, "Ёлка", "elka@example.com");
		UUID session = createSession(teacher, course, lesson, Instant.now(clock), null, anna, elka);
		connect(loggedInAs("elka@example.com"), STUDENT_EVENTS);
		TestClient annaClient = loggedInAs("anna@example.com");

		// when "Анна Иванова" reads /api/student/live-session/presence, then the teacher opens her stream and she reads it again
		Response before = annaClient.get(STUDENT_PRESENCE);
		connect(loggedInAs("maria@example.com"), teacherEvents(session));
		Response after = annaClient.get(STUDENT_PRESENCE);

		// then both responses are 200 with no-store and a body of exactly teacherConnected, false then true
		List<Boolean> expected = List.of(false, true);
		List<Response> responses = List.of(before, after);
		for (int i = 0; i < responses.size(); i++) {
			Response response = responses.get(i);
			response.then().statusCode(200);
			assertNoStore(response);
			JsonNode body = json(response);
			assertEquals(STUDENT_KEYS, keys(body));
			assertEquals(expected.get(i), body.get("teacherConnected").asBoolean());
			// and no studentId, name or participants
			assertFalse(response.asString().contains("studentId") || response.asString().contains("Анна")
					|| response.asString().contains("Ёлка") || response.asString().contains("participants"),
					response.asString());
		}
	}

	@Test
	@DisplayName("[live-lesson/R9-S3] Others, ended and expired sessions and malformed ids give the same 404")
	void othersEndedAndExpiredSessionsAndMalformedIdsGiveTheSame404() {
		// given teacher A with an active session and "Anna", teacher B with a session and "Борис", an ended session of A, teacher E with an expired session, "Вера" in no session and "Глеб" whose session was ended
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		openStudent(english, "Вера", "vera@example.com");
		UUID gleb = openStudent(english, "Глеб", "gleb@example.com");
		Instant now = Instant.now(clock);
		UUID ended = createSession(teacherA, english.course(), english.lesson(), now.minus(Duration.ofHours(2)),
				now.minus(Duration.ofHours(1)), gleb);
		UUID own = activeSession(english, anna);
		UUID teacherB = teacher("Teacher B", "b@example.com");
		Teaching german = teaching(teacherB, "German A1", "Akkusativ");
		UUID foreign = activeSession(german, openStudent(german, "Борис", "boris@example.com"));
		UUID teacherE = teacher("Teacher E", "e@example.com");
		Teaching french = teaching(teacherE, "French A1", "Passé");
		UUID expired = createSession(teacherE, french.course(), french.lesson(), now.minus(Duration.ofHours(13)), null);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A reads B's session, an unknown id, the ended session and "not-a-uuid", E reads her expired one, and "Вера" and "Глеб" read the student presence
		List<Response> responses = List.of(
				teacher.get(teacherPresence(foreign)),
				teacher.get(teacherPresence(UUID.randomUUID())),
				teacher.get(teacherPresence(ended)),
				teacher.get(teacherPresence("not-a-uuid")),
				loggedInAs("e@example.com").get(teacherPresence(expired)),
				loggedInAs("vera@example.com").get(STUDENT_PRESENCE),
				loggedInAs("gleb@example.com").get(STUDENT_PRESENCE));

		// then the seven responses are 404 NOT_FOUND with no errors property and no "Борис"
		for (Response response : responses) {
			response.then().statusCode(404);
			assertEquals("NOT_FOUND", json(response).get("code").asString());
			assertFalse(json(response).has("errors"));
			assertFalse(response.asString().contains("Борис"));
		}
		// and teacher A's own presence read still answers 200
		teacher.get(teacherPresence(own)).then().statusCode(200);
	}

	@Test
	@DisplayName("[live-lesson/R9-S4] Roles and sessions are checked before the id on both reads")
	void rolesAndSessionsAreCheckedBeforeTheIdOnBothReads() {
		// given a live session of teacher A, an admin, a student, a teacher, a teacher C who is then deactivated, and a client with no session
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID session = activeSession(english, openStudent(english, "Anna", "anna@example.com"));
		createAdmin("admin@example.com", "admin-password-1");
		UUID gone = teacher("Teacher C", "c@example.com");
		TestClient admin = loggedInAs("admin@example.com");
		TestClient student = loggedInAs("anna@example.com");
		TestClient teacher = loggedInAs("a@example.com");
		TestClient deactivated = loggedInAs("c@example.com");
		deactivate(gone);
		TestClient anonymous = newClient();

		// when the admin and the student read the teacher presence, the teacher and the admin the student presence, C and the client both, and the admin the teacher presence of "not-a-uuid"
		List<Response> forbidden = List.of(
				admin.get(teacherPresence(session)),
				student.get(teacherPresence(session)),
				teacher.get(STUDENT_PRESENCE),
				admin.get(STUDENT_PRESENCE),
				admin.get(teacherPresence("not-a-uuid")));
		List<Response> unauthenticated = List.of(
				deactivated.get(teacherPresence(session)),
				deactivated.get(STUDENT_PRESENCE),
				anonymous.get(teacherPresence(session)),
				anonymous.get(STUDENT_PRESENCE));

		// then the first five are 403 FORBIDDEN, the four others 401 UNAUTHENTICATED, and none is a 404
		forbidden.forEach(LivePresenceReadApiTest::assertForbidden);
		unauthenticated.forEach(LivePresenceReadApiTest::assertUnauthenticated);
	}

	@Test
	@DisplayName("[live-lesson/R9-S5] A removed participant leaves the list at once and the student read is 404")
	void aRemovedParticipantLeavesTheListAtOnceAndTheStudentReadIs404() {
		// given an active session of teacher A with "Anna" and "Борис", both with an open stream, and the participant row of "Борис" removed directly
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID boris = openStudent(english, "Борис", "boris@example.com");
		UUID session = activeSession(english, anna, boris);
		connect(loggedInAs("anna@example.com"), STUDENT_EVENTS);
		connect(loggedInAs("boris@example.com"), STUDENT_EVENTS);
		jdbc.sql("delete from live_session_participants where session_id = :session and student_id = :student")
				.param("session", session)
				.param("student", boris)
				.update();

		// when teacher A reads the teacher presence and "Борис" and "Anna" read the student presence
		Response teacherRead = loggedInAs("a@example.com").get(teacherPresence(session));
		Response borisRead = loggedInAs("boris@example.com").get(STUDENT_PRESENCE);
		Response annaRead = loggedInAs("anna@example.com").get(STUDENT_PRESENCE);

		// then the teacher's body lists only "Anna" (true)
		teacherRead.then().statusCode(200);
		assertEquals(List.of("Anna:true"), entries(json(teacherRead)));
		// and "Борис"'s response is 404 NOT_FOUND with no errors property
		borisRead.then().statusCode(404);
		assertEquals("NOT_FOUND", json(borisRead).get("code").asString());
		assertFalse(json(borisRead).has("errors"));
		// and "Anna"'s is 200 with exactly teacherConnected
		annaRead.then().statusCode(200);
		assertEquals(STUDENT_KEYS, keys(json(annaRead)));
	}
}
