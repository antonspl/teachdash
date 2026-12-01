package com.teachdash.answers.api;

import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;

import com.teachdash.answers.support.AnswersApiTest;
import com.teachdash.support.TestClient;

/** answers R3: the gap-fill check. */
class GapFillCheckTest extends AnswersApiTest {

	private static String resultOf(Response response) {
		response.then().statusCode(200);
		return response.jsonPath().getString("result");
	}

	@Test
	@DisplayName("[answers/R3-S1] Every gap matched by any of its accepted answers is correct")
	void everyGapMatchedByAnyOfItsAcceptedAnswersIsCorrect() {
		// given a logged-in student with an open lesson holding an English gap-fill item "The ___ sat on the ___." with the gaps ("cat", "kitty") and ("mat", "rug", "carpet")
		Open open = openGapFillFor(createTeacher("a@example.com", TEACHER_PASSWORD), "English B1", "en", "en",
				"Anna", "anna@example.com", "The ___ sat on the ___.", gap("cat", "kitty"), gap("mat", "rug", "carpet"));
		TestClient student = loggedInAs("anna@example.com");

		// when the student submits ["cat", "mat"], ["kitty", "carpet"], and ["kitty", "rug"]
		List<Response> responses = List.of(
				submit(student, open.course(), open.lesson(), open.item(), "cat", "mat"),
				submit(student, open.course(), open.lesson(), open.item(), "kitty", "carpet"),
				submit(student, open.course(), open.lesson(), open.item(), "kitty", "rug"));

		// then all three responses are 200 with the result "correct"
		for (Response response : responses) {
			assertEquals("correct", resultOf(response));
		}
	}

	@Test
	@DisplayName("[answers/R3-S2] One wrong gap, a swapped order or a blank string is wrong")
	void oneWrongGapASwappedOrderOrABlankStringIsWrong() {
		// given a logged-in student with an open lesson holding the English gap-fill item with the gaps ("cat", "kitty") and ("mat", "rug")
		Open open = openGapFillFor(createTeacher("a@example.com", TEACHER_PASSWORD), "English B1", "en", "en",
				"Anna", "anna@example.com", "The ___ sat on the ___.", gap("cat", "kitty"), gap("mat", "rug"));
		TestClient student = loggedInAs("anna@example.com");

		// when the student submits ["cat", "dog"], ["mat", "cat"], ["cat", ""], ["", ""] and ["cat", "   "]
		List<Response> responses = List.of(
				submit(student, open.course(), open.lesson(), open.item(), "cat", "dog"),
				submit(student, open.course(), open.lesson(), open.item(), "mat", "cat"),
				submit(student, open.course(), open.lesson(), open.item(), "cat", ""),
				submit(student, open.course(), open.lesson(), open.item(), "", ""),
				submit(student, open.course(), open.lesson(), open.item(), "cat", "   "));

		// then all five responses are 200 with the result "wrong"
		for (Response response : responses) {
			assertEquals("wrong", resultOf(response));
		}
		// and the stored answer of the last submit is ["cat", "   "] with the result wrong
		AnswerRow row = readAnswer(open.student(), open.item());
		assertEquals(json("[\"cat\", \"   \"]"), answerOf(row));
		assertEquals("wrong", row.result());
	}

	@Test
	@DisplayName("[answers/R3-S3] The comparison is raw: case and spaces matter")
	void theComparisonIsRawCaseAndSpacesMatter() {
		// given a logged-in student with an open lesson holding a gap-fill item with the single gap ("cat")
		Open open = openGapFill("Anna", "anna@example.com", gap("cat"));
		TestClient student = loggedInAs("anna@example.com");

		// when the student submits ["Cat"], ["CAT"], [" cat"], ["cat "], ["c at"] and then ["cat"]
		List<Response> responses = new ArrayList<>();
		for (String text : List.of("Cat", "CAT", " cat", "cat ", "c at", "cat")) {
			responses.add(submit(student, open.course(), open.lesson(), open.item(), text));
		}

		// then the first five responses are 200 with the result "wrong" and the last is 200 with the result "correct"
		for (int i = 0; i < 5; i++) {
			assertEquals("wrong", resultOf(responses.get(i)));
		}
		assertEquals("correct", resultOf(responses.get(5)));
	}

	@Test
	@DisplayName("[answers/R3-S4] A Russian item is compared exactly, \"ёлка\" and \"елка\" differ")
	void aRussianItemIsComparedExactlyYolkaAndElkaDiffer() {
		// given a logged-in student "Анна Иванова" assigned to a course with the instruction language "ru" and no target language, with an open lesson holding a gap-fill item "В лесу выросла ___ и ___" with the gaps ("ёлка") and ("Ёж", "ёж")
		Open open = openGapFillFor(createTeacher("a@example.com", TEACHER_PASSWORD), "Литература 9 класс", "ru", null,
				"Анна Иванова", "anna@example.com", "В лесу выросла ___ и ___", gap("ёлка"), gap("Ёж", "ёж"));
		TestClient student = loggedInAs("anna@example.com");

		// when "Анна Иванова" submits ["ёлка", "ёж"], ["елка", "ёж"], ["Ёлка", "ёж"], ["ёлка", "еж"], ["ёлка ", "Ёж"] and ["ёлка", "Ёж"]
		List<Response> responses = List.of(
				submit(student, open.course(), open.lesson(), open.item(), "ёлка", "ёж"),
				submit(student, open.course(), open.lesson(), open.item(), "елка", "ёж"),
				submit(student, open.course(), open.lesson(), open.item(), "Ёлка", "ёж"),
				submit(student, open.course(), open.lesson(), open.item(), "ёлка", "еж"),
				submit(student, open.course(), open.lesson(), open.item(), "ёлка ", "Ёж"),
				submit(student, open.course(), open.lesson(), open.item(), "ёлка", "Ёж"));

		// then the first and the last responses are 200 with the result "correct" and the other four are 200 with the result "wrong"
		List<String> expected = List.of("correct", "wrong", "wrong", "wrong", "wrong", "correct");
		for (int i = 0; i < expected.size(); i++) {
			assertEquals(expected.get(i), resultOf(responses.get(i)));
		}
	}
}
