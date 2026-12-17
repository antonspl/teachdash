package com.teachdash.live.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.live.support.LiveEventApiTest;
import com.teachdash.live.support.SseStream;
import com.teachdash.live.support.SseStream.Event;
import com.teachdash.live.support.SseStream.Item;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** The heartbeat is far longer than any wait here, so no tick closes the stream of the expired session first. */
@TestPropertySource(properties = "teachdash.live.heartbeat=1h")
class LiveEventExpiredSessionApiTest extends LiveEventApiTest {

	private static final Duration QUIET = Duration.ofMillis(500);

	@Test
	@DisplayName("[live-lesson/R5-S4] A session past the maximum duration is not announced")
	void aSessionPastTheMaximumDurationIsNotAnnounced() {
		// given teacher A with "Anna", a new session with "Anna" and an open teacher stream, and a heartbeat of one hour
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID otherItem = gapFillItem(teacherA, english.lesson(), 2);
		TestClient teacher = loggedInAs("a@example.com");
		TestClient annaClient = loggedInAs("anna@example.com");
		UUID next = activeSession(english, anna);
		SseStream nextStream = stream(teacher, teacherEvents(next));
		nextStream.awaitEvent("state");

		// when the clock passes the maximum duration and "Anna" submits
		testClock().advance(Duration.ofHours(12).plusMinutes(1));
		Response afterExpiry = submitAnswer(annaClient, english.course(), english.lesson(), otherItem,
				gapAnswer("went"));

		// then the submit is 200 and stored
		afterExpiry.then().statusCode(200);
		assertEquals(1, countRows("answers"));
		// and the teacher's stream receives no answer-saved
		List<Item> seen = nextStream.readFor(QUIET);
		assertTrue(seen.stream()
				.filter(Event.class::isInstance)
				.map(Event.class::cast)
				.noneMatch(event -> "answer-saved".equals(event.name())), seen.toString());
	}
}
