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
class LiveAnswerRestartExpiredApiTest extends LiveAnswerChangeApiTest {

	private static final Duration QUIET = Duration.ofMillis(500);

	@Test
	@DisplayName("[live-lesson/R11-S5] Only a participant of an active session on that lesson is announced")
	void onlyAParticipantOfAnActiveSessionOnThatLessonIsAnnounced() {
		// given teacher A with "Anna" in the session, "Вера" not in it and "Boris" in it with a second lesson open for him, each with an answer, and an open teacher stream
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID second = anotherLesson(english, "Present perfect");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID vera = openStudent(english, "Вера", "vera@example.com");
		UUID boris = openStudent(english, "Boris", "boris@example.com");
		createAccess(english.course(), boris, second);
		UUID annaItem = gapFillItem(teacherA, english.lesson(), 1);
		UUID annaOther = gapFillItem(teacherA, english.lesson(), 2);
		UUID veraItem = gapFillItem(teacherA, english.lesson(), 3);
		UUID borisItem = gapFillItem(teacherA, second, 1);
		storeGapAnswer(anna, annaItem);
		storeGapAnswer(anna, annaOther);
		storeGapAnswer(vera, veraItem);
		storeGapAnswer(boris, borisItem);
		UUID session = activeSession(english, anna, boris);
		TestClient teacher = loggedInAs("a@example.com");
		SseStream firstStream = stream(teacher, teacherEvents(session));
		firstStream.awaitEvent("state");

		// when "Вера" restarts her item, "Boris" restarts the item of the second lesson, the session is ended and "Anna" restarts her item
		Response veraRestart = loggedInAs("vera@example.com")
				.delete(studentItemPath(english.course(), english.lesson(), veraItem));
		Response borisRestart = loggedInAs("boris@example.com")
				.delete(studentItemPath(english.course(), second, borisItem));
		teacher.post(endPath(session)).then().statusCode(204);
		Response afterEnd = loggedInAs("anna@example.com")
				.delete(studentItemPath(english.course(), english.lesson(), annaItem));
		// and in a new session the clock passes the maximum duration and teacher A resets the answer of "Anna"
		UUID next = activeSession(english, anna);
		SseStream nextStream = stream(teacher, teacherEvents(next));
		nextStream.awaitEvent("state");
		testClock().advance(Duration.ofHours(12).plusMinutes(1));
		Response afterExpiry = teacher.delete(teacherItemPath(english.course(), anna, english.lesson(), annaOther));

		// then all calls answer 204 and the answers are gone
		for (Response response : List.of(veraRestart, borisRestart, afterEnd, afterExpiry)) {
			assertEquals(204, response.statusCode(), response.asString());
		}
		assertEquals(0, countAnswers(vera, veraItem) + countAnswers(boris, borisItem) + countAnswers(anna, annaItem)
				+ countAnswers(anna, annaOther));
		// and the teacher's streams receive no answer-saved for them
		for (SseStream stream : List.of(firstStream, nextStream)) {
			List<Item> seen = stream.readFor(QUIET);
			assertTrue(answerEventsOf(seen).isEmpty(), seen.toString());
		}
	}
}
