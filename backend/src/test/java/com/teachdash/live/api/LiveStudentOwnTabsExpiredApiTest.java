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
class LiveStudentOwnTabsExpiredApiTest extends LiveAnswerChangeApiTest {

	private static final Duration QUIET = Duration.ofSeconds(1);

	@Test
	@DisplayName("[live-lesson/R15-S5] A student with no active session on the lesson gets nothing")
	void aStudentWithNoActiveSessionOnTheLessonGetsNothing() {
		// given teacher A with "Anna" in the active session, "Вера" not in it and "Boris" in it with a second lesson open for him, and streams of "Anna" and "Boris"
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID second = anotherLesson(english, "Present perfect");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID vera = openStudent(english, "Вера", "vera@example.com");
		UUID boris = openStudent(english, "Boris", "boris@example.com");
		createAccess(english.course(), boris, second);
		UUID firstItem = gapFillItem(teacherA, english.lesson(), 1);
		UUID secondItem = gapFillItem(teacherA, second, 1);
		UUID session = activeSession(english, anna, boris);
		TestClient teacher = loggedInAs("a@example.com");
		TestClient annaClient = loggedInAs("anna@example.com");
		SseStream annaStream = stream(annaClient, STUDENT_EVENTS);
		SseStream borisStream = stream(loggedInAs("boris@example.com"), STUDENT_EVENTS);
		annaStream.awaitEvent("state");
		borisStream.awaitEvent("state");

		// when "Вера" submits an answer, "Boris" submits to an item of the second lesson
		Response veraSubmit = submitAnswer(loggedInAs("vera@example.com"), english.course(), english.lesson(),
				firstItem, gapAnswer("went"));
		Response borisSubmit = submitAnswer(loggedInAs("boris@example.com"), english.course(), second, secondItem,
				gapAnswer("went"));
		// and the session is ended and "Anna" submits and restarts an answer
		teacher.post(endPath(session)).then().statusCode(204);
		Response afterEnd = submitAnswer(annaClient, english.course(), english.lesson(), firstItem,
				gapAnswer("went"));
		Response restartAfterEnd = annaClient.delete(studentItemPath(english.course(), english.lesson(), firstItem));
		// and in a new session the clock passes the maximum duration and "Anna" submits again
		activeSession(english, anna);
		SseStream nextAnnaStream = stream(annaClient, STUDENT_EVENTS);
		nextAnnaStream.awaitEvent("state");
		testClock().advance(Duration.ofHours(12).plusMinutes(1));
		Response afterExpiry = submitAnswer(annaClient, english.course(), english.lesson(), firstItem,
				gapAnswer("went"));

		// then all calls succeed, the answers are stored or deleted
		for (Response response : List.of(veraSubmit, borisSubmit, afterEnd, afterExpiry)) {
			response.then().statusCode(200);
		}
		assertEquals(204, restartAfterEnd.statusCode(), restartAfterEnd.asString());
		assertEquals(3, countRows("answers"));
		assertEquals(1, countAnswers(vera, firstItem));
		assertEquals(1, countAnswers(anna, firstItem));
		// and no stream receives answer-updated
		for (SseStream stream : List.of(annaStream, borisStream, nextAnnaStream)) {
			List<Item> seen = stream.readFor(QUIET);
			assertTrue(answerEventsOf(seen).stream().noneMatch(event -> "answer-updated".equals(event.name())),
					seen.toString());
		}
	}
}
