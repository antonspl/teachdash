package com.teachdash.live.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.live.support.LiveAnswerChangeApiTest;
import com.teachdash.live.support.SseStream;
import com.teachdash.live.support.SseStream.Item;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** The heartbeat is far longer than any wait here, so no tick closes the stream of the expired session first. */
@TestPropertySource(properties = "teachdash.live.heartbeat=1h")
class LiveAnswerUpdatedExpiredApiTest extends LiveAnswerChangeApiTest {

	private static final Duration QUIET = Duration.ofMillis(500);

	@Test
	@DisplayName("[live-lesson/R12-S6] A non-participant and a session that is ended or expired get nothing")
	void aNonParticipantAndASessionThatIsEndedOrExpiredGetNothing() {
		// given teacher A with "Anna" in the session and "Вера" not in it, each with an answered item, an open stream of "Anna" and a teacher stream
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Greetings");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID vera = openStudent(english, "Вера", "vera@example.com");
		UUID annaItem = freeTextItem(teacherA, english.lesson(), 1, "Say hello.");
		UUID veraItem = freeTextItem(teacherA, english.lesson(), 2, "Say goodbye.");
		storeTextAnswer(anna, annaItem, "Hello");
		storeTextAnswer(vera, veraItem, "Bye");
		UUID session = activeSession(english, anna);
		TestClient teacher = loggedInAs("a@example.com");
		SseStream teacherStream = stream(teacher, teacherEvents(session));
		SseStream annaStream = stream(loggedInAs("anna@example.com"), STUDENT_EVENTS);
		teacherStream.awaitEvent("state");
		annaStream.awaitEvent("state");

		// when teacher A sets a verdict and a comment on the answer of "Вера"
		Response veraVerdict = teacher.put(verdictPath(english.course(), vera, english.lesson(), veraItem),
				verdictBody("correct", submittedAtOf(vera, veraItem)));
		Response veraComment = teacher.put(commentPath(english.course(), vera, english.lesson(), veraItem),
				commentBody("Good", submittedAtOf(vera, veraItem)));
		// and the session is ended and teacher A sets a verdict on the answer of "Anna"
		teacher.post(endPath(session)).then().statusCode(204);
		Response afterEnd = teacher.put(verdictPath(english.course(), anna, english.lesson(), annaItem),
				verdictBody("correct", submittedAtOf(anna, annaItem)));
		// and in a new session the clock passes the maximum duration and teacher A resets the answer of "Anna"
		UUID next = activeSession(english, anna);
		SseStream nextStream = stream(teacher, teacherEvents(next));
		SseStream nextAnnaStream = stream(loggedInAs("anna@example.com"), STUDENT_EVENTS);
		nextStream.awaitEvent("state");
		nextAnnaStream.awaitEvent("state");
		testClock().advance(Duration.ofHours(12).plusMinutes(1));
		Response afterExpiry = teacher.delete(teacherItemPath(english.course(), anna, english.lesson(), annaItem));

		// then all calls answer 204
		for (Response response : List.of(veraVerdict, veraComment, afterEnd, afterExpiry)) {
			assertEquals(204, response.statusCode(), response.asString());
		}
		// and neither the student streams nor the teacher's streams receive answer-updated or answer-saved
		for (SseStream stream : List.of(teacherStream, nextStream, annaStream, nextAnnaStream)) {
			List<Item> seen = stream.readFor(QUIET);
			assertTrue(answerEventsOf(seen).isEmpty(), seen.toString());
		}
	}
}
