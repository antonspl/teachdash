package com.teachdash.homework.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.homework.support.HomeworkReviewApiTest;
import com.teachdash.media.support.LogCapture;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** homework R7-S7 and R8-S9: no answer, comment or title reaches the log. */
class HomeworkReviewLogTest extends HomeworkReviewApiTest {

	@Test
	@DisplayName("[homework/R7-S7] No answer, comment or title reaches the log on the read and the state PUT")
	void noAnswerCommentOrTitleReachesTheLogOnTheReadAndTheStatePut() {
		// given teacher A with a student and an on review homework holding a gap-fill item with the gap "секретныйключ"
		Setup setup = setup("Литература 9 класс", "ru", null, "Анна Иванова", "anna@example.com");
		UUID item = createGapFillItem(setup.teacher(), setup.part(), "секретныйзаголовок", 1, 1, gap("секретныйключ"));
		UUID homework = homeworkWithStates(setup, "on review", List.of(item), "todo");
		// and the item answered with ["секретныйответ"] and commented "секретныйкомментарий"
		createAnswer(setup.student(), item, "wrong", "[\"секретныйответ\"]");
		setComment(setup.student(), item, "секретныйкомментарий", Instant.now(clock));
		TestClient client = loggedInAs("a@example.com");
		UUID unknown = UUID.randomUUID();

		try (LogCapture capture = new LogCapture()) {
			// when teacher A reads the homework and sends the state done, and the same requests are refused for an unknown homework
			Response read = client.get(homeworkPath(setup.course(), setup.student(), homework));
			Response state = putState(client, statePath(setup.course(), setup.student(), homework, item), STATE_DONE);
			Response unknownRead = client.get(homeworkPath(setup.course(), setup.student(), unknown));
			Response unknownState = putState(client, statePath(setup.course(), setup.student(), unknown, item),
					STATE_DONE);

			// then the responses are 200 and 204 and 404
			assertEquals(List.of(200, 204, 404, 404), List.of(read.statusCode(), state.statusCode(),
					unknownRead.statusCode(), unknownState.statusCode()));
			// and the captured log output contains none of the secrets nor the title
			String log = capture.text();
			for (String secret : List.of("секретныйключ", "секретныйответ", "секретныйкомментарий",
					"секретныйзаголовок")) {
				assertFalse(log.contains(secret), "The log holds " + secret);
			}
		}
	}

	@Test
	@DisplayName("[homework/R8-S9] No comment text reaches the log")
	void noCommentTextReachesTheLog() {
		// given teacher A with a student and two on review homework, one with an item todo and one with an item done
		Setup setup = englishSetup();
		UUID open = homeworkWithItem(setup, "on review", "todo");
		UUID done = homeworkWithItem(setup, "on review", "done");
		TestClient client = loggedInAs("a@example.com");

		try (LogCapture capture = new LogCapture()) {
			// when teacher A returns the first with a comment, completes the second with one, and sends invalid returns
			Response returned = client.post(returnPath(setup.course(), setup.student(), open),
					commentBody("секретныйкомментарий"));
			Response completed = client.post(completePath(setup.course(), setup.student(), done),
					commentBody("секретныйвывод"));
			String invalid = "{\"comment\": \"секретный\\u0000сбой\"}";
			Response unknown = client.post(returnPath(setup.course(), setup.student(), UUID.randomUUID()), invalid);
			Response refused = client.post(returnPath(setup.course(), setup.student(), open), invalid);

			// then the responses are 204, 204, 404 and 400
			assertEquals(List.of(204, 204, 404, 400), List.of(returned.statusCode(), completed.statusCode(),
					unknown.statusCode(), refused.statusCode()));
			// and the captured log output contains none of the comments
			String log = capture.text();
			for (String secret : List.of("секретныйкомментарий", "секретныйвывод", "секретный")) {
				assertFalse(log.contains(secret), "The log holds " + secret);
			}
		}
	}
}
