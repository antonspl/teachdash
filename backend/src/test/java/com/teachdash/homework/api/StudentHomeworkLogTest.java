package com.teachdash.homework.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.homework.support.StudentHomeworkApiTest;
import com.teachdash.media.support.LogCapture;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** homework R4-S5: no homework text, answer or comment reaches the log. */
class StudentHomeworkLogTest extends StudentHomeworkApiTest {

	private static final List<String> SECRETS = List.of("секретныйзаголовок", "секретнаяинструкция",
			"секретныйотзыв", "секретныйответ", "секретныйкомментарий");

	@Test
	@DisplayName("[homework/R4-S5] No homework text, answer or comment reaches the log")
	void noHomeworkTextAnswerOrCommentReachesTheLog() {
		// given a logged-in student "Анна Иванова" with a homework with a secret title, instruction and review comment
		UUID teacher = createTeacher("a@example.com", TEACHER_PASSWORD);
		UUID course = createCourse(teacher, "Литература 9 класс", "ru", null);
		UUID anna = assignedStudent(teacher, course, "Анна Иванова", "anna@example.com");
		UUID lesson = createLesson(teacher, course, "Урок", 1);
		createAccess(course, anna, lesson);
		UUID part = createPart(teacher, lesson, "Часть", 1);
		UUID answered = createGapFillItem(teacher, part, "Лес", 1, 1, gap("кот"));
		UUID other = createGapFillItem(teacher, part, "Дом", 2, 1, gap("кот"));
		Instant now = Instant.now(clock);
		UUID first = createHomework(teacher, course, anna, "секретныйзаголовок", "секретнаяинструкция", null, "new",
				now, answered);
		setReviewComment(first, "секретныйотзыв", now);
		// and a gap-fill item answered with ["секретныйответ"] and commented "секретныйкомментарий" by the teacher
		createAnswer(anna, answered, "wrong", "[\"секретныйответ\"]");
		jdbc.sql(
				"update answers set comment_text = :text, commented_at = :at where student_id = :student and item_id = :item")
				.param("text", "секретныйкомментарий")
				.param("at", Timestamp.from(now))
				.param("student", anna)
				.param("item", answered)
				.update();
		// and a second homework of hers on review
		UUID second = createHomework(teacher, course, anna, null, null, null, "on review", now.minusSeconds(60),
				other);
		TestClient client = loggedInAs("anna@example.com");

		try (LogCapture capture = new LogCapture()) {
			// when she lists her homework, reads the first one, sends it and sends the second one
			Response list = listHomework(client);
			Response read = readHomework(client, first);
			Response sent = sendHomework(client, first);
			Response refused = sendHomework(client, second);

			// then the responses are 200, 200, 204 and 409
			assertEquals(List.of(200, 200, 204, 409),
					List.of(list.statusCode(), read.statusCode(), sent.statusCode(), refused.statusCode()));
			// and the captured log output contains none of the five secret strings
			String log = capture.text();
			for (String secret : SECRETS) {
				assertFalse(log.contains(secret), "The log holds " + secret);
			}
		}
	}
}
