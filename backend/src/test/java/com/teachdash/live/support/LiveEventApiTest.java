package com.teachdash.live.support;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.AfterEach;
import org.springframework.beans.factory.annotation.Value;

import com.teachdash.support.TestClient;

/** Base of the live event stream tests: opens streams with the login of a test client and closes them after each test. */
public abstract class LiveEventApiTest extends LiveSessionApiTest {

	protected static final String STUDENT_EVENTS = "/api/student/live-session/events";

	/** The heartbeat of the test profile. */
	@Value("${teachdash.live.heartbeat}")
	protected Duration heartbeat;

	private final List<SseStream> opened = new ArrayList<>();

	protected static String teacherEvents(Object sessionId) {
		return START + "/" + sessionId + "/events";
	}

	/** Opens a stream with the SESSION cookie of the client and waits for the response headers. */
	protected SseStream stream(TestClient client, String path) {
		return stream(client, path, Map.of());
	}

	protected SseStream stream(TestClient client, String path, Map<String, String> headers) {
		SseStream stream = SseStream.open(port, path, client.cookie("SESSION"), headers);
		opened.add(stream);
		return stream;
	}

	/** The time a number of heartbeats take, plus the usual bound for scheduling delay. */
	protected Duration heartbeats(int count) {
		return heartbeat.multipliedBy(count).plus(SseStream.WAIT);
	}

	@AfterEach
	void closeStreams() {
		opened.forEach(SseStream::close);
		opened.clear();
	}
}
