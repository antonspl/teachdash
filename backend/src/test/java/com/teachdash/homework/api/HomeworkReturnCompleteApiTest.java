package com.teachdash.homework.api;

import static org.junit.jupiter.api.Assertions.assertAll;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.homework.support.HomeworkReviewApiTest;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

/** homework R8: the teacher returns or completes a homework with an overall comment. */
class HomeworkReturnCompleteApiTest extends HomeworkReviewApiTest {

	private static List<String> states(JsonNode homework) {
		return homework.get("items").valueStream().map(i -> i.get("state").asString()).toList();
	}

	private static String textOf(JsonNode node) {
		return node.isNull() ? null : node.asString();
	}

	private static JsonNode itemOf(JsonNode homework, UUID id) {
		for (JsonNode item : homework.get("items")) {
			String key = item.has("itemId") ? "itemId" : "id";
			if (id.toString().equals(item.get(key).asString())) {
				return item;
			}
		}
		throw new IllegalStateException("No item " + id);
	}

	@Test
	@DisplayName("[homework/R8-S1] A return sets the items not done to redo and the comment on both sides, and answers stay as they were")
	void aReturnSetsTheItemsNotDoneToRedoAndTheComment() {
		// given teacher A with "Anna Smith" and an on review homework holding the answered items "One" (done), "Two" (todo) and "Three" (redo)
		Setup setup = englishSetup();
		UUID one = answeredItem(setup, "One");
		UUID two = answeredItem(setup, "Two");
		UUID three = answeredItem(setup, "Three");
		UUID homework = homeworkWithStates(setup, "on review", List.of(one, two, three), "done", "todo", "redo");
		// and the verdict correct and the comment "Nice" on the answer of "One", the clock fixed, and Anna logged in
		Instant now = Instant.now(clock);
		setVerdict(setup.student(), one, "correct", now);
		setComment(setup.student(), one, "Nice", now);
		Rows before = rows();
		TestClient teacher = loggedInAs("a@example.com");
		TestClient anna = loggedInAs("anna@example.com");

		// when teacher A sends POST return with a comment, then teacher A and Anna read the homework
		Response returned = teacher.post(returnPath(setup.course(), setup.student(), homework),
				commentBody("Fix two and three, please"));
		Response teacherRead = teacher.get(homeworkPath(setup.course(), setup.student(), homework));
		Response annaRead = readHomework(anna, homework);

		// then the return is 204
		assertNoContentBody(returned);
		// and both reads show the status returned, the states done, redo and redo, no completion and the review comment with its time
		for (JsonNode read : List.of(tree(teacherRead), okHomework(annaRead))) {
			assertEquals("returned", read.get("status").asString());
			assertEquals(List.of("done", "redo", "redo"), states(read));
			assertTrue(read.get("completedAt").isNull());
			assertEquals("Fix two and three, please", read.get("reviewComment").asString());
			assertEquals(now, instantOf(read.get("reviewCommentAt")));
		}
		// and the verdict, the comment and all answers are unchanged
		assertEquals(before.answers(), rows().answers());
	}

	@Test
	@DisplayName("[homework/R8-S2] A return can repeat, and each round replaces the comment and without one clears it")
	void aReturnCanRepeatAndEachRoundReplacesTheComment() {
		// given teacher A with "Анна Иванова" and an on review homework with the items "А" (done) and "Б" (todo), the clock at 12:00
		Setup setup = setup("Литература 9 класс", "ru", null, "Анна Иванова", "anna@example.com");
		UUID a = answeredItem(setup, "А");
		UUID b = answeredItem(setup, "Б");
		UUID homework = homeworkWithStates(setup, "on review", List.of(a, b), "done", "todo");
		Instant twelve = Instant.now(clock);
		TestClient teacher = loggedInAs("a@example.com");
		TestClient anna = loggedInAs("anna@example.com");
		String path = homeworkPath(setup.course(), setup.student(), homework);

		// when teacher A returns it with a comment, Анна sends it at 13:00, and at 14:00 teacher A sets "Б" to done and "А" to todo and returns it again
		Response first = teacher.post(returnPath(setup.course(), setup.student(), homework),
				commentBody("Исправь «Б» 🙂"));
		HomeworkRow afterFirst = readHomework(homework);
		testClock().advance(Duration.ofHours(1));
		Response send = sendHomework(anna, homework);
		HomeworkRow afterSend = readHomework(homework);
		testClock().advance(Duration.ofHours(1));
		Instant fourteen = Instant.now(clock);
		Response setB = putState(teacher, statePath(setup.course(), setup.student(), homework, b), STATE_DONE);
		Response setA = putState(teacher, statePath(setup.course(), setup.student(), homework, a),
				"{\"state\": \"todo\"}");
		Response second = teacher.post(returnPath(setup.course(), setup.student(), homework),
				commentBody("Ещё раз"));
		HomeworkRow afterSecond = readHomework(homework);
		List<String> statesAfterSecond = statesOf(homework);
		// and Анна sends it again and teacher A returns it with the body {} after setting "А" to todo
		Response sendAgain = sendHomework(anna, homework);
		Response setAgain = putState(teacher, statePath(setup.course(), setup.student(), homework, a),
				"{\"state\": \"todo\"}");
		Response last = teacher.post(returnPath(setup.course(), setup.student(), homework), "{}");
		JsonNode teacherRead = tree(teacher.get(path));
		JsonNode annaRead = okHomework(readHomework(anna, homework));

		// then every return and send is 204
		for (Response response : List.of(first, send, setB, setA, second, sendAgain, setAgain, last)) {
			assertNoContentBody(response);
		}
		// and after the first return the comment is at 12:00 and the send leaves it
		assertEquals("Исправь «Б» 🙂", afterFirst.reviewComment());
		assertEquals(twelve, afterFirst.reviewCommentAt());
		assertEquals("Исправь «Б» 🙂", afterSend.reviewComment());
		assertEquals(twelve, afterSend.reviewCommentAt());
		// and after the second return it is "Ещё раз" at 14:00 with "А" redo and "Б" done
		assertEquals("Ещё раз", afterSecond.reviewComment());
		assertEquals(fourteen, afterSecond.reviewCommentAt());
		assertEquals(List.of("redo", "done"), statesAfterSecond);
		// and after the last one the comment and its time are null in the reads of both sides
		for (JsonNode read : List.of(teacherRead, annaRead)) {
			assertTrue(read.get("reviewComment").isNull());
			assertTrue(read.get("reviewCommentAt").isNull());
		}
	}

	@Test
	@DisplayName("[homework/R8-S3] A completion sets the status and time and the comment, and the student reads the outcome")
	void aCompletionSetsTheStatusAndTimeAndTheComment() {
		// given teacher A with "Анна Иванова" and an on review homework with the answered items "А" and "Б" both done
		Setup setup = setup("Литература 9 класс", "ru", null, "Анна Иванова", "anna@example.com");
		UUID a = answeredItem(setup, "А");
		UUID b = answeredItem(setup, "Б");
		UUID homework = homeworkWithStates(setup, "on review", List.of(a, b), "done", "done");
		// and a comment "Хорошо" on the answer of "А", the clock at 15:00, and Анна logged in
		Instant fifteen = Instant.now(clock);
		setComment(setup.student(), a, "Хорошо", fifteen);
		TestClient teacher = loggedInAs("a@example.com");
		TestClient anna = loggedInAs("anna@example.com");

		// when teacher A sends POST complete with a comment, then Анна reads the homework and the list, and teacher A reads it
		Response completed = teacher.post(completePath(setup.course(), setup.student(), homework),
				commentBody("Молодец, ёлка!"));
		Response annaRead = readHomework(anna, homework);
		Response annaList = listHomework(anna);
		Response teacherRead = teacher.get(homeworkPath(setup.course(), setup.student(), homework));

		// then the completion is 204
		assertNoContentBody(completed);
		// and both reads show the status completed with the completion time, the comment with its time and both items done
		JsonNode student = okHomework(annaRead);
		for (JsonNode read : List.of(student, tree(teacherRead))) {
			assertEquals("completed", read.get("status").asString());
			assertEquals(fifteen, instantOf(read.get("completedAt")));
			assertEquals(fifteen, instantOf(read.get("reviewCommentAt")));
			assertEquals("Молодец, ёлка!", read.get("reviewComment").asString());
			assertEquals(List.of("done", "done"), states(read));
		}
		// and the entry of "А" in the student's read holds the comment "Хорошо", and the list shows the status completed
		assertEquals("Хорошо", itemOf(student, a).get("answer").get("comment").asString());
		assertEquals("completed", okList(annaList, 1).get(0).get("status").asString());
	}

	@Test
	@DisplayName("[homework/R8-S4] A return or completion with no body, an empty object, a null comment or a body that is not an object stores no comment")
	void noBodyAnEmptyObjectOrANullCommentStoresNoComment() {
		// given teacher A with a student and five on review homework, three with an item todo and two with an item done, each with a stored comment "Old"
		Setup setup = englishSetup();
		Instant at = Instant.now(clock);
		List<UUID> returns = new ArrayList<>();
		List<UUID> completes = new ArrayList<>();
		for (int i = 0; i < 3; i++) {
			returns.add(homeworkWithItem(setup, "on review", "todo"));
		}
		for (int i = 0; i < 2; i++) {
			completes.add(homeworkWithItem(setup, "on review", "done"));
		}
		for (UUID homework : List.of(returns.get(0), returns.get(1), returns.get(2), completes.get(0),
				completes.get(1))) {
			setReviewComment(homework, "Old", at);
		}
		TestClient client = loggedInAs("a@example.com");
		String course = setup.course().toString();

		// when teacher A sends return with no body, [] and "x" to the first three and complete with {"comment": null} and 5 to the others
		List<Response> responses = new ArrayList<>();
		responses.add(client.post(returnPath(course, setup.student(), returns.get(0))));
		responses.add(client.post(returnPath(course, setup.student(), returns.get(1)), "[]"));
		responses.add(client.post(returnPath(course, setup.student(), returns.get(2)), "\"x\""));
		responses.add(client.post(completePath(course, setup.student(), completes.get(0)), "{\"comment\": null}"));
		responses.add(client.post(completePath(course, setup.student(), completes.get(1)), "5"));

		// then all five are 204
		for (Response response : responses) {
			assertNoContentBody(response);
		}
		// and the first three are returned with their item redo and the others completed
		for (UUID homework : returns) {
			assertEquals("returned", readHomework(homework).status());
			assertEquals(List.of("redo"), statesOf(homework));
		}
		for (UUID homework : completes) {
			assertEquals("completed", readHomework(homework).status());
		}
		// and in each the review comment and its time are null in the read
		for (UUID homework : List.of(returns.get(0), returns.get(1), returns.get(2), completes.get(0),
				completes.get(1))) {
			JsonNode read = tree(client.get(homeworkPath(course, setup.student(), homework)));
			assertTrue(read.get("reviewComment").isNull());
			assertTrue(read.get("reviewCommentAt").isNull());
		}
	}

	/** A case of the comment rule: the body and the error code, null when the request is accepted. */
	private record Case(
			String name,
			String body,
			String code) {
	}

	@Test
	@DisplayName("[homework/R8-S5] The comment is 1 to 2000 UTF-16 characters, not blank, and the same rule holds for both endpoints")
	void theCommentIs1To2000CharactersAndNotBlank() {
		// given teacher A with a student and, for each body, an on review homework with an item todo for return and one with an item done for complete
		Setup setup = englishSetup();
		String emoji = "😀".repeat(1000);
		List<Case> cases = List.of(
				new Case("empty", "{\"comment\": \"\"}", "REQUIRED"),
				new Case("blank", "{\"comment\": \"   \"}", "REQUIRED"),
				new Case("too long", commentBody("a".repeat(2001)), "TOO_LONG"),
				new Case("2000 units", commentBody(emoji), null),
				new Case("NUL", "{\"comment\": \"a\\u0000b\"}", "INVALID_FORMAT"),
				new Case("lone surrogate", "{\"comment\": \"a\\ud800b\"}", "INVALID_FORMAT"),
				new Case("number", "{\"comment\": 5}", "INVALID_TYPE"),
				new Case("invalid JSON", "{\"comment\":", "MALFORMED_REQUEST"));
		Map<Case, UUID> returns = new LinkedHashMap<>();
		Map<Case, UUID> completes = new LinkedHashMap<>();
		for (Case c : cases) {
			returns.put(c, homeworkWithItem(setup, "on review", "todo"));
			completes.put(c, homeworkWithItem(setup, "on review", "done"));
		}
		Map<UUID, String> refusedBefore = new LinkedHashMap<>();
		for (Case c : cases) {
			if (c.code() != null) {
				refusedBefore.put(returns.get(c), snapshotOf(returns.get(c)));
				refusedBefore.put(completes.get(c), snapshotOf(completes.get(c)));
			}
		}
		TestClient client = loggedInAs("a@example.com");

		// when teacher A sends return and complete with each body
		Map<Case, Response> returned = new LinkedHashMap<>();
		Map<Case, Response> completed = new LinkedHashMap<>();
		for (Case c : cases) {
			returned.put(c, client.post(returnPath(setup.course(), setup.student(), returns.get(c)), c.body()));
			completed.put(c, client.post(completePath(setup.course(), setup.student(), completes.get(c)), c.body()));
		}

		// then the comment of 2000 UTF-16 units gives 204 and is stored byte for byte, the others give their error
		for (Case c : cases) {
			for (Response response : List.of(returned.get(c), completed.get(c))) {
				if (c.code() == null) {
					assertNoContentBody(response);
				}
				else if (c.code().equals("MALFORMED_REQUEST")) {
					assertMalformed(response);
				}
				else {
					assertErrors(response, List.of(error("comment", c.code())));
				}
			}
		}
		Case accepted = cases.get(3);
		assertEquals(emoji, readHomework(returns.get(accepted)).reviewComment());
		assertEquals(emoji, readHomework(completes.get(accepted)).reviewComment());
		// and the rows of the refused requests are unchanged
		for (Map.Entry<UUID, String> entry : refusedBefore.entrySet()) {
			assertEquals(entry.getValue(), snapshotOf(entry.getKey()));
		}
	}

	private String snapshotOf(UUID homework) {
		return readHomework(homework) + " " + readHomeworkItems(homework);
	}

	@Test
	@DisplayName("[homework/R8-S6] A homework that is not on review, a return with every item done and a completion with an open item are 409 in this order")
	void theConflictsAreCheckedInOrder() {
		// given teacher A with a student and homework with the statuses new, returned and completed holding an item done or todo
		Setup setup = englishSetup();
		List<UUID> notOnReview = List.of(
				homeworkWithItem(setup, "new", "todo"),
				homeworkWithItem(setup, "returned", "todo"),
				homeworkWithItem(setup, "completed", "done"));
		// and an on review homework with all items done, and one on review with items done and todo
		UUID allDone = homeworkWithItem(setup, "on review", "done");
		UUID open = homeworkWithStates(setup, "on review", List.of(item(setup, "A"), item(setup, "B")), "done",
				"todo");
		Rows before = rows();
		TestClient client = loggedInAs("a@example.com");
		String invalid = "{\"comment\": \"\"}";

		// when teacher A sends return and complete to the homework that is not on review with a valid and an invalid comment
		List<Response> valid = new ArrayList<>();
		List<Response> invalids = new ArrayList<>();
		for (UUID homework : notOnReview) {
			valid.add(client.post(returnPath(setup.course(), setup.student(), homework), VALID_COMMENT));
			valid.add(client.post(completePath(setup.course(), setup.student(), homework), VALID_COMMENT));
			invalids.add(client.post(returnPath(setup.course(), setup.student(), homework), invalid));
			invalids.add(client.post(completePath(setup.course(), setup.student(), homework), invalid));
		}
		// and return to the all-done homework and complete to the open one, with a valid and an invalid comment
		Response returnAllDone = client.post(returnPath(setup.course(), setup.student(), allDone), VALID_COMMENT);
		Response completeOpen = client.post(completePath(setup.course(), setup.student(), open), VALID_COMMENT);
		invalids.add(client.post(returnPath(setup.course(), setup.student(), allDone), invalid));
		invalids.add(client.post(completePath(setup.course(), setup.student(), open), invalid));

		// then the valid requests to a homework that is not on review are 409 HOMEWORK_NOT_ON_REVIEW
		for (Response response : valid) {
			assertNotOnReview(response);
		}
		// and return to the all-done one is 409 HOMEWORK_ITEMS_ALL_DONE and complete to the open one is 409 HOMEWORK_ITEMS_OPEN
		assertPlainError(returnAllDone, 409, "HOMEWORK_ITEMS_ALL_DONE");
		assertPlainError(completeOpen, 409, "HOMEWORK_ITEMS_OPEN");
		// and the invalid-comment requests are 400 because the body comes before every 409
		for (Response response : invalids) {
			assertErrors(response, List.of(error("comment", "REQUIRED")));
		}
		// and nothing has changed in any row
		assertEquals(before, rows());
	}
}
