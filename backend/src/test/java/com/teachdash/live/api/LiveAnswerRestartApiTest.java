package com.teachdash.live.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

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
import com.teachdash.live.support.SseStream.Event;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

class LiveAnswerRestartApiTest extends LiveAnswerChangeApiTest {

	@Autowired
	private AnswerRestartService restarts;

	@Autowired
	private TransactionTemplate transactions;

	@Test
	@DisplayName("[live-lesson/R11-S1] A student's restart of an item reaches the teacher")
	void aStudentsRestartOfAnItemReachesTheTeacher() {
		// given an active session of teacher A with "Anna" and "Boris", open streams of teacher A, "Anna" and "Boris", and an item "Anna" has answered
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID boris = openStudent(english, "Boris", "boris@example.com");
		UUID item = gapFillItem(teacherA, english.lesson(), 1);
		storeGapAnswer(anna, item);
		UUID session = activeSession(english, anna, boris);
		TestClient annaClient = loggedInAs("anna@example.com");
		SseStream teacherStream = stream(loggedInAs("a@example.com"), teacherEvents(session));
		SseStream annaStream = stream(annaClient, STUDENT_EVENTS);
		SseStream borisStream = stream(loggedInAs("boris@example.com"), STUDENT_EVENTS);
		teacherStream.awaitEvent("state");
		annaStream.awaitEvent("state");
		borisStream.awaitEvent("state");

		// when "Anna" restarts the item
		Response restarted = annaClient.delete(studentItemPath(english.course(), english.lesson(), item));

		// then the teacher's stream receives one answer-saved with exactly the ids of "Anna" and the item
		restarted.then().statusCode(204);
		assertSaved(teacherStream.awaitEvent(), anna, item);
		assertNoMoreEvents(teacherStream);
		// and when it arrives the answer is already gone
		assertEquals(0, countAnswers(anna, item));
		// and the streams of "Anna" receive one answer-updated with exactly the item id and no answer-saved
		assertUpdated(annaStream.awaitEvent(), item);
		assertNoMoreEvents(annaStream);
		// and the stream of "Boris" receives nothing
		assertNoMoreEvents(borisStream);
	}

	@Test
	@DisplayName("[live-lesson/R11-S2] A student's restart of a lesson sends one event per deleted answer, with Cyrillic data")
	void aStudentsRestartOfALessonSendsOneEventPerDeletedAnswer() {
		// given an active session of "Мария Петрова" with "Анна Иванова", an open teacher stream, three text items of which two are answered, and a fourth answered item locked by homework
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
		UUID session = createSession(teacher, course, lesson, Instant.now(clock), null, anna);
		SseStream teacherStream = stream(loggedInAs("maria@example.com"), teacherEvents(session));
		teacherStream.awaitEvent("state");

		// when "Анна Иванова" restarts the lesson
		Response restarted = loggedInAs("anna@example.com").delete(studentLessonPath(course, lesson));

		// then the teacher's stream receives exactly two answer-saved, one for each deleted answer
		restarted.then().statusCode(204);
		assertSavedSet(awaitEvents(teacherStream, 2), anna, first, second);
		assertNoMoreEvents(teacherStream);
		// and the whole text of the events contains neither "Анна Иванова" nor "родительный"
		String text = textOf(teacherStream);
		assertFalse(text.contains("Анна Иванова"), text);
		assertFalse(text.contains("родительный"), text);
	}

	@Test
	@DisplayName("[live-lesson/R11-S3] A teacher's reset of an item and of a lesson reaches every tab of that teacher only")
	void aTeachersResetReachesEveryTabOfThatTeacherOnly() {
		// given an active session of teacher A with "Anna" who answered three items, the third locked by homework, two teacher streams of A, and teacher B with an active session and a stream
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID first = gapFillItem(teacherA, english.lesson(), 1);
		UUID second = gapFillItem(teacherA, english.lesson(), 2);
		UUID third = gapFillItem(teacherA, english.lesson(), 3);
		for (UUID item : List.of(first, second, third)) {
			storeGapAnswer(anna, item);
		}
		lockByHomework(teacherA, english.course(), anna, third);
		UUID session = activeSession(english, anna);
		UUID teacherB = teacher("Teacher B", "b@example.com");
		Teaching german = teaching(teacherB, "German A1", "Akkusativ");
		UUID sessionB = activeSession(german, openStudent(german, "Борис", "boris@example.com"));
		TestClient teacher = loggedInAs("a@example.com");
		SseStream tabOne = stream(teacher, teacherEvents(session));
		SseStream tabTwo = stream(teacher, teacherEvents(session));
		SseStream otherTeacher = stream(loggedInAs("b@example.com"), teacherEvents(sessionB));
		for (SseStream tab : List.of(tabOne, tabTwo, otherTeacher)) {
			tab.awaitEvent("state");
		}

		// when teacher A resets the first answer and then resets the lesson
		Response itemReset = teacher.delete(teacherItemPath(english.course(), anna, english.lesson(), first));
		Response lessonReset = teacher.delete(teacherLessonPath(english.course(), anna, english.lesson()));

		// then each stream of teacher A receives three answer-saved, one for each item, the locked one included
		itemReset.then().statusCode(204);
		lessonReset.then().statusCode(204);
		for (SseStream tab : List.of(tabOne, tabTwo)) {
			assertSavedSet(awaitEvents(tab, 3), anna, first, second, third);
			assertNoMoreEvents(tab);
		}
		// and teacher B's stream receives nothing
		assertNoMoreEvents(otherTeacher);
	}

	@Test
	@DisplayName("[live-lesson/R11-S4] A delete that removes nothing sends nothing")
	void aDeleteThatRemovesNothingSendsNothing() {
		// given an active session of teacher A with "Anna", an open teacher stream and items "Anna" has not answered
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID item = gapFillItem(teacherA, english.lesson(), 1);
		UUID session = activeSession(english, anna);
		TestClient teacher = loggedInAs("a@example.com");
		TestClient annaClient = loggedInAs("anna@example.com");
		SseStream teacherStream = stream(teacher, teacherEvents(session));
		teacherStream.awaitEvent("state");

		// when "Anna" restarts an unanswered item and the lesson, and teacher A resets an unanswered item and the lesson
		List<Response> responses = List.of(
				annaClient.delete(studentItemPath(english.course(), english.lesson(), item)),
				annaClient.delete(studentLessonPath(english.course(), english.lesson())),
				teacher.delete(teacherItemPath(english.course(), anna, english.lesson(), item)),
				teacher.delete(teacherLessonPath(english.course(), anna, english.lesson())));

		// then all four calls answer 204 and the teacher's stream receives only keepalive comments
		for (Response response : responses) {
			assertEquals(204, response.statusCode(), response.asString());
		}
		assertOnlyKeepalives(teacherStream);
	}

	@Test
	@DisplayName("[live-lesson/R11-S6] A refused or rolled-back delete sends nothing")
	void aRefusedOrRolledBackDeleteSendsNothing() {
		// given an active session of teacher A with "Anna", an open teacher stream, an answered item locked by homework and a second answered item
		UUID teacherA = teacher("Teacher A", "a@example.com");
		Teaching english = teaching(teacherA, "English B1", "Past simple");
		UUID anna = openStudent(english, "Anna", "anna@example.com");
		UUID locked = gapFillItem(teacherA, english.lesson(), 1);
		UUID second = gapFillItem(teacherA, english.lesson(), 2);
		storeGapAnswer(anna, locked);
		storeGapAnswer(anna, second);
		lockByHomework(teacherA, english.course(), anna, locked);
		UUID session = activeSession(english, anna);
		TestClient annaClient = loggedInAs("anna@example.com");
		SseStream teacherStream = stream(loggedInAs("a@example.com"), teacherEvents(session));
		teacherStream.awaitEvent("state");

		// when "Anna" restarts the locked item, restarts an unknown item, and the restart of the second item runs inside a transaction that is rolled back
		Response lockedRestart = annaClient.delete(studentItemPath(english.course(), english.lesson(), locked));
		Response unknownRestart = annaClient
				.delete(studentItemPath(english.course(), english.lesson(), UUID.randomUUID()));
		transactions.executeWithoutResult(status -> {
			restarts.restartItem(anna, english.course(), english.lesson(), second);
			status.setRollbackOnly();
		});

		// then the responses are 409 HOMEWORK_LOCKED and 404 NOT_FOUND, and the rolled-back restart leaves the answer stored
		assertEquals(409, lockedRestart.statusCode());
		assertEquals("HOMEWORK_LOCKED", lockedRestart.jsonPath().getString("code"));
		assertEquals(404, unknownRestart.statusCode());
		assertEquals("NOT_FOUND", unknownRestart.jsonPath().getString("code"));
		assertEquals(1, countAnswers(anna, second));
		// and the teacher's stream receives only keepalive comments
		assertOnlyKeepalives(teacherStream);
	}
}
