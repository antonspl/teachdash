package com.teachdash.homework.api;

import static org.junit.jupiter.api.Assertions.assertAll;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.time.Duration;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.homework.support.HomeworkReviewApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

/** homework R7: the teacher sets the state of an item while the homework is on review. */
class HomeworkItemStateApiTest extends HomeworkReviewApiTest {

	@Test
	@DisplayName("[homework/R7-S3] The item state is set while the homework is on review, changes only that item and may repeat")
	void theItemStateIsSetAndMayRepeat() {
		// given teacher A with a student, an on review homework holding the answered items "One" and "Two" in the state todo
		Setup setup = englishSetup();
		UUID one = answeredItem(setup, "One");
		UUID two = answeredItem(setup, "Two");
		UUID homework = homeworkWithStates(setup, "on review", List.of(one, two), "todo", "todo");
		Rows before = rows();
		testClock().advance(Duration.ofHours(1));
		TestClient client = loggedInAs("a@example.com");

		// when teacher A sends PUT of the state done for "One", done for "One" again, redo for "Two" and todo for "One"
		Response first = putState(client, statePath(setup.course(), setup.student(), homework, one),
				"{\"state\": \"done\"}");
		List<String> afterFirst = statesOf(homework);
		Response again = putState(client, statePath(setup.course(), setup.student(), homework, one),
				"{\"state\": \"done\"}");
		List<String> afterAgain = statesOf(homework);
		Response redo = putState(client, statePath(setup.course(), setup.student(), homework, two),
				"{\"state\": \"redo\"}");
		List<String> afterRedo = statesOf(homework);
		Response todo = putState(client, statePath(setup.course(), setup.student(), homework, one),
				"{\"state\": \"todo\"}");
		List<String> afterTodo = statesOf(homework);
		Response read = client.get(homeworkPath(setup.course(), setup.student(), homework));

		// then each response is 204 with no body
		for (Response response : List.of(first, again, redo, todo)) {
			assertNoContentBody(response);
		}
		// and the states after each are done/todo, done/todo, done/redo and todo/redo
		assertAll(
				() -> assertEquals(List.of("done", "todo"), afterFirst),
				() -> assertEquals(List.of("done", "todo"), afterAgain),
				() -> assertEquals(List.of("done", "redo"), afterRedo),
				() -> assertEquals(List.of("todo", "redo"), afterTodo));
		// and the status stays on review and no answer, verdict or comment has changed
		assertEquals("on review", readHomework(homework).status());
		assertEquals(before.answers(), rows().answers());
		// and the read shows the last states
		JsonNode items = tree(read).get("items");
		assertEquals(List.of("todo", "redo"), items.valueStream().map(i -> i.get("state").asString()).toList());
	}

	@Test
	@DisplayName("[homework/R7-S4] An item not in the homework is 404 before a bad body, a bad body is 400 and any other status is 409")
	void anItemNotInTheHomeworkIs404BeforeABadBody() {
		// given teacher A with a student, a lesson holding "One" and "Two" ("Two" in no homework) and an on review homework holding "One"
		Setup setup = englishSetup();
		UUID one = answeredItem(setup, "One");
		UUID two = answeredItem(setup, "Two");
		UUID onReview = homeworkWithStates(setup, "on review", List.of(one), "todo");
		// and three more, each holding an item of its own, with the statuses new, returned and completed
		UUID newItem = answeredItem(setup, "Three");
		UUID returnedItem = answeredItem(setup, "Four");
		UUID completedItem = answeredItem(setup, "Five");
		UUID fresh = homeworkWithStates(setup, "new", List.of(newItem), "todo");
		UUID returned = homeworkWithStates(setup, "returned", List.of(returnedItem), "todo");
		UUID completed = homeworkWithStates(setup, "completed", List.of(completedItem), "done");
		testClock().advance(Duration.ofHours(1));
		Rows before = rows();
		TestClient client = loggedInAs("a@example.com");
		String path = statePath(setup.course(), setup.student(), onReview, one);

		// when teacher A sends the bodies to the on review homework for "One"
		Response empty = putState(client, path, "{}");
		Response nullState = putState(client, path, "{\"state\": null}");
		Response unknownState = putState(client, path, "{\"state\": \"finished\"}");
		Response number = putState(client, path, "{\"state\": 1}");
		Response noBody = client.put(path);
		Response array = putState(client, path, "[]");
		Response string = putState(client, path, "\"x\"");
		Response five = putState(client, path, "5");
		Response invalid = putState(client, path, "{\"state\":");
		Response trailing = putState(client, path, "{\"state\": \"done\"} x");
		// and for "Two", which is in no homework
		String twoPath = statePath(setup.course(), setup.student(), onReview, two);
		Response twoDone = putState(client, twoPath, STATE_DONE);
		Response twoBad = putState(client, twoPath, "{\"state\": \"finished\"}");
		// and the state done for the item of the new, returned and completed homework, and an invalid state for the completed one
		Response newDone = putState(client, statePath(setup.course(), setup.student(), fresh, newItem), STATE_DONE);
		Response returnedDone = putState(client, statePath(setup.course(), setup.student(), returned, returnedItem),
				STATE_DONE);
		String completedPath = statePath(setup.course(), setup.student(), completed, completedItem);
		Response completedDone = putState(client, completedPath, STATE_DONE);
		Response completedBad = putState(client, completedPath, "{\"state\": \"finished\"}");

		// then the missing, null, no-body and non-object bodies are 400 VALIDATION_FAILED at state with REQUIRED
		for (Response response : List.of(empty, nullState, noBody, array, string, five)) {
			assertErrors(response, List.of(error("state", "REQUIRED")));
		}
		// and the unknown state is INVALID_FORMAT, the number INVALID_TYPE, the broken JSON and the trailing text MALFORMED_REQUEST
		assertErrors(unknownState, List.of(error("state", "INVALID_FORMAT")));
		assertErrors(number, List.of(error("state", "INVALID_TYPE")));
		assertMalformed(invalid);
		assertMalformed(trailing);
		// and both requests for "Two" are 404
		assertPlainError(twoDone, 404, "NOT_FOUND");
		assertPlainError(twoBad, 404, "NOT_FOUND");
		// and the three valid requests are 409 HOMEWORK_NOT_ON_REVIEW and the last one is 400
		assertNotOnReview(newDone);
		assertNotOnReview(returnedDone);
		assertNotOnReview(completedDone);
		assertErrors(completedBad, List.of(error("state", "INVALID_FORMAT")));
		// and no state or updated_at has changed
		assertEquals(before, rows());
	}
}
