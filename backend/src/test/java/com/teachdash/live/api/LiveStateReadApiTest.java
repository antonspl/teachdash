package com.teachdash.live.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.items.support.FreeTextPayloads;
import com.teachdash.live.support.LiveEventApiTest;
import com.teachdash.live.support.SseStream;
import com.teachdash.live.support.SseStream.Event;
import com.teachdash.live.support.SseStream.Item;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

class LiveStateReadApiTest extends LiveEventApiTest {

	private static final String STUDENT_STATE = "/api/student/live-session/state";

	private static final Set<String> READ_KEYS = Set.of("partId", "itemId", "updatedAt");

	private static final Set<String> STATE_KEYS = Set.of("sessionId", "lessonId", "endedAt", "partId", "itemId");

	private static String teacherState(Object sessionId) {
		return START + "/" + sessionId + "/state";
	}

	private UUID freeText(UUID teacher, UUID part, String prompt, int position) {
		return createItem(teacher, part, "free-text", FreeTextPayloads.json(FreeTextPayloads.payload(prompt)),
				position);
	}

	@Test
	@DisplayName("[live-lesson/R8-S1] A session with no state returns nulls to the teacher and to a participant")
	void aSessionWithNoStateReturnsNullsToTheTeacherAndToAParticipant() {
		// given an active session of teacher A with "Anna" and no state ever set
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID session = activeSession(english, openStudent(english, "Anna", "anna@example.com"));
		TestClient teacher = loggedInAs("a@example.com");
		TestClient anna = loggedInAs("anna@example.com");

		// when teacher A reads the teacher state and "Anna" reads the student state
		Response teacherRead = teacher.get(teacherState(session));
		Response annaRead = anna.get(STUDENT_STATE);

		// then both are 200 with no-store and a body of exactly partId, itemId and updatedAt, all null
		for (Response response : List.of(teacherRead, annaRead)) {
			response.then().statusCode(200);
			assertNoStore(response);
			JsonNode body = json(response);
			assertEquals(READ_KEYS, keys(body));
			assertTrue(body.get("partId").isNull());
			assertTrue(body.get("itemId").isNull());
			assertTrue(body.get("updatedAt").isNull());
		}
	}

	@Test
	@DisplayName("[live-lesson/R8-S2] The state is returned as set, with Cyrillic data and no names")
	void theStateIsReturnedAsSetWithCyrillicDataAndNoNames() {
		// given "Мария Петрова" with an active session on "Падежи и склонения" with "Анна Иванова", and the part and item stored directly with a fixed time
		UUID teacher = teacher("Мария Петрова", "maria@example.com");
		UUID course = createCourse(teacher, "Литература 9 класс", "ru", null);
		UUID lesson = createLesson(teacher, course, "Падежи и склонения", 1);
		UUID anna = openStudent(teacher, course, lesson, "Анна Иванова", "anna@example.com");
		UUID part = createPart(teacher, lesson, "Родительный падеж", 1);
		UUID item = freeText(teacher, part, "Задание 1", 1);
		UUID session = createSession(teacher, course, lesson, Instant.now(clock), null, anna);
		Instant updatedAt = Instant.parse("2026-12-14T09:30:00Z");
		storeState(session, part, item, updatedAt);

		// when the teacher reads the teacher state and "Анна Иванова" reads the student state
		Response teacherRead = loggedInAs("maria@example.com").get(teacherState(session));
		Response annaRead = loggedInAs("anna@example.com").get(STUDENT_STATE);

		// then both are 200 with no-store and exactly the two ids and the stored time, with no name and no title
		for (Response response : List.of(teacherRead, annaRead)) {
			response.then().statusCode(200);
			assertNoStore(response);
			assertState(response, part, item, updatedAt);
			assertFalse(response.asString().contains("Анна") || response.asString().contains("Мария")
					|| response.asString().contains("Родительный") || response.asString().contains("Задание"),
					response.asString());
		}
	}

	@Test
	@DisplayName("[live-lesson/R8-S3] Others, ended and expired sessions and malformed ids give the same 404")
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

		// when teacher A reads B's session, an unknown id, the ended session and "not-a-uuid", E reads her expired one, and "Вера" and "Глеб" read the student state
		List<Response> responses = List.of(
				teacher.get(teacherState(foreign)),
				teacher.get(teacherState(UUID.randomUUID())),
				teacher.get(teacherState(ended)),
				teacher.get(teacherState("not-a-uuid")),
				loggedInAs("e@example.com").get(teacherState(expired)),
				loggedInAs("vera@example.com").get(STUDENT_STATE),
				loggedInAs("gleb@example.com").get(STUDENT_STATE));

		// then the seven responses are 404 NOT_FOUND with no errors property and no "Борис"
		for (Response response : responses) {
			response.then().statusCode(404);
			assertEquals("NOT_FOUND", json(response).get("code").asString());
			assertFalse(json(response).has("errors"));
			assertFalse(response.asString().contains("Борис"));
		}
		// and teacher A's own read still answers 200
		teacher.get(teacherState(own)).then().statusCode(200);
	}

	@Test
	@DisplayName("[live-lesson/R8-S4] Roles and sessions are checked before the id on both reads")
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

		// when the admin and the student read the teacher state, the teacher and the admin the student state, C and the client both, and the admin the teacher state of "not-a-uuid"
		List<Response> forbidden = List.of(
				admin.get(teacherState(session)),
				student.get(teacherState(session)),
				teacher.get(STUDENT_STATE),
				admin.get(STUDENT_STATE),
				admin.get(teacherState("not-a-uuid")));
		List<Response> unauthenticated = List.of(
				deactivated.get(teacherState(session)),
				deactivated.get(STUDENT_STATE),
				anonymous.get(teacherState(session)),
				anonymous.get(STUDENT_STATE));

		// then the first five are 403 FORBIDDEN, the four others 401 UNAUTHENTICATED, and none is a 404
		forbidden.forEach(LiveStateReadApiTest::assertForbidden);
		unauthenticated.forEach(LiveStateReadApiTest::assertUnauthenticated);
	}

	@Test
	@DisplayName("[live-lesson/R8-S5] A reconnect starts with the current state and replays nothing")
	void aReconnectStartsWithTheCurrentStateAndReplaysNothing() {
		// given an active session of teacher A with "Anna", the parts "Reading" and "Writing" with "Exercise 2" and "Exercise 5", the state "Reading" and "Exercise 2", and a student and a teacher stream closed by the client
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID reading = createPart(teacherA, english.lesson(), "Reading", 1);
		UUID writing = createPart(teacherA, english.lesson(), "Writing", 2);
		UUID exercise2 = freeText(teacherA, reading, "Exercise 2", 1);
		UUID exercise5 = freeText(teacherA, writing, "Exercise 5", 1);
		UUID session = activeSession(english, anna);
		storeState(session, reading, exercise2, Instant.now(clock));
		TestClient teacher = loggedInAs("a@example.com");
		TestClient annaClient = loggedInAs("anna@example.com");
		stream(annaClient, STUDENT_EVENTS).close();
		stream(teacher, teacherEvents(session)).close();
		// and the stored state is then replaced directly
		storeState(session, writing, exercise5, Instant.now(clock).plusSeconds(60));

		// when "Anna" and teacher A open their streams, each is closed and opened a second time, and both reads are made
		List<SseStream> connections = new java.util.ArrayList<>();
		for (int round = 0; round < 2; round++) {
			SseStream student = stream(annaClient, STUDENT_EVENTS);
			SseStream owner = stream(teacher, teacherEvents(session));
			connections.add(student);
			connections.add(owner);
			if (round == 0) {
				assertStateEvent(student.awaitEvent(), session, english.lesson(), writing, exercise5);
				assertStateEvent(owner.awaitEvent(), session, english.lesson(), writing, exercise5);
				List<Item> studentItems = student.awaitComments(2, heartbeats(2));
				List<Item> ownerItems = owner.awaitComments(2, heartbeats(2));
				assertTrue(studentItems.stream().noneMatch(Event.class::isInstance), studentItems.toString());
				assertTrue(ownerItems.stream().noneMatch(Event.class::isInstance), ownerItems.toString());
				student.close();
				owner.close();
			}
		}

		// then the first event of every connection is state with the ids of "Writing" and "Exercise 5", and the second connections hold one state and no state-changed
		for (SseStream second : connections.subList(2, 4)) {
			assertStateEvent(second.awaitEvent(), session, english.lesson(), writing, exercise5);
			List<Item> after = second.awaitComments(2, heartbeats(2));
			assertTrue(after.stream().noneMatch(Event.class::isInstance), after.toString());
		}
		// and both state reads return the same two ids
		for (Response response : List.of(teacher.get(teacherState(session)), annaClient.get(STUDENT_STATE))) {
			response.then().statusCode(200);
			JsonNode body = json(response);
			assertEquals(writing.toString(), body.get("partId").asString());
			assertEquals(exercise5.toString(), body.get("itemId").asString());
		}
	}

	@Test
	@DisplayName("[live-lesson/R8-S6] A delete-cleared state is read as cleared and keeps updatedAt")
	void aDeleteClearedStateIsReadAsClearedAndKeepsUpdatedAt() {
		// given an active session of teacher A with the state "Reading" and "Exercise 2" stored directly at a known time, and the clock advanced by one hour
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID session = activeSession(english, openStudent(english, "Anna", "anna@example.com"));
		UUID reading = createPart(teacherA, english.lesson(), "Reading", 1);
		UUID exercise2 = freeText(teacherA, reading, "Exercise 2", 1);
		Instant stored = Instant.now(clock);
		storeState(session, reading, exercise2, stored);
		testClock().advance(Duration.ofHours(1));
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A deletes the part "Reading" and then reads the state
		teacher.delete("/api/teacher/courses/" + english.course() + "/lessons/" + english.lesson() + "/parts/"
				+ reading).then().statusCode(204);
		Response read = teacher.get(teacherState(session));

		// then the read is 200 with partId null, itemId null and updatedAt equal to the stored time
		read.then().statusCode(200);
		assertState(read, null, null, stored);
	}

	@Test
	@DisplayName("[live-lesson/R8-S7] A student removed from the session gets 404 on the student read")
	void aStudentRemovedFromTheSessionGets404OnTheStudentRead() {
		// given an active session of teacher A with "Anna" and "Борис", a stored state, and the participant row of "Борис" removed directly
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID boris = openStudent(english, "Борис", "boris@example.com");
		UUID session = activeSession(english, anna, boris);
		UUID reading = createPart(teacherA, english.lesson(), "Reading", 1);
		UUID exercise2 = freeText(teacherA, reading, "Exercise 2", 1);
		Instant stored = Instant.now(clock);
		storeState(session, reading, exercise2, stored);
		jdbc.sql("delete from live_session_participants where session_id = :session and student_id = :student")
				.param("session", session)
				.param("student", boris)
				.update();

		// when "Борис" reads the student state and "Anna" reads it
		Response borisRead = loggedInAs("boris@example.com").get(STUDENT_STATE);
		Response annaRead = loggedInAs("anna@example.com").get(STUDENT_STATE);

		// then "Борис" gets 404 NOT_FOUND with no errors property and no state, and "Anna" gets 200 with the stored state
		borisRead.then().statusCode(404);
		JsonNode problem = json(borisRead);
		assertEquals("NOT_FOUND", problem.get("code").asString());
		assertFalse(problem.has("errors"));
		assertFalse(problem.has("partId"));
		annaRead.then().statusCode(200);
		assertState(annaRead, reading, exercise2, stored);
	}

	private static void assertState(Response response, UUID part, UUID item, Instant updatedAt) {
		JsonNode body = json(response);
		assertEquals(READ_KEYS, keys(body));
		assertId(part, body.get("partId"));
		assertId(item, body.get("itemId"));
		assertEquals(updatedAt, Instant.parse(body.get("updatedAt").asString()));
	}

	private static void assertId(UUID expected, JsonNode actual) {
		if (expected == null) {
			assertTrue(actual.isNull(), "null expected but " + actual);
		}
		else {
			assertEquals(expected.toString(), actual.asString());
		}
	}

	private static void assertStateEvent(Event event, UUID session, UUID lesson, UUID part, UUID item) {
		assertEquals("state", event.name());
		JsonNode data = event.json();
		Set<String> stateKeys = new java.util.HashSet<>(keys(data));
		stateKeys.remove("presence");
		assertEquals(STATE_KEYS, stateKeys);
		assertEquals(session.toString(), data.get("sessionId").asString());
		assertEquals(lesson.toString(), data.get("lessonId").asString());
		assertTrue(data.get("endedAt").isNull());
		assertEquals(part.toString(), data.get("partId").asString());
		assertEquals(item.toString(), data.get("itemId").asString());
	}
}
