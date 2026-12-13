package com.teachdash.homework.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;

import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.homework.support.StudentHomeworkApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

/** homework R5: the student sends a homework to review. */
class StudentHomeworkSendApiTest extends StudentHomeworkApiTest {

	@Test
	@DisplayName("[homework/R5-S1] A new homework is sent with unanswered items, and nothing else changes")
	void aNewHomeworkIsSentWithUnansweredItems() {
		// given a logged-in student "Anna Smith" assigned to a course of teacher A
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "en", "en");
		UUID anna = assignedStudent(teacher, course, "Anna Smith", "anna@example.com");
		UUID part = createPart(teacher, createLesson(teacher, course, "Greetings", 1), "Hello", 1);
		UUID one = createGapFillItem(teacher, part, "One", 1, 1, gap("cat"));
		UUID two = createGapFillItem(teacher, part, "Two", 2, 1, gap("cat"));
		UUID three = createGapFillItem(teacher, part, "Three", 3, 1, gap("cat"));
		// and a homework of hers with the status new, the title "Неделя 1" and three items of which one is answered
		UUID homework = createHomework(teacher, course, anna, "Неделя 1", null, null, "new", Instant.now(clock), one,
				two, three);
		createAnswer(anna, two, "wrong", "[\"dog\"]");
		AnswerRow answerBefore = readAnswer(anna, two);
		Instant sentAt = Instant.now(clock);
		TestClient client = loggedInAs("anna@example.com");

		// when Anna sends the homework, and then reads it and lists her homework
		Response send = sendHomework(client, homework);
		Response read = readHomework(client, homework);
		Response list = listHomework(client);

		// then the send is 204 with no body
		assertNoContentBody(send);
		// and the row is on review with sent_at equal to the clock and the completion and review columns null
		HomeworkRow row = readHomework(homework);
		assertEquals("on review", row.status());
		assertEquals(sentAt, row.sentAt());
		assertNull(row.completedAt());
		assertNull(row.reviewComment());
		assertNull(row.reviewCommentAt());
		// and the three item states stay todo and the answered item's row is unchanged
		assertEquals(List.of("todo", "todo", "todo"),
				readHomeworkItems(homework).stream().map(HomeworkItemRow::state).toList());
		assertEquals(answerBefore, readAnswer(anna, two));
		// and the read shows the status and sentAt, and the list shows the status
		JsonNode body = okHomework(read);
		assertEquals("on review", body.get("status").asString());
		assertEquals(sentAt, instantOf(body.get("sentAt")));
		assertEquals("on review", okList(list, 1).get(0).get("status").asString());
	}

	@Test
	@DisplayName("[homework/R5-S2] A returned homework is sent again, the send time is renewed and the review comment stays")
	void aReturnedHomeworkIsSentAgainAndTheSendTimeIsRenewed() {
		// given a logged-in student "Анна Иванова" with a returned homework, sent_at at T1, a review comment, completed_at null and two items done and redo
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "Литература 9 класс", "ru", null);
		UUID anna = assignedStudent(teacher, course, "Анна Иванова", "anna@example.com");
		UUID part = createPart(teacher, createLesson(teacher, course, "Урок", 1), "Часть", 1);
		UUID done = createGapFillItem(teacher, part, "Лес", 1, 1, gap("кот"));
		UUID redo = createGapFillItem(teacher, part, "Дом", 2, 1, gap("кот"));
		Instant sentBefore = Instant.now(clock).minus(Duration.ofHours(2));
		Instant commentedAt = Instant.now(clock).minus(Duration.ofHours(1));
		UUID homework = createHomework(teacher, course, anna, null, null, null, "returned", sentBefore, done, redo);
		setItemState(homework, done, "done");
		setItemState(homework, redo, "redo");
		setSentAt(homework, sentBefore);
		setReviewComment(homework, "Перепиши ещё раз, ёлка", commentedAt);
		// and the clock at T2 later than T1
		Instant sentAgain = Instant.now(clock);
		TestClient client = loggedInAs("anna@example.com");

		// when Анна sends the homework, and then sends it again
		Response first = sendHomework(client, homework);
		HomeworkRow afterFirst = readHomework(homework);
		Response second = sendHomework(client, homework);

		// then the first send is 204 and the row is on review with sent_at T2 and the comment as before
		assertNoContentBody(first);
		assertEquals("on review", afterFirst.status());
		assertEquals(sentAgain, afterFirst.sentAt());
		assertEquals("Перепиши ещё раз, ёлка", afterFirst.reviewComment());
		assertEquals(commentedAt, afterFirst.reviewCommentAt());
		assertNull(afterFirst.completedAt());
		// and the item states done and redo are unchanged
		assertEquals(List.of("done", "redo"),
				readHomeworkItems(homework).stream().map(HomeworkItemRow::state).toList());
		// and the second send is 409 HOMEWORK_NOT_SENDABLE and sent_at is still T2
		assertNotSendable(second);
		assertEquals(sentAgain, readHomework(homework).sentAt());
	}

	@Test
	@DisplayName("[homework/R5-S3] A homework that is on review or completed is not sendable")
	void aHomeworkOnReviewOrCompletedIsNotSendable() {
		// given a logged-in student "Anna Smith" with a homework on review with sent_at T1 and one completed with sent_at T1 and completed_at set
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "English B1", "en", "en");
		UUID anna = assignedStudent(teacher, course, "Anna Smith", "anna@example.com");
		UUID part = createPart(teacher, createLesson(teacher, course, "Greetings", 1), "Hello", 1);
		UUID one = createGapFillItem(teacher, part, "One", 1, 1, gap("cat"));
		UUID two = createGapFillItem(teacher, part, "Two", 2, 1, gap("cat"));
		Instant sentBefore = Instant.now(clock).minus(Duration.ofHours(2));
		UUID onReview = createHomework(teacher, course, anna, null, null, null, "on review", sentBefore, one);
		setSentAt(onReview, sentBefore);
		UUID completed = createHomework(teacher, course, anna, null, null, null, "completed", sentBefore, two);
		setSentAt(completed, sentBefore);
		setCompletedAt(completed, sentBefore.plus(Duration.ofHours(1)));
		List<HomeworkRow> before = readAllHomework();
		TestClient client = loggedInAs("anna@example.com");

		// when Anna sends each of them
		Response first = sendHomework(client, onReview);
		Response second = sendHomework(client, completed);

		// then both responses are 409 HOMEWORK_NOT_SENDABLE and the rows are unchanged
		assertNotSendable(first);
		assertNotSendable(second);
		assertEquals(before, readAllHomework());
	}
}
