package com.teachdash.live.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.SmartLifecycle;

import com.teachdash.live.domain.LiveEventHub;
import com.teachdash.live.support.LiveEventApiTest;
import com.teachdash.live.support.SseStream;
import com.teachdash.live.support.SseStream.Comment;
import com.teachdash.live.support.SseStream.Event;
import com.teachdash.live.support.SseStream.Item;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

class LivePresenceEventApiTest extends LiveEventApiTest {

	private static final String STUDENT_PRESENCE = "/api/student/live-session/presence";

	private static final String PRESENCE = "presence-changed";

	private static final Set<String> STUDENT_EVENT_KEYS = Set.of("studentId", "connected");

	private static final Set<String> TEACHER_EVENT_KEYS = Set.of("teacherConnected");

	private static final Duration GRACE = Duration.ofSeconds(10);

	@Autowired
	private LiveEventHub hub;

	private static String teacherPresence(Object sessionId) {
		return START + "/" + sessionId + "/presence";
	}

	/** A stream that shows presence events and keeps every event read, so a test can look at them at any step. */
	private final class Watcher {

		private final SseStream stream;

		private final List<Event> events = new ArrayList<>();

		private boolean closed;

		private Watcher(SseStream stream) {
			this.stream = stream;
		}

		private void record(Item item) {
			if (item instanceof Event event) {
				events.add(event);
			}
			if (item instanceof SseStream.Closed) {
				closed = true;
			}
		}

		/** Takes in everything the stream holds now. */
		void drain() {
			Item item;
			while (!closed && (item = stream.poll(Duration.ZERO)) != null) {
				record(item);
			}
		}

		/** Waits for two keepalives and for a presence check that started after the call to finish. */
		void tick() {
			drain();
			long checksBefore = hub.presenceChecksCompleted();
			int comments = 0;
			long deadline = System.nanoTime() + heartbeats(3).toNanos();
			while (comments < 2) {
				Item item = stream.poll(Duration.ofNanos(Math.max(deadline - System.nanoTime(), 0)));
				if (item == null) {
					throw new AssertionError("no heartbeat tick within the bound; events " + events);
				}
				if (item instanceof SseStream.Closed) {
					throw new AssertionError("the stream closed while waiting for a tick; events " + events);
				}
				record(item);
				if (item instanceof Comment) {
					comments++;
				}
			}
			// the check running at the call may have started before it, so the second one to finish started after it
			long checksDeadline = System.nanoTime() + heartbeats(3).toNanos();
			while (hub.presenceChecksCompleted() < checksBefore + 2) {
				if (System.nanoTime() > checksDeadline) {
					throw new AssertionError("no presence check finished within the bound; events " + events);
				}
				try {
					Thread.sleep(10);
				}
				catch (InterruptedException e) {
					Thread.currentThread().interrupt();
					throw new AssertionError("interrupted while waiting for a presence check", e);
				}
			}
		}

		/** Reads until the server closes the stream. */
		void awaitClosed() {
			long deadline = System.nanoTime() + SseStream.WAIT.toNanos();
			while (!closed) {
				Item item = stream.poll(Duration.ofNanos(Math.max(deadline - System.nanoTime(), 0)));
				if (item == null) {
					throw new AssertionError("the stream was not closed; events " + events);
				}
				record(item);
			}
		}

		/** Reads until the stream holds that many presence events, within the usual bound. */
		void awaitPresence(int count) {
			long deadline = System.nanoTime() + SseStream.WAIT.toNanos();
			while (presence().size() < count) {
				Item item = stream.poll(Duration.ofNanos(Math.max(deadline - System.nanoTime(), 0)));
				if (item == null) {
					throw new AssertionError("expected " + count + " presence events but got " + presence());
				}
				if (item instanceof SseStream.Closed) {
					throw new AssertionError("the stream closed; presence events " + presence());
				}
				record(item);
			}
		}

		List<JsonNode> presence() {
			return events.stream().filter(event -> PRESENCE.equals(event.name())).map(Event::json).toList();
		}

		/** The data of the presence events as "studentId:connected" for a teacher stream. */
		List<String> studentPresence() {
			return presence().stream()
					.map(data -> {
						assertEquals(STUDENT_EVENT_KEYS, keys(data));
						return data.get("studentId").asString() + ":" + data.get("connected").asBoolean();
					})
					.toList();
		}

		/** The data of the presence events as the teacher's flag for a student stream. */
		List<Boolean> teacherPresenceFlags() {
			return presence().stream()
					.map(data -> {
						assertEquals(TEACHER_EVENT_KEYS, keys(data));
						return data.get("teacherConnected").asBoolean();
					})
					.toList();
		}

		List<String> eventNames() {
			return events.stream().map(Event::name).toList();
		}

		void close() {
			stream.close();
		}
	}

	/** Opens the stream and waits for its first event, so the hub holds the stream before the next step. */
	private Watcher watch(TestClient client, String path) {
		SseStream stream = stream(client, path).showPresence();
		stream.awaitEvent("state");
		return new Watcher(stream);
	}

	/** Waits until the hub counts the given number of open streams of the user: the hub has seen a close. */
	private void awaitOpenStreams(UUID user, int count) {
		long deadline = System.nanoTime() + heartbeats(3).toNanos();
		while (hub.openStreams(user) != count) {
			if (System.nanoTime() > deadline) {
				throw new AssertionError(
						"the hub counts " + hub.openStreams(user) + " open streams, expected " + count);
			}
			try {
				Thread.sleep(50);
			}
			catch (InterruptedException e) {
				Thread.currentThread().interrupt();
				throw new AssertionError("interrupted while waiting for the hub", e);
			}
		}
	}

	private static List<String> offlineOf(Watcher watcher) {
		return watcher.studentPresence().stream().filter(entry -> entry.endsWith(":false")).toList();
	}

	private static long teacherOffline(Watcher watcher) {
		return watcher.teacherPresenceFlags().stream().filter(flag -> !flag).count();
	}

	@Test
	@DisplayName("[live-lesson/R10-S1] A connect is announced at once to the teacher")
	void aConnectIsAnnouncedAtOnceToTheTeacher() {
		// given an active session of teacher A with "Anna" and "Борис", an open stream of teacher A and no stream of either student
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID boris = openStudent(english, "Борис", "boris@example.com");
		UUID session = activeSession(english, anna, boris);
		Watcher teacher = watch(loggedInAs("a@example.com"), teacherEvents(session));

		// when "Anna" opens the student stream
		Watcher annaStream = watch(loggedInAs("anna@example.com"), STUDENT_EVENTS);

		// then teacher A's stream receives presence-changed with exactly the studentId of "Anna" and connected true, without waiting for the grace
		teacher.awaitPresence(1);
		assertEquals(List.of(anna + ":true"), teacher.studentPresence());
		// and no event for "Борис"
		teacher.tick();
		assertEquals(List.of(anna + ":true"), teacher.studentPresence());
		annaStream.close();
		teacher.close();
	}

	@Test
	@DisplayName("[live-lesson/R10-S2] The teacher's connect is announced to the students and not to other teachers")
	void theTeachersConnectIsAnnouncedToTheStudentsAndNotToOtherTeachers() {
		// given an active session of "Мария Петрова" with "Анна Иванова" and "Ёлка" with open streams, and a teacher B with an active session and an open stream
		UUID teacher = teacher("Мария Петрова", "maria@example.com");
		Teaching literature = teaching(teacher, "Литература 9 класс", "Падежи и склонения");
		UUID anna = openStudent(literature, "Анна Иванова", "anna@example.com");
		UUID elka = openStudent(literature, "Ёлка", "elka@example.com");
		UUID session = activeSession(literature, anna, elka);
		UUID teacherB = teacher("Teacher B", "b@example.com");
		Teaching german = teaching(teacherB, "German A1", "Akkusativ");
		UUID sessionB = activeSession(german, openStudent(german, "Борис", "boris@example.com"));
		Watcher annaStream = watch(loggedInAs("anna@example.com"), STUDENT_EVENTS);
		Watcher elkaStream = watch(loggedInAs("elka@example.com"), STUDENT_EVENTS);
		Watcher teacherBStream = watch(loggedInAs("b@example.com"), teacherEvents(sessionB));

		// when the teacher opens her stream
		Watcher teacherStream = watch(loggedInAs("maria@example.com"), teacherEvents(session));

		// then both students' streams receive presence-changed with exactly teacherConnected true
		annaStream.awaitPresence(1);
		elkaStream.awaitPresence(1);
		assertEquals(List.of(true), annaStream.teacherPresenceFlags());
		assertEquals(List.of(true), elkaStream.teacherPresenceFlags());
		// and teacher B's stream receives nothing, and the teacher's own stream no presence-changed
		teacherBStream.tick();
		teacherStream.tick();
		assertEquals(List.of(), teacherBStream.presence());
		assertEquals(List.of(), teacherStream.presence());
		annaStream.close();
		elkaStream.close();
		teacherBStream.close();
		teacherStream.close();
	}

	@Test
	@DisplayName("[live-lesson/R10-S3] A disconnect is announced only after the grace period")
	void aDisconnectIsAnnouncedOnlyAfterTheGracePeriod() {
		// given an active session of teacher A with "Anna", an open stream of teacher A and one of "Anna", the clock fixed, and the grace of 10 s
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID session = activeSession(english, anna);
		TestClient teacherClient = loggedInAs("a@example.com");
		Watcher teacher = watch(teacherClient, teacherEvents(session));
		Watcher annaStream = watch(loggedInAs("anna@example.com"), STUDENT_EVENTS);

		// when "Anna"'s stream is closed by the client and the hub has seen the close, the clock is advanced by 9 s and a heartbeat tick passes
		annaStream.close();
		awaitOpenStreams(anna, 0);
		testClock().advance(GRACE.minusSeconds(1));
		teacher.tick();
		List<String> offlineAfterFirst = offlineOf(teacher);
		Response readAfterFirst = teacherClient.get(teacherPresence(session));
		// and the clock is advanced by 2 s more and a heartbeat tick passes again
		testClock().advance(Duration.ofSeconds(2));
		teacher.tick();
		Response readAfterSecond = teacherClient.get(teacherPresence(session));

		// then after the first tick teacher A's stream has received no offline event and the teacher presence read shows "Anna" connected
		assertEquals(List.of(), offlineAfterFirst);
		readAfterFirst.then().statusCode(200);
		assertEquals(true, json(readAfterFirst).get("participants").get(0).get("connected").asBoolean());
		// and after the second it receives presence-changed with exactly the studentId of "Anna" and connected false, once
		teacher.awaitPresence(2);
		assertEquals(List.of(anna + ":false"), offlineOf(teacher));
		// and the read shows her false
		readAfterSecond.then().statusCode(200);
		assertEquals(false, json(readAfterSecond).get("participants").get(0).get("connected").asBoolean());
		teacher.close();
	}

	@Test
	@DisplayName("[live-lesson/R10-S4] A reconnect within the grace period sends nothing")
	void aReconnectWithinTheGracePeriodSendsNothing() {
		// given an active session of teacher A with "Anna", an open stream of teacher A and one of "Anna", and the grace of 10 s
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID session = activeSession(english, anna);
		TestClient teacherClient = loggedInAs("a@example.com");
		TestClient annaClient = loggedInAs("anna@example.com");
		Watcher teacher = watch(teacherClient, teacherEvents(session));
		Watcher first = watch(annaClient, STUDENT_EVENTS);

		// when "Anna"'s stream is closed by the client and the hub has seen the close, the clock is advanced by 5 s, "Anna" opens the stream again, and the clock is advanced by 20 s with a heartbeat tick passing after each step
		first.close();
		awaitOpenStreams(anna, 0);
		testClock().advance(Duration.ofSeconds(5));
		teacher.tick();
		Watcher second = watch(annaClient, STUDENT_EVENTS);
		testClock().advance(Duration.ofSeconds(20));
		teacher.tick();
		Response read = teacherClient.get(teacherPresence(session));

		// then teacher A's stream receives no presence-changed after the first one for "Anna"'s connect
		teacher.awaitPresence(1);
		assertEquals(List.of(anna + ":true"), teacher.studentPresence());
		// and the teacher presence read shows "Anna" connected
		read.then().statusCode(200);
		assertEquals(true, json(read).get("participants").get(0).get("connected").asBoolean());
		second.close();
		teacher.close();
	}

	@Test
	@DisplayName("[live-lesson/R10-S5] Several tabs count as one presence")
	void severalTabsCountAsOnePresence() {
		// given an active session of teacher A with "Anna" with two open streams, an open stream of teacher A, and the grace of 10 s
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID session = activeSession(english, anna);
		TestClient annaClient = loggedInAs("anna@example.com");
		Watcher teacher = watch(loggedInAs("a@example.com"), teacherEvents(session));
		Watcher firstTab = watch(annaClient, STUDENT_EVENTS);
		Watcher secondTab = watch(annaClient, STUDENT_EVENTS);

		// when "Anna" closes the first tab and the hub has seen the close, the clock is advanced by 30 s with a heartbeat tick passing
		firstTab.close();
		awaitOpenStreams(anna, 1);
		testClock().advance(Duration.ofSeconds(30));
		teacher.tick();
		List<String> offlineAfterFirst = offlineOf(teacher);
		// and she closes the second tab, the hub has seen that close, and the clock is advanced by 11 s with a heartbeat tick passing
		secondTab.close();
		awaitOpenStreams(anna, 0);
		testClock().advance(Duration.ofSeconds(11));
		teacher.tick();

		// then teacher A's stream receives no offline event for "Anna" until the second close
		assertEquals(List.of(), offlineAfterFirst);
		// and then exactly one with connected false, after her first connect
		teacher.awaitPresence(2);
		assertEquals(List.of(anna + ":true", anna + ":false"), teacher.studentPresence());
		teacher.close();
	}

	@Test
	@DisplayName("[live-lesson/R10-S6] Students never receive another student's presence")
	void studentsNeverReceiveAnotherStudentsPresence() {
		// given an active session of teacher A with "Anna", "Boris" and "Вера", with an open stream of "Anna" and of "Boris", and an open stream of teacher A
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID boris = openStudent(english, "Boris", "boris@example.com");
		UUID vera = openStudent(english, "Вера", "vera@example.com");
		UUID session = activeSession(english, anna, boris, vera);
		TestClient teacherClient = loggedInAs("a@example.com");
		Watcher annaStream = watch(loggedInAs("anna@example.com"), STUDENT_EVENTS);
		Watcher borisStream = watch(loggedInAs("boris@example.com"), STUDENT_EVENTS);
		Watcher teacher = watch(teacherClient, teacherEvents(session));

		// when "Вера" opens a stream and closes it, the hub has seen the close, the clock is advanced by 11 s with a heartbeat tick passing
		Watcher veraStream = watch(loggedInAs("vera@example.com"), STUDENT_EVENTS);
		veraStream.close();
		awaitOpenStreams(vera, 0);
		testClock().advance(Duration.ofSeconds(11));
		annaStream.tick();
		// and teacher A opens a second tab and closes it, the hub has seen that close, and the clock is advanced by 11 s with a heartbeat tick passing
		Watcher secondTab = watch(teacherClient, teacherEvents(session));
		secondTab.close();
		awaitOpenStreams(teacherA, 1);
		testClock().advance(Duration.ofSeconds(11));
		annaStream.tick();
		borisStream.drain();
		teacher.drain();

		// then the streams of "Anna" and "Boris" receive only teacherConnected events, one for the teacher's first connect and none for the second tab
		assertEquals(List.of(true), annaStream.teacherPresenceFlags());
		assertEquals(List.of(true), borisStream.teacherPresenceFlags());
		// and teacher A's stream receives the events of "Вера" with her studentId
		teacher.awaitPresence(2);
		assertEquals(List.of(vera + ":true", vera + ":false"), teacher.studentPresence());
		annaStream.close();
		borisStream.close();
		teacher.close();
	}

	@Test
	@DisplayName("[live-lesson/R10-S7] A removed participant sends no event when their stream ends")
	void aRemovedParticipantSendsNoEventWhenTheirStreamEnds() {
		// given an active session of teacher A with "Anna" and "Борис", an open stream of teacher A and one of "Борис", and the participant row of "Борис" removed
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID boris = openStudent(english, "Борис", "boris@example.com");
		UUID session = activeSession(english, anna, boris);
		TestClient teacherClient = loggedInAs("a@example.com");
		Watcher teacher = watch(teacherClient, teacherEvents(session));
		Watcher borisStream = watch(loggedInAs("boris@example.com"), STUDENT_EVENTS);
		jdbc.sql("delete from live_session_participants where session_id = :session and student_id = :student")
				.param("session", session)
				.param("student", boris)
				.update();

		// when "Борис"'s stream is closed and the hub has seen the close, then the clock is advanced by 11 s and a heartbeat tick passes
		borisStream.close();
		awaitOpenStreams(boris, 0);
		testClock().advance(Duration.ofSeconds(11));
		teacher.tick();
		Response read = teacherClient.get(teacherPresence(session));

		// then teacher A's stream receives no presence-changed for "Борис" after the removal
		assertEquals(List.of(), offlineOf(teacher));
		// and the teacher presence read lists only "Anna"
		read.then().statusCode(200);
		JsonNode participants = json(read).get("participants");
		assertEquals(1, participants.size());
		assertEquals(anna.toString(), participants.get(0).get("studentId").asString());
		teacher.close();
	}

	@Test
	@DisplayName("[live-lesson/R10-S8] The hub stopping sends no presence event and a restart starts empty")
	void theHubStoppingSendsNoPresenceEventAndARestartStartsEmpty() {
		// given an active session of teacher A with "Anna", an open stream of teacher A and one of "Anna"
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID session = activeSession(english, anna);
		TestClient teacherClient = loggedInAs("a@example.com");
		TestClient annaClient = loggedInAs("anna@example.com");
		Watcher teacher = watch(teacherClient, teacherEvents(session));
		Watcher annaStream = watch(annaClient, STUDENT_EVENTS);
		SmartLifecycle lifecycle = (SmartLifecycle) hub;
		Response teacherRead;
		Response studentRead;
		Response reopened;
		List<Integer> counts;

		// when the hub is stopped, the clock is advanced by 11 s, the hub is started again, and teacher A reads the teacher presence and "Anna" reads the student presence before any stream is reopened
		teacher.awaitPresence(1);
		lifecycle.stop();
		try {
			counts = List.of(hub.openStreams(teacherA), hub.openStreams(anna));
			testClock().advance(Duration.ofSeconds(11));
		}
		finally {
			lifecycle.start();
		}
		teacher.awaitClosed();
		annaStream.awaitClosed();
		teacherRead = teacherClient.get(teacherPresence(session));
		studentRead = annaClient.get(STUDENT_PRESENCE);
		Watcher again = watch(annaClient, STUDENT_EVENTS);
		reopened = teacherClient.get(teacherPresence(session));
		Watcher witness = watch(teacherClient, teacherEvents(session));
		witness.tick();
		again.tick();

		// then at the stop the per-user counts are cleared and no presence-changed event is created
		assertEquals(List.of(0, 0), counts);
		assertEquals(List.of(anna + ":true"), teacher.studentPresence());
		assertEquals(List.of(), annaStream.presence());
		// and the teacher read shows "Anna" false and teacherConnected false
		teacherRead.then().statusCode(200);
		assertEquals(false, json(teacherRead).get("teacherConnected").asBoolean());
		assertEquals(false, json(teacherRead).get("participants").get(0).get("connected").asBoolean());
		// and the student read shows teacherConnected false
		studentRead.then().statusCode(200);
		assertEquals(false, json(studentRead).get("teacherConnected").asBoolean());
		// and when "Anna" opens a stream again the teacher read shows her true
		reopened.then().statusCode(200);
		assertEquals(true, json(reopened).get("participants").get(0).get("connected").asBoolean());
		// and a tick after the restart sends no offline event from the stop: only the reconnect of the teacher is seen
		assertEquals(List.of(), witness.presence());
		assertEquals(List.of(true), again.teacherPresenceFlags());
		witness.close();
		again.close();
	}

	@Test
	@DisplayName("[live-lesson/R10-S9] The teacher's disconnect is announced to the students only after the grace period")
	void theTeachersDisconnectIsAnnouncedToTheStudentsOnlyAfterTheGracePeriod() {
		// given an active session of "Мария Петрова" with "Анна Иванова" and "Ёлка" with open streams, an open stream of the teacher, and a teacher B with an open stream in her own session
		UUID teacher = teacher("Мария Петрова", "maria@example.com");
		Teaching literature = teaching(teacher, "Литература 9 класс", "Падежи и склонения");
		UUID anna = openStudent(literature, "Анна Иванова", "anna@example.com");
		UUID elka = openStudent(literature, "Ёлка", "elka@example.com");
		UUID session = activeSession(literature, anna, elka);
		UUID teacherB = teacher("Teacher B", "b@example.com");
		Teaching german = teaching(teacherB, "German A1", "Akkusativ");
		UUID sessionB = activeSession(german, openStudent(german, "Борис", "boris@example.com"));
		TestClient teacherClient = loggedInAs("maria@example.com");
		TestClient annaClient = loggedInAs("anna@example.com");
		Watcher annaStream = watch(annaClient, STUDENT_EVENTS);
		Watcher elkaStream = watch(loggedInAs("elka@example.com"), STUDENT_EVENTS);
		Watcher teacherBStream = watch(loggedInAs("b@example.com"), teacherEvents(sessionB));
		Watcher first = watch(teacherClient, teacherEvents(session));

		// when the teacher's stream is closed by the client and the hub has seen the close, the clock is advanced by 9 s and a heartbeat tick passes, "Анна Иванова" reads the student presence
		first.close();
		awaitOpenStreams(teacher, 0);
		testClock().advance(GRACE.minusSeconds(1));
		annaStream.tick();
		elkaStream.drain();
		long offlineAfterFirst = teacherOffline(annaStream) + teacherOffline(elkaStream);
		Response annaRead = annaClient.get(STUDENT_PRESENCE);
		// and the clock is advanced by 2 s and a heartbeat tick passes
		testClock().advance(Duration.ofSeconds(2));
		annaStream.tick();
		elkaStream.drain();
		List<Boolean> afterSecond = annaStream.teacherPresenceFlags();
		// then the teacher opens her stream again, closes it, the hub has seen that close, and a read follows after the clock is advanced by 5 s with a tick
		Watcher second = watch(teacherClient, teacherEvents(session));
		second.tick();
		second.close();
		awaitOpenStreams(teacher, 0);
		testClock().advance(Duration.ofSeconds(5));
		annaStream.tick();
		elkaStream.drain();
		teacherBStream.drain();
		Response teacherRead = teacherClient.get(teacherPresence(session));
		Response annaReadLast = annaClient.get(STUDENT_PRESENCE);

		// then after the first tick the students' streams have received no offline event and "Анна Иванова"'s read shows teacherConnected true
		assertEquals(0, offlineAfterFirst);
		annaRead.then().statusCode(200);
		assertEquals(true, json(annaRead).get("teacherConnected").asBoolean());
		// and after the second both students' streams receive teacherConnected false, once
		assertEquals(List.of(true, false), afterSecond);
		// and the teacher's reopen sends teacherConnected true, and the 5 s after her second close send nothing
		assertEquals(List.of(true, false, true), annaStream.teacherPresenceFlags());
		assertEquals(List.of(true, false, true), elkaStream.teacherPresenceFlags());
		// and teacher B's stream and the teacher's own receive none
		assertEquals(List.of(), teacherBStream.presence());
		assertEquals(List.of(), second.presence());
		// and the teacher read and the student read show the same teacherConnected
		teacherRead.then().statusCode(200);
		annaReadLast.then().statusCode(200);
		assertEquals(json(teacherRead).get("teacherConnected").asBoolean(),
				json(annaReadLast).get("teacherConnected").asBoolean());
		annaStream.close();
		elkaStream.close();
		teacherBStream.close();
	}

	@Test
	@DisplayName("[live-lesson/R10-S10] An ended session sends no presence event and keeps no entry")
	void anEndedSessionSendsNoPresenceEventAndKeepsNoEntry() {
		// given an active session of teacher A with "Anna" and "Борис", an open stream of teacher A, of "Anna" and of "Борис", the clock fixed, and the grace of 10 s
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID boris = openStudent(english, "Борис", "boris@example.com");
		UUID session = activeSession(english, anna, boris);
		UUID teacherW = teacher("Teacher W", "w@example.com");
		Teaching german = teaching(teacherW, "German A1", "Akkusativ");
		UUID sessionW = activeSession(german);
		TestClient teacherClient = loggedInAs("a@example.com");
		TestClient annaClient = loggedInAs("anna@example.com");
		Watcher witness = watch(loggedInAs("w@example.com"), teacherEvents(sessionW));
		Watcher teacher = watch(teacherClient, teacherEvents(session));
		Watcher annaStream = watch(annaClient, STUDENT_EVENTS);
		Watcher borisStream = watch(loggedInAs("boris@example.com"), STUDENT_EVENTS);

		// when "Anna"'s stream is closed by the client and the hub has seen the close, teacher A ends the session, and the clock is advanced by 11 s with a heartbeat tick passing
		annaStream.close();
		awaitOpenStreams(anna, 0);
		teacherClient.post(endPath(session)).then().statusCode(204);
		testClock().advance(Duration.ofSeconds(11));
		witness.tick();
		teacher.awaitClosed();
		borisStream.awaitClosed();
		Response teacherRead = teacherClient.get(teacherPresence(session));
		Response annaRead = annaClient.get(STUDENT_PRESENCE);
		UUID next = createSession(teacherA, english.course(), english.lesson(), Instant.now(clock), null, anna,
				boris);
		Watcher nextStream = watch(teacherClient, teacherEvents(next));
		Response nextRead = teacherClient.get(teacherPresence(next));
		nextStream.tick();

		// then each remaining stream received ended and then closed, and no stream received presence-changed after the end
		for (Watcher remaining : List.of(teacher, borisStream)) {
			List<String> names = remaining.eventNames();
			assertEquals("ended", names.get(names.size() - 1), names.toString());
		}
		// and the teacher presence read and the student presence read are 404 NOT_FOUND
		teacherRead.then().statusCode(404);
		assertEquals("NOT_FOUND", json(teacherRead).get("code").asString());
		annaRead.then().statusCode(404);
		assertEquals("NOT_FOUND", json(annaRead).get("code").asString());
		// and a new session opened afterwards with the same students shows "Anna" false and receives no offline event for her
		nextRead.then().statusCode(200);
		boolean annaConnected = false;
		for (JsonNode participant : json(nextRead).get("participants")) {
			if (anna.toString().equals(participant.get("studentId").asString())) {
				annaConnected = participant.get("connected").asBoolean();
			}
		}
		assertFalse(annaConnected);
		assertTrue(nextStream.presence().isEmpty(), nextStream.presence().toString());
		witness.close();
		nextStream.close();
	}
}
