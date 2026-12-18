package com.teachdash.live.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.transaction.support.TransactionTemplate;

import com.teachdash.answers.domain.AnswerRestartService;
import com.teachdash.live.support.LiveAnswerChangeApiTest;
import com.teachdash.live.support.SseStream;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

class LiveStudentOwnTabsApiTest extends LiveAnswerChangeApiTest {

	@Autowired
	private AnswerRestartService restarts;

	@Autowired
	private TransactionTemplate transactions;

	private static void awaitStates(SseStream... streams) {
		for (SseStream stream : streams) {
			stream.awaitEvent("state");
		}
	}

	@Test
	@DisplayName("[live-lesson/R15-S1] A submit reaches every tab of the student and nobody else")
	void aSubmitReachesEveryTabOfTheStudentAndNobodyElse() {
		// given an active session of teacher A with "Anna" and "Boris", two streams of "Anna", one of "Boris" and one of teacher A, and a gap-fill item
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID boris = openStudent(english, "Boris", "boris@example.com");
		UUID item = gapFillItem(teacherA, english.lesson(), 1);
		UUID session = activeSession(english, anna, boris);
		TestClient annaClient = loggedInAs("anna@example.com");
		SseStream annaOne = stream(annaClient, STUDENT_EVENTS);
		SseStream annaTwo = stream(annaClient, STUDENT_EVENTS);
		SseStream borisStream = stream(loggedInAs("boris@example.com"), STUDENT_EVENTS);
		SseStream teacherStream = stream(loggedInAs("a@example.com"), teacherEvents(session));
		awaitStates(annaOne, annaTwo, borisStream, teacherStream);

		// when "Anna" submits the answer "went" to the item
		Response submitted = submitAnswer(annaClient, english.course(), english.lesson(), item, gapAnswer("went"));

		// then both streams of "Anna" receive one answer-updated with exactly the item id and no answer-saved
		submitted.then().statusCode(200);
		for (SseStream stream : List.of(annaOne, annaTwo)) {
			assertUpdated(stream.awaitEvent(), item);
			// and when it arrives the stored answer is already readable by "Anna"
			JsonNode entries = json(annaClient.get(studentLessonPath(english.course(), english.lesson())));
			assertEquals(1, entries.size());
			assertEquals(item.toString(), entries.get(0).get("itemId").asString());
			assertNoMoreEvents(stream);
		}
		// and the stream of "Boris" receives nothing
		assertNoMoreEvents(borisStream);
		// and the teacher's stream receives answer-saved as R5 says and no answer-updated
		assertSaved(teacherStream.awaitEvent(), anna, item);
		assertNoMoreEvents(teacherStream);
	}

	@Test
	@DisplayName("[live-lesson/R15-S2] A restart of an item reaches every tab of the student")
	void aRestartOfAnItemReachesEveryTabOfTheStudent() {
		// given an active session of teacher A with "Anna" and "Boris", two streams of "Anna", one of "Boris" and an item "Anna" has answered
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID boris = openStudent(english, "Boris", "boris@example.com");
		UUID item = gapFillItem(teacherA, english.lesson(), 1);
		storeGapAnswer(anna, item);
		activeSession(english, anna, boris);
		TestClient annaClient = loggedInAs("anna@example.com");
		SseStream annaOne = stream(annaClient, STUDENT_EVENTS);
		SseStream annaTwo = stream(annaClient, STUDENT_EVENTS);
		SseStream borisStream = stream(loggedInAs("boris@example.com"), STUDENT_EVENTS);
		awaitStates(annaOne, annaTwo, borisStream);

		// when "Anna" restarts the item
		Response restarted = annaClient.delete(studentItemPath(english.course(), english.lesson(), item));

		// then both streams of "Anna" receive one answer-updated with exactly the item id
		restarted.then().statusCode(204);
		for (SseStream stream : List.of(annaOne, annaTwo)) {
			assertUpdated(stream.awaitEvent(), item);
			// and when it arrives the answer is already gone
			assertEquals(0, countAnswers(anna, item));
			assertNoMoreEvents(stream);
		}
		// and the stream of "Boris" receives nothing
		assertNoMoreEvents(borisStream);
	}

	@Test
	@DisplayName("[live-lesson/R15-S3] A restart of a lesson sends one event per deleted answer, with Cyrillic data")
	void aRestartOfALessonSendsOneEventPerDeletedAnswer() {
		// given an active session of "Мария Петрова" with "Анна Иванова" and a stream of hers, three text items of which two are answered, and a fourth answered item locked by homework
		UUID teacher = teacher("Мария Петрова", "maria@example.com");
		UUID course = createCourse(teacher, "Литература 9 класс", "ru", null);
		UUID lesson = createLesson(teacher, course, "Падежи и склонения", 1);
		UUID anna = openStudent(teacher, course, lesson, "Анна Иванова", "anna@example.com");
		UUID first = freeTextItem(teacher, lesson, 1, "Назовите падеж.");
		UUID second = freeTextItem(teacher, lesson, 2, "Назовите другой падеж.");
		freeTextItem(teacher, lesson, 3, "Назовите третий падеж.");
		UUID locked = freeTextItem(teacher, lesson, 4, "Назовите четвёртый падеж.");
		storeTextAnswer(anna, first, "родительный");
		storeTextAnswer(anna, second, "дательный");
		storeTextAnswer(anna, locked, "творительный");
		lockByHomework(teacher, course, anna, locked);
		createSession(teacher, course, lesson, Instant.now(clock), null, anna);
		SseStream annaStream = stream(loggedInAs("anna@example.com"), STUDENT_EVENTS);
		awaitStates(annaStream);

		// when "Анна Иванова" restarts the lesson
		Response restarted = loggedInAs("anna@example.com").delete(studentLessonPath(course, lesson));

		// then her stream receives exactly two answer-updated, one for each deleted answer
		restarted.then().statusCode(204);
		assertUpdatedSet(awaitEvents(annaStream, 2), first, second);
		assertNoMoreEvents(annaStream);
		assertEquals(1, countAnswers(anna, locked));
		// and the whole text of the events contains neither "Анна Иванова" nor "родительный"
		String text = textOf(annaStream);
		assertFalse(text.contains("Анна Иванова"), text);
		assertFalse(text.contains("родительный"), text);
	}

	@Test
	@DisplayName("[live-lesson/R15-S4] A rejected, rolled-back or empty call sends nothing")
	void aRejectedRolledBackOrEmptyCallSendsNothing() {
		// given an active session of teacher A with "Anna" and a stream of hers, an answered text item, an answered text item locked by homework and an unanswered text item
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID answered = freeTextItem(teacherA, english.lesson(), 1, "Say hello.");
		UUID locked = freeTextItem(teacherA, english.lesson(), 2, "Say goodbye.");
		UUID unanswered = freeTextItem(teacherA, english.lesson(), 3, "Say thanks.");
		storeTextAnswer(anna, answered, "Hello");
		storeTextAnswer(anna, locked, "Bye");
		lockByHomework(teacherA, english.course(), anna, locked);
		activeSession(english, anna);
		TestClient annaClient = loggedInAs("anna@example.com");
		SseStream annaStream = stream(annaClient, STUDENT_EVENTS);
		awaitStates(annaStream);

		// when "Anna" restarts the locked item, restarts an unknown item, submits an invalid body to the answered text item, restarts the unanswered item and the restart of the answered text item is rolled back
		Response lockedRestart = annaClient.delete(studentItemPath(english.course(), english.lesson(), locked));
		Response unknownRestart = annaClient
				.delete(studentItemPath(english.course(), english.lesson(), UUID.randomUUID()));
		Response invalid = submitAnswer(annaClient, english.course(), english.lesson(), answered, "{}");
		Response emptyRestart = annaClient.delete(studentItemPath(english.course(), english.lesson(), unanswered));
		transactions.executeWithoutResult(status -> {
			restarts.restartItem(anna, english.course(), english.lesson(), answered);
			status.setRollbackOnly();
		});

		// then the responses are 409 HOMEWORK_LOCKED, 404 NOT_FOUND, 400 VALIDATION_FAILED and 204
		assertEquals(409, lockedRestart.statusCode());
		assertEquals("HOMEWORK_LOCKED", lockedRestart.jsonPath().getString("code"));
		assertEquals(404, unknownRestart.statusCode());
		assertEquals("NOT_FOUND", unknownRestart.jsonPath().getString("code"));
		assertEquals(400, invalid.statusCode());
		assertEquals("VALIDATION_FAILED", invalid.jsonPath().getString("code"));
		assertEquals(204, emptyRestart.statusCode());
		// and the rolled-back restart leaves the answer stored
		assertEquals(1, countAnswers(anna, answered));
		// and her stream receives no answer-updated, only keepalive comments
		assertOnlyKeepalives(annaStream);
	}

	@Test
	@DisplayName("[live-lesson/R15-S6] Another student and the owning teacher never get the student's event")
	void anotherStudentAndTheOwningTeacherNeverGetTheStudentsEvent() {
		// given an active session of teacher A with "Anna" and "Boris", and streams of "Anna", "Boris", teacher A and a teacher B with an active session on another course
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID boris = openStudent(english, "Boris", "boris@example.com");
		UUID item = gapFillItem(teacherA, english.lesson(), 1);
		UUID session = activeSession(english, anna, boris);
		UUID teacherB = teacher("Teacher B", "b@example.com");
		Teaching german = teaching(teacherB, "German A1", "Akkusativ");
		UUID sessionB = activeSession(german, openStudent(german, "Борис", "boris-b@example.com"));
		TestClient annaClient = loggedInAs("anna@example.com");
		SseStream annaStream = stream(annaClient, STUDENT_EVENTS);
		SseStream borisStream = stream(loggedInAs("boris@example.com"), STUDENT_EVENTS);
		SseStream teacherStream = stream(loggedInAs("a@example.com"), teacherEvents(session));
		SseStream otherTeacher = stream(loggedInAs("b@example.com"), teacherEvents(sessionB));
		awaitStates(annaStream, borisStream, teacherStream, otherTeacher);

		// when "Anna" submits an answer and restarts it
		Response submitted = submitAnswer(annaClient, english.course(), english.lesson(), item, gapAnswer("went"));
		Response restarted = annaClient.delete(studentItemPath(english.course(), english.lesson(), item));

		// then only the streams of "Anna" receive answer-updated, two of them and no answer-saved
		submitted.then().statusCode(200);
		restarted.then().statusCode(204);
		assertUpdatedSet(List.of(annaStream.awaitEvent()), item);
		assertUpdatedSet(List.of(annaStream.awaitEvent()), item);
		assertNoMoreEvents(annaStream);
		// and the streams of "Boris" and teacher B receive nothing
		assertNoMoreEvents(borisStream);
		assertNoMoreEvents(otherTeacher);
		// and the stream of teacher A receives no answer-updated
		List<SseStream.Item> seen = readQuiet(teacherStream);
		assertTrue(answerEventsOf(seen).stream().noneMatch(event -> "answer-updated".equals(event.name())),
				seen.toString());
	}
}
