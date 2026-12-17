package com.teachdash.live.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

import com.teachdash.live.support.LiveEventApiTest;
import com.teachdash.live.support.SseStream;
import com.teachdash.live.support.SseStream.Event;
import com.teachdash.live.support.SseStream.Item;
import com.teachdash.media.support.LogCapture;
import com.teachdash.support.TestClient;

/** The heartbeat is far longer than any wait here, so the tick cannot send anything: only the published event can. */
@TestPropertySource(properties = "teachdash.live.heartbeat=1h")
class LiveEventPublishedEndApiTest extends LiveEventApiTest {

	private static final Duration QUIET = Duration.ofMillis(500);

	@Test
	@DisplayName("[live-lesson/R4-S4] Ending the session sends ended to every stream and closes them, without a tick")
	void endingTheSessionSendsEndedWithoutATick() {
		// given an active session of teacher A with "Anna", two teacher streams of A and one stream of "Anna", teacher B with an open stream, and a heartbeat of one hour
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID session = activeSession(english, anna);
		UUID teacherB = teacher("Teacher B", "b@example.com");
		Teaching german = teaching(teacherB, "German A1", "Akkusativ");
		UUID sessionB = activeSession(german, openStudent(german, "Борис", "boris@example.com"));
		TestClient teacher = loggedInAs("a@example.com");
		SseStream tabOne = stream(teacher, teacherEvents(session));
		SseStream tabTwo = stream(teacher, teacherEvents(session));
		SseStream annaStream = stream(loggedInAs("anna@example.com"), STUDENT_EVENTS);
		SseStream otherTeacher = stream(loggedInAs("b@example.com"), teacherEvents(sessionB));

		// when teacher A ends the session
		teacher.post(endPath(session)).then().statusCode(204);

		// then each of the three streams receives ended within the wait bound and is closed by the server
		Instant endedAt = readSession(session).endedAt();
		for (SseStream stream : List.of(tabOne, tabTwo, annaStream)) {
			stream.awaitEvent("state");
			assertEquals(endedAt, assertEnded(stream.awaitEvent("ended"), session));
			assertTrue(stream.awaitClosed().stream().noneMatch(Event.class::isInstance));
		}
		// and teacher B's stream receives no event and stays open
		otherTeacher.awaitEvent("state");
		List<Item> other = otherTeacher.readFor(QUIET);
		assertTrue(other.stream().noneMatch(Event.class::isInstance), other.toString());
		assertFalse(other.stream().anyMatch(SseStream.Closed.class::isInstance));
	}

	@Test
	@DisplayName("Ending the session logs the close reason of the stream without user text")
	void endingTheSessionLogsTheCloseReason() throws InterruptedException {
		// given an active session of teacher A with "Anna" and an open teacher stream
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID session = activeSession(english, openStudent(english, "Anna", "anna@example.com"));
		TestClient teacher = loggedInAs("a@example.com");
		SseStream stream = stream(teacher, teacherEvents(session));
		stream.awaitEvent("state");

		try (LogCapture log = new LogCapture()) {
			// when teacher A ends the session
			teacher.post(endPath(session)).then().statusCode(204);
			stream.awaitClosed();

			// then the hub logs that the stream closed with the reason SESSION_ENDED and the session id
			String expected = "Live stream closed for session " + session;
			String line = null;
			for (int i = 0; i < 50 && line == null; i++) {
				line = log.infoMessages("InProcessLiveEventHub").stream()
						.filter(message -> message.startsWith(expected))
						.findFirst().orElse(null);
				if (line == null) {
					Thread.sleep(100);
				}
			}
			assertTrue(line != null && line.endsWith("reason SESSION_ENDED"), String.valueOf(line));
		}
	}
}
