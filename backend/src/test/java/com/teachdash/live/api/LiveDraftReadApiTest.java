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

import com.teachdash.live.support.LiveDraftApiTest;
import com.teachdash.live.support.SseStream;
import com.teachdash.live.support.SseStream.Event;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

class LiveDraftReadApiTest extends LiveDraftApiTest {

	private static final String DRAFTS = "/drafts";

	@Test
	@DisplayName("[live-lesson/R14-S1] The teacher reads the drafts of one student, newest first, and an empty list")
	void theTeacherReadsTheDraftsOfOneStudentNewestFirstAndAnEmptyList() {
		// given an active session of "Мария Петрова" with "Анна Иванова" and "Boris", three text items and drafts of "Анна Иванова"
		UUID maria = teacher("Мария Петрова", "maria@example.com");
		Teaching russian = teaching(maria, "Русский язык", "Падежи и склонения");
		UUID anna = openStudent(russian, "Анна Иванова", "anna@example.com");
		UUID boris = openStudent(russian, "Boris", "boris@example.com");
		UUID first = freeTextItem(maria, russian.lesson(), 1, "Какой падеж?");
		UUID second = freeTextItem(maria, russian.lesson(), 2, "Какой падеж?");
		UUID third = freeTextItem(maria, russian.lesson(), 3, "Какой падеж?");
		UUID session = activeSession(russian, anna, boris);
		TestClient teacher = loggedInAs("maria@example.com");
		TestClient student = loggedInAs("anna@example.com");
		send(student, first, "именительный падеж");
		testClock().advance(Duration.ofSeconds(5));
		send(student, second, "родительный падеж");
		send(student, third, "дательный падеж");

		// when the teacher reads the drafts of "Анна Иванова" and of "Boris"
		Response annaDrafts = readDrafts(teacher, session, anna);
		Response borisDrafts = readDrafts(teacher, session, boris);

		// then both are 200 with no-store
		annaDrafts.then().statusCode(200);
		borisDrafts.then().statusCode(200);
		assertNoStore(annaDrafts);
		assertNoStore(borisDrafts);
		// and the first has three entries with exactly the three fields
		JsonNode entries = json(annaDrafts);
		assertEquals(3, entries.size());
		for (JsonNode entry : entries) {
			assertEquals(Set.of("itemId", "answer", "updatedAt"), keys(entry));
		}
		// and they are ordered by time descending and, for equal times, by item id
		List<String> sameTime = new ArrayList<>(List.of(second.toString(), third.toString()));
		sameTime.sort(null);
		assertEquals(sameTime.get(0), entries.get(0).get("itemId").asString());
		assertEquals(sameTime.get(1), entries.get(1).get("itemId").asString());
		assertEquals(first.toString(), entries.get(2).get("itemId").asString());
		// and the third item's answer is exact
		for (JsonNode entry : entries) {
			if (entry.get("itemId").asString().equals(third.toString())) {
				assertEquals("дательный падеж", entry.get("answer").asString());
			}
		}
		// and "Boris" has none
		assertEquals(0, json(borisDrafts).size());
	}

	@Test
	@DisplayName("[live-lesson/R14-S2] Every miss on the read is one identical 404")
	void everyMissOnTheReadIsOneIdentical404() {
		// given teacher A with a session with "Anna" and her draft, "Борис" of teacher A outside it, teacher B with "Вера", and an ended session of A
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID boris = openStudent(english, "Борис", "boris@example.com");
		UUID item = freeTextItem(teacherA, english.lesson(), 1, "Write");
		UUID ended = createSession(teacherA, english.course(), english.lesson(),
				Instant.now(clock).minusSeconds(120), Instant.now(clock).minusSeconds(60), anna);
		UUID session = activeSession(english, anna);
		UUID teacherB = teacher("Teacher B", "b@example.com");
		Teaching german = teaching(teacherB, "German A1", "Akkusativ");
		UUID vera = openStudent(german, "Вера", "vera@example.com");
		UUID sessionB = activeSession(german, vera);
		TestClient teacher = loggedInAs("a@example.com");
		send(loggedInAs("anna@example.com"), item, "секретный черновик");

		// when teacher A reads the foreign, unknown, malformed and ended sessions and the own one with bad students
		List<Response> misses = new ArrayList<>();
		misses.add(readDrafts(teacher, sessionB, anna));
		misses.add(readDrafts(teacher, UUID.randomUUID(), anna));
		misses.add(readDrafts(teacher, "not-a-uuid", anna));
		misses.add(readDrafts(teacher, ended, anna));
		misses.add(readDrafts(teacher, session, boris));
		misses.add(readDrafts(teacher, session, vera));
		misses.add(readDrafts(teacher, session, UUID.randomUUID()));
		misses.add(readDrafts(teacher, session, "not-a-uuid"));
		// and the own session is read after it has passed the maximum duration
		testClock().advance(Duration.ofHours(12).plusMinutes(1));
		misses.add(readDrafts(teacher, session, anna));

		// then all nine are 404 NOT_FOUND with equal bodies
		assertEquals(9, misses.size());
		for (Response miss : misses) {
			assertNotFound(miss);
			assertEquals(bodyWithoutInstance(misses.get(0)), bodyWithoutInstance(miss));
		}
		// and none contains a name or the draft text
		for (String forbidden : List.of("Борис", "Вера", "секретный черновик")) {
			assertFalse(misses.get(0).asString().contains(forbidden), misses.get(0).asString());
		}
	}

	@Test
	@DisplayName("[live-lesson/R14-S3] A missing studentId, the roles and the session are checked in order")
	void aMissingStudentIdTheRolesAndTheSessionAreCheckedInOrder() {
		// given an admin, "Anna" of the session, teacher A, a deactivated teacher A2 and a client with no session
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID session = activeSession(english, anna);
		TestClient admin = loggedInAdmin();
		TestClient student = loggedInAs("anna@example.com");
		TestClient teacher = loggedInAs("a@example.com");
		UUID teacherA2 = teacher("Teacher A2", "a2@example.com");
		TestClient deactivated = loggedInAs("a2@example.com");
		deactivate(teacherA2);
		TestClient anonymous = newClient();
		String path = sessionPath(session) + DRAFTS;

		// when they read
		Response byAdmin = admin.getWithQuery(sessionPath("not-a-uuid") + DRAFTS, "studentId", anna.toString());
		Response byStudent = student.getWithQuery(sessionPath("not-a-uuid") + DRAFTS, "studentId", anna.toString());
		Response byDeactivated = deactivated.getWithQuery(path, "studentId", anna.toString());
		Response byAnonymous = anonymous.getWithQuery(path, "studentId", anna.toString());
		Response missing = teacher.get(path);
		Response blank = teacher.getWithQuery(path, "studentId", "");
		Response valid = teacher.getWithQuery(path, "studentId", anna.toString());

		// then the roles and the login are checked first
		assertForbidden(byAdmin);
		assertForbidden(byStudent);
		assertUnauthenticated(byDeactivated);
		assertUnauthenticated(byAnonymous);
		// and a missing or blank studentId is a validation error
		assertFieldError(missing, "studentId", "REQUIRED");
		assertFieldError(blank, "studentId", "REQUIRED");
		// and a usable one is 200
		valid.then().statusCode(200);
	}

	@Test
	@DisplayName("[live-lesson/R14-S4] A change reaches only the streams of the session's teacher, as ids")
	void aChangeReachesOnlyTheStreamsOfTheSessionsTeacherAsIds() {
		// given a session of "Мария Петрова" with "Анна Иванова" and "Boris", streams of all, and teacher B with "Вера" and their streams
		UUID maria = teacher("Мария Петрова", "maria@example.com");
		Teaching russian = teaching(maria, "Русский язык", "Падежи и склонения");
		UUID anna = openStudent(russian, "Анна Иванова", "anna@example.com");
		UUID boris = openStudent(russian, "Boris", "boris@example.com");
		UUID item = freeTextItem(maria, russian.lesson(), 1, "Какой падеж?");
		UUID session = activeSession(russian, anna, boris);
		UUID teacherB = teacher("Teacher B", "b@example.com");
		Teaching german = teaching(teacherB, "German A1", "Akkusativ");
		UUID vera = openStudent(german, "Вера", "vera@example.com");
		UUID sessionB = activeSession(german, vera);
		TestClient teacher = loggedInAs("maria@example.com");
		TestClient annaClient = loggedInAs("anna@example.com");
		SseStream tabOne = stream(teacher, teacherEvents(session));
		SseStream tabTwo = stream(teacher, teacherEvents(session));
		SseStream annaStream = stream(annaClient, STUDENT_EVENTS);
		SseStream borisStream = stream(loggedInAs("boris@example.com"), STUDENT_EVENTS);
		SseStream teacherBStream = stream(loggedInAs("b@example.com"), teacherEvents(sessionB));
		SseStream veraStream = stream(loggedInAs("vera@example.com"), STUDENT_EVENTS);
		SseStream adminStream = stream(loggedInAdmin(), teacherEvents(session));
		List<SseStream> others = List.of(annaStream, borisStream, teacherBStream, veraStream);
		for (SseStream stream : List.of(tabOne, tabTwo, annaStream, borisStream, teacherBStream, veraStream)) {
			stream.awaitEvent("state");
		}
		assertEquals(403, adminStream.status());

		// when "Анна Иванова" sends the draft "дательный падеж"
		Response sent = send(annaClient, item, "дательный падеж");

		// then both streams of the teacher receive one draft-changed with exactly the two ids
		sent.then().statusCode(204);
		for (SseStream tab : List.of(tabOne, tabTwo)) {
			Event event = tab.awaitEvent("draft-changed");
			assertEquals(Set.of("studentId", "itemId"), keys(event.json()));
			assertEquals(anna.toString(), event.json().get("studentId").asString());
			assertEquals(item.toString(), event.json().get("itemId").asString());
			assertNoMoreEvents(tab);
			// and the event text holds neither the draft nor the name
			assertFalse(textOf(tab).contains("дательный падеж"), textOf(tab));
			assertFalse(textOf(tab).contains("Анна Иванова"), textOf(tab));
		}
		// and every other stream receives only keepalive comments
		for (SseStream stream : others) {
			assertOnlyKeepalives(stream);
		}
	}
}
