package com.teachdash.live.api;

import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.live.support.LiveDraftApiTest;
import com.teachdash.live.support.LiveEventApiTest;
import com.teachdash.live.support.SseStream;
import com.teachdash.live.support.SseStream.Event;
import com.teachdash.media.support.LogCapture;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** The heartbeat is far longer than any wait here, so no tick runs by itself. */
@TestPropertySource(properties = "teachdash.live.heartbeat=1h")
class LiveDraftSendApiTest extends LiveEventApiTest {

	private static final JsonMapper MAPPER = JsonMapper.builder().build();

	private static final int LIMIT_BYTES = 8192;

	private static String draftPath(Object itemId) {
		return STUDENT_SESSION + "/drafts/" + itemId;
	}

	private static Response send(TestClient client, Object itemId, String body) {
		return client.put(draftPath(itemId), body);
	}

	private static String draft(String text) {
		return "{\"answer\": \"" + text + "\"}";
	}

	/** The teacher's read of the drafts of one student, through live-lesson R14. */
	private static Response readDrafts(TestClient teacher, UUID session, UUID student) {
		return teacher.getWithQuery(sessionPath(session) + "/drafts", "studentId", student.toString());
	}

	private static void assertNoDrafts(TestClient teacher, UUID session, UUID student) {
		Response response = readDrafts(teacher, session, student);
		response.then().statusCode(200);
		assertEquals(0, json(response).size(), response.asString());
	}

	/** A JSON body of exactly the given number of bytes with an ASCII string answer. */
	private static String bodyOfBytes(int bytes) {
		String frame = draft("");
		return draft("x".repeat(bytes - frame.length()));
	}

	@Test
	@DisplayName("[live-lesson/R13-S1] A draft is kept as sent, with Cyrillic text, and a newer one replaces it")
	void aDraftIsKeptAsSentWithCyrillicTextAndANewerOneReplacesIt() {
		// given an active session of "Мария Петрова" on "Падежи и склонения" with "Анна Иванова", a text and a gap-fill item
		UUID maria = teacher("Мария Петрова", "maria@example.com");
		Teaching russian = teaching(maria, "Русский язык", "Падежи и склонения");
		UUID anna = openStudent(russian, "Анна Иванова", "anna@example.com");
		UUID textItem = freeTextItem(maria, russian.lesson(), 1, "Какой падеж?");
		UUID gapItem = gapFillItem(maria, russian.lesson(), 2);
		UUID session = activeSession(russian, anna);
		TestClient teacher = loggedInAs("maria@example.com");
		TestClient student = loggedInAs("anna@example.com");
		Instant fixed = Instant.now(clock);

		// when she sends three drafts and the teacher reads after each
		Response first = send(student, textItem, "{\"answer\": \"родительный падеж\"}");
		Response afterFirst = readDrafts(teacher, session, anna);
		Response second = send(student, gapItem, "{\"answer\": [\"в\", \"на\"]}");
		Response afterSecond = readDrafts(teacher, session, anna);
		Response third = send(student, textItem, "{}");
		Response afterThird = readDrafts(teacher, session, anna);

		// then each send is 204 and empty
		assertEmpty(first, 204);
		assertEmpty(second, 204);
		assertEmpty(third, 204);
		// and the first read holds the text exactly
		afterFirst.then().statusCode(200);
		JsonNode one = json(afterFirst);
		assertEquals(1, one.size());
		assertEquals(textItem.toString(), one.get(0).get("itemId").asString());
		assertEquals("родительный падеж", one.get(0).get("answer").asString());
		// and the second holds two, the gap-fill one with the array as sent
		JsonNode two = json(afterSecond);
		assertEquals(2, two.size());
		JsonNode gap = two.get(0).get("itemId").asString().equals(gapItem.toString()) ? two.get(0) : two.get(1);
		assertEquals(MAPPER.readTree("[\"в\", \"на\"]"), gap.get("answer"));
		// and the third replaces the text draft with null, doubles nothing and carries the fixed time
		JsonNode three = json(afterThird);
		assertEquals(2, three.size());
		for (JsonNode entry : three) {
			assertEquals(fixed, Instant.parse(entry.get("updatedAt").asString()));
			if (entry.get("itemId").asString().equals(textItem.toString())) {
				assertTrue(entry.get("answer").isNull(), entry.toString());
			}
		}
	}

	@Test
	@DisplayName("[live-lesson/R13-S2] A draft is never stored and never logged")
	void aDraftIsNeverStoredAndNeverLogged() {
		// given an active session of teacher A with "Анна Иванова" and a text item, and the log captured
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Анна Иванова", "anna@example.com");
		UUID textItem = freeTextItem(teacherA, english.lesson(), 1, "Write");
		activeSession(english, anna);
		TestClient student = loggedInAs("anna@example.com");
		String secret = "секретный черновик";

		try (LogCapture log = new LogCapture()) {
			// when she sends the draft, then an oversized body, an unknown item and a body that is not an object
			Response kept = send(student, textItem, draft(secret));
			Response tooLarge = send(student, textItem, draft(secret + "x".repeat(LIMIT_BYTES)));
			Response unknown = send(student, UUID.randomUUID(), draft(secret));
			Response notObject = send(student, textItem, "\"" + secret + "\"");

			// then the sends answer 204, 413, 404 and 400
			assertEquals(
					List.of(204, 413, 404, 400),
					List.of(kept.statusCode(), tooLarge.statusCode(), unknown.statusCode(), notObject.statusCode()));
			// and no table holds the text
			List<String> tables = jdbc.sql("""
					select table_name from information_schema.tables
					where table_schema = 'public' and table_type = 'BASE TABLE'
					""").query(String.class).list();
			for (String table : tables) {
				long rows = jdbc.sql("select count(*) from \"" + table + "\" t where t::text like :text")
						.param("text", "%" + secret + "%")
						.query(Long.class)
						.single();
				assertEquals(0, rows, table);
			}
			// and the log has neither the text nor the name
			assertFalse(log.text().contains(secret), "the log holds the draft text");
			assertFalse(log.text().contains("Анна Иванова"), "the log holds the student's name");
		}
	}

	@Test
	@DisplayName("[live-lesson/R13-S3] Every miss is one identical 404")
	void everyMissIsOneIdentical404() {
		// given students "Boris" (a session on "Past simple"), "Anna" (a session of teacher B), "Вера" (none) and "Глеб" (an ended session)
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching pastSimple = teaching(teacherA, "English B1", "Past simple");
		UUID boris = openStudent(pastSimple, "Boris", "boris@example.com");
		UUID vera = openStudent(pastSimple, "Вера", "vera@example.com");
		UUID gapItem = gapFillItem(teacherA, pastSimple.lesson(), 2);
		UUID theory = createItem(teacherA, createPart(teacherA, pastSimple.lesson(), "Rule", 3), "theory",
				"{\"text\":\"Theory text\"}", 1);
		UUID secondLesson = anotherLesson(pastSimple, "Present simple");
		UUID otherLessonItem = gapFillItem(teacherA, secondLesson, 1);
		UUID borisSession = activeSession(pastSimple, boris);
		UUID teacherB = teacher("Teacher B", "b@example.com");
		Teaching presentB = teaching(teacherB, "English A2", "Greetings");
		UUID anna = openStudent(presentB, "Anna", "anna@example.com");
		UUID annaSession = activeSession(presentB, anna);
		UUID endedLesson = anotherLesson(presentB, "Farewells");
		UUID endedItem = freeTextItem(teacherB, endedLesson, 1, "Ended");
		UUID gleb = openStudent(teacherB, presentB.course(), endedLesson, "Глеб", "gleb@example.com");
		createSession(teacherB, presentB.course(), endedLesson, Instant.now(clock).minusSeconds(60),
				Instant.now(clock), gleb);
		TestClient teacher = loggedInAs("a@example.com");
		TestClient teacherBClient = loggedInAs("b@example.com");

		// when seven sends miss
		List<Response> misses = new ArrayList<>();
		misses.add(send(loggedInAs("gleb@example.com"), endedItem, draft("x")));
		misses.add(send(loggedInAs("vera@example.com"), gapItem, draft("x")));
		misses.add(send(loggedInAs("anna@example.com"), gapItem, draft("x")));
		TestClient borisClient = loggedInAs("boris@example.com");
		misses.add(send(borisClient, theory, draft("x")));
		misses.add(send(borisClient, otherLessonItem, draft("x")));
		misses.add(send(borisClient, UUID.randomUUID(), draft("x")));
		misses.add(send(borisClient, "not-a-uuid", draft("x")));

		// then all are 404 NOT_FOUND with equal bodies
		for (Response miss : misses) {
			assertNotFound(miss);
			assertEquals(LiveDraftApiTest.bodyWithoutInstance(misses.get(0)),
					LiveDraftApiTest.bodyWithoutInstance(miss));
		}
		// and no draft is kept
		assertNoDrafts(teacher, borisSession, boris);
		assertNoDrafts(teacherBClient, annaSession, anna);
	}

	@Test
	@DisplayName("[live-lesson/R13-S4] The size limit is 8 KiB and is checked first")
	void theSizeLimitIs8KiBAndIsCheckedFirst() {
		// given an active session of teacher A with "Anna" and a text item
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID textItem = freeTextItem(teacherA, english.lesson(), 1, "Write");
		UUID session = activeSession(english, anna);
		TestClient teacher = loggedInAs("a@example.com");
		TestClient student = loggedInAs("anna@example.com");
		String exact = bodyOfBytes(LIMIT_BYTES);
		assertEquals(LIMIT_BYTES, exact.getBytes(java.nio.charset.StandardCharsets.UTF_8).length);

		// when she sends 8192 bytes, 8193 bytes, 20000 bytes to an unknown item and 20000 bytes of broken JSON
		Response atLimit = send(student, textItem, exact);
		Response overLimit = send(student, textItem, bodyOfBytes(LIMIT_BYTES + 1));
		Response unknownItem = send(student, UUID.randomUUID(), bodyOfBytes(20000));
		Response brokenJson = send(student, textItem, "{\"answer\":" + "x".repeat(20000));

		// then the first is 204 and the others are 413 FILE_TOO_LARGE
		assertEmpty(atLimit, 204);
		for (Response refused : List.of(overLimit, unknownItem, brokenJson)) {
			refused.then().statusCode(413).body("code", equalTo("FILE_TOO_LARGE"));
		}
		// and the kept draft is the first, whole
		JsonNode drafts = json(readDrafts(teacher, session, anna));
		assertEquals(1, drafts.size());
		assertEquals(MAPPER.readTree(exact).get("answer"), drafts.get(0).get("answer"));
	}

	@Test
	@DisplayName("[live-lesson/R13-S5] A body that is not a JSON object is a validation error")
	void aBodyThatIsNotAJsonObjectIsAValidationError() {
		// given an active session of teacher A with "Anna", a text item, a draft kept for it and an unknown item id
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID textItem = freeTextItem(teacherA, english.lesson(), 1, "Write");
		UUID session = activeSession(english, anna);
		TestClient teacher = loggedInAs("a@example.com");
		TestClient student = loggedInAs("anna@example.com");
		send(student, textItem, draft("kept"));
		UUID unknown = UUID.randomUUID();

		// when she sends six bodies that are not an object and the broken JSON to the unknown item
		List<Response> invalid = List.of(
				send(student, textItem, "{\"answer\":"),
				send(student, textItem, "{\"answer\":\"a\"} xyz"),
				send(student, textItem, ""),
				send(student, textItem, "null"),
				send(student, textItem, "[\"a\"]"),
				send(student, textItem, "\"a\""));
		Response unknownItem = send(student, unknown, "{\"answer\":");

		// then the six are 400 with the one field error
		for (Response response : invalid) {
			assertFieldError(response, "answer", "INVALID_FORMAT");
		}
		// and the unknown item is 404
		assertNotFound(unknownItem);
		// and the kept draft is unchanged
		JsonNode drafts = json(readDrafts(teacher, session, anna));
		assertEquals(1, drafts.size());
		assertEquals("kept", drafts.get(0).get("answer").asString());
	}

	@Test
	@DisplayName("[live-lesson/R13-S6] The 61st request in a minute is refused with Retry-After")
	void the61stRequestInAMinuteIsRefusedWithRetryAfter() {
		// given an active session of teacher A with "Anna" and "Boris" and a text item, and the clock fixed
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID boris = openStudent(english, "Boris", "boris@example.com");
		UUID textItem = freeTextItem(teacherA, english.lesson(), 1, "Write");
		UUID session = activeSession(english, anna, boris);
		TestClient teacher = loggedInAs("a@example.com");
		TestClient student = loggedInAs("anna@example.com");
		TestClient borisClient = loggedInAs("boris@example.com");

		// when she sends 60 drafts, a 61st, an unknown item, one after 20 s and one at 60 s, and "Boris" sends one
		List<Response> accepted = new ArrayList<>();
		for (int i = 0; i < 60; i++) {
			accepted.add(send(student, textItem, draft("t" + i)));
		}
		Response limited = send(student, textItem, draft("t60"));
		Response borisSend = send(borisClient, textItem, draft("boris"));
		Response unknown = send(student, UUID.randomUUID(), draft("unknown"));
		testClock().advance(Duration.ofSeconds(20));
		Response afterTwenty = send(student, textItem, draft("t61"));
		JsonNode keptBefore = json(readDrafts(teacher, session, anna));
		testClock().advance(Duration.ofSeconds(40));
		Response afterWindow = send(student, textItem, draft("t62"));

		// then the first 60 are 204
		for (Response response : accepted) {
			assertEmpty(response, 204);
		}
		// and the 61st is 429 RATE_LIMITED with Retry-After 60
		limited.then().statusCode(429).body("code", equalTo("RATE_LIMITED")).header("Retry-After", "60");
		// and the unknown item is 404, not 429
		assertNotFound(unknown);
		// and the send after 20 s is 429 with Retry-After 40
		afterTwenty.then().statusCode(429).body("code", equalTo("RATE_LIMITED")).header("Retry-After", "40");
		// and the refused sends changed no draft
		assertEquals("t59", keptBefore.get(0).get("answer").asString());
		// and the send after the window and "Boris"'s send are 204
		assertEmpty(afterWindow, 204);
		assertEmpty(borisSend, 204);
	}

	@Test
	@DisplayName("[live-lesson/R13-S7] A student keeps at most 50 drafts and the oldest is replaced")
	void aStudentKeepsAtMost50DraftsAndTheOldestIsReplaced() {
		// given an active session of teacher A with "Anna", "Boris", 51 text items, an open stream of teacher A
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID boris = openStudent(english, "Boris", "boris@example.com");
		List<UUID> items = new ArrayList<>();
		for (int i = 1; i <= 51; i++) {
			items.add(freeTextItem(teacherA, english.lesson(), i, "Write " + i));
		}
		UUID session = activeSession(english, anna, boris);
		TestClient teacher = loggedInAs("a@example.com");
		TestClient student = loggedInAs("anna@example.com");
		SseStream stream = stream(teacher, teacherEvents(session));
		stream.awaitEvent("state");
		List<Response> sends = new ArrayList<>();
		sends.add(send(loggedInAs("boris@example.com"), items.get(0), draft("boris")));

		// when she sends one draft for each of the 51 items with 1 s between, the teacher reads, and she replaces the second
		for (UUID item : items) {
			sends.add(send(student, item, draft("text of " + item)));
			testClock().advance(Duration.ofSeconds(1));
		}
		JsonNode drafts = json(readDrafts(teacher, session, anna));
		Response replace = send(student, items.get(1), draft("replaced"));
		JsonNode afterReplace = json(readDrafts(teacher, session, anna));

		// then all sends are 204
		for (Response response : sends) {
			assertEmpty(response, 204);
		}
		assertEmpty(replace, 204);
		// and the read holds 50 drafts and not the first item's
		assertEquals(50, drafts.size());
		assertTrue(drafts.findValuesAsString("itemId").stream().noneMatch(items.get(0).toString()::equals));
		// and the stream got draft-changed for the first item twice: its own first send and the drop at the 51st
		List<String> firstItemEvents = new ArrayList<>();
		for (int i = 0; i < 52; i++) {
			JsonNode data = awaitAnnaChange(stream, anna);
			if (data.get("itemId").asString().equals(items.get(0).toString())) {
				firstItemEvents.add(data.toString());
			}
		}
		assertEquals(2, firstItemEvents.size(), firstItemEvents.toString());
		// and the replaced draft is in place, still 50 drafts
		assertEquals(50, afterReplace.size());
		assertEquals(1,
				afterReplace.findValues("answer").stream().filter(a -> "replaced".equals(a.asString())).count());
		// and Boris's draft is unchanged
		JsonNode borisDrafts = json(readDrafts(teacher, session, boris));
		assertEquals(1, borisDrafts.size());
		assertEquals("boris", borisDrafts.get(0).get("answer").asString());
	}

	/** The data of the next draft-changed event of the student. */
	private static JsonNode awaitAnnaChange(SseStream stream, UUID student) {
		while (true) {
			Event event = stream.awaitEvent("draft-changed");
			if (student.toString().equals(event.json().get("studentId").asString())) {
				return event.json();
			}
		}
	}

	@Test
	@DisplayName("[live-lesson/R13-S8] Only an active student sends, and the CSRF token is required")
	void onlyAnActiveStudentSendsAndTheCsrfTokenIsRequired() {
		// given a session of teacher A with "Anna" and "Boris", and the admin, the teacher, "Anna" (deactivated) and a client with no session
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID boris = openStudent(english, "Boris", "boris@example.com");
		UUID textItem = freeTextItem(teacherA, english.lesson(), 1, "Write");
		UUID session = activeSession(english, anna, boris);
		TestClient admin = loggedInAdmin();
		TestClient teacher = loggedInAs("a@example.com");
		TestClient annaClient = loggedInAs("anna@example.com");
		deactivate(anna);
		TestClient anonymous = newClient();
		TestClient borisNoCsrf = loggedInAs("boris@example.com").withoutCsrfHeader();
		String body = draft("x");

		// when they send
		Response byAdmin = send(admin, "not-a-uuid", body);
		Response byTeacher = send(teacher, "not-a-uuid", body);
		Response byDeactivated = send(annaClient, "not-a-uuid", body);
		Response byAnonymous = send(anonymous, "not-a-uuid", body);
		Response withoutCsrf = send(borisNoCsrf, textItem, body);

		// then the roles, the login and the CSRF token are checked
		assertForbidden(byAdmin);
		assertForbidden(byTeacher);
		assertUnauthenticated(byDeactivated);
		assertUnauthenticated(byAnonymous);
		assertCsrf(withoutCsrf);
		// and no draft is kept
		assertNoDrafts(teacher, session, boris);
		assertNoDrafts(teacher, session, anna);
	}
}
