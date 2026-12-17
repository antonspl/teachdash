package com.teachdash.live.support;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.springframework.beans.factory.annotation.Autowired;

import com.teachdash.live.domain.LiveEventHub;
import com.teachdash.live.support.SseStream.Closed;
import com.teachdash.live.support.SseStream.Event;
import com.teachdash.live.support.SseStream.Item;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.node.ObjectNode;

/** Base of the tests of the drafts a teacher reads and the events they send (live-lesson R14). */
public abstract class LiveDraftApiTest extends LiveAnswerChangeApiTest {

	/** How long a stream is watched for events that must not come; the heartbeat is too long to use here. */
	protected static final Duration QUIET = Duration.ofMillis(250);

	/** How long an event that must come is waited for. */
	private static final Duration PATIENCE = Duration.ofSeconds(5);

	@Autowired
	protected LiveEventHub hub;

	protected static Response send(TestClient student, Object itemId, String text) {
		return student.put(STUDENT_SESSION + "/drafts/" + itemId, "{\"answer\": \"" + text + "\"}");
	}

	protected static Response readDrafts(TestClient teacher, Object session, Object student) {
		return teacher.getWithQuery(sessionPath(session) + "/drafts", "studentId", student.toString());
	}

	/** The student and item of a draft-changed event, as one string. */
	protected static String changeOf(Event event) {
		return event.json().get("studentId").asString() + " " + event.json().get("itemId").asString();
	}

	/** The error body without the instance property, which is the request path. */
	public static JsonNode bodyWithoutInstance(Response response) {
		ObjectNode node = (ObjectNode) json(response);
		node.remove("instance");
		return node;
	}

	protected static String change(UUID student, UUID item) {
		return student + " " + item;
	}

	/**
	 * The draft-changed events that arrive: waits for the expected number, then watches for a little longer for more.
	 * Other events are skipped and nothing fails here, so a test can assert on the result at its THEN.
	 */
	protected List<Event> collectDraftChanges(SseStream stream, int expected) {
		List<Event> changes = new ArrayList<>();
		long deadline = System.nanoTime() + PATIENCE.toNanos();
		while (changes.size() < expected) {
			Item item = stream.poll(Duration.ofNanos(Math.max(deadline - System.nanoTime(), 0)));
			if (item == null || item instanceof Closed) {
				break;
			}
			if (item instanceof Event event && "draft-changed".equals(event.name())) {
				changes.add(event);
			}
		}
		for (Item item : stream.readFor(QUIET)) {
			if (item instanceof Event event && "draft-changed".equals(event.name())) {
				changes.add(event);
			}
		}
		return changes;
	}

	protected static List<String> changesOf(List<Event> events) {
		return events.stream().map(LiveDraftApiTest::changeOf).sorted().toList();
	}

	protected static List<String> sorted(String... changes) {
		return List.of(changes).stream().sorted().toList();
	}
}
