package com.teachdash.admincontent.api;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.support.TestClient;

import io.restassured.response.Response;
import tools.jackson.databind.JsonNode;

/** admin-content R3. */
class AdminLessonReadTest extends AdminContentApiTest {

	@Test
	@DisplayName("[admin-content/R3-S1] The lesson comes with ordered parts and items, in en and ru")
	void theLessonComesWithOrderedPartsAndItems() {
		// given a logged-in admin and teacher A with a lesson "Greetings" whose parts and items are inserted out of order
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID listen = createPart(teacherA, greetings, "Listen", 2);
		UUID hello = createPart(teacherA, greetings, "Hello", 1);
		UUID media = insertMedia(teacherA);
		UUID audio = createItem(teacherA, listen, "audio",
				"{\"mediaId\": \"" + media + "\", \"script\": \"ZXQ-script\", \"scriptHidden\": true}", 1);
		linkMedia(audio, media);
		UUID gapFill = createItem(teacherA, hello, "gap-fill",
				"{\"segments\": [{\"type\": \"text\", \"text\": \"I \"}, {\"type\": \"gap\", \"answers\": [\"ZXQ-answer\"]}]}",
				2);
		UUID theory = createItem(teacherA, hello, "theory", "{\"text\": \"Hello is a greeting\"}", 1);
		// and a second lesson "Басни Крылова" with a test item
		UUID literature = createCourse(teacherA, "Литература 9 класс", "ru", null);
		UUID fables = createLesson(teacherA, literature, "Басни Крылова", 1);
		UUID crow = createPart(teacherA, fables, "Ворона и лисица", 1);
		UUID test = createItem(teacherA, crow, "test",
				"{\"questions\": [{\"text\": \"Кто съел сыр?\", \"options\": [{\"text\": \"Лиса\", \"correct\": true}, {\"text\": \"Ворона\", \"correct\": false}]}]}",
				1);
		TestClient admin = loggedInAdmin();

		// when the admin reads each lesson under teacher A
		Response first = admin.get(lesson(teacherA, english, greetings));
		Response second = admin.get(lesson(teacherA, literature, fables));

		// then both responses are 200
		first.then().statusCode(200);
		second.then().statusCode(200);
		JsonNode firstBody = tree(first);
		JsonNode secondBody = tree(second);
		// and the first has the parts "Hello" then "Listen" and the items of "Hello" as theory, gap-fill
		assertFields(LESSON_AGGREGATE_FIELDS, firstBody);
		assertEquals(List.of("Hello", "Listen"), titles(firstBody.get("parts")));
		JsonNode helloPart = firstBody.get("parts").get(0);
		assertFields(PART_AGGREGATE_FIELDS, helloPart);
		assertEquals(List.of(theory.toString(), gapFill.toString()),
				List.of(helloPart.get("items").get(0).get("id").asString(),
						helloPart.get("items").get(1).get("id").asString()));
		// and every item has exactly the item properties and a payload equal to the stored one
		for (JsonNode part : firstBody.get("parts")) {
			assertFields(PART_AGGREGATE_FIELDS, part);
			for (JsonNode item : part.get("items")) {
				assertFields(ITEM_FIELDS, item);
				assertEquals(MAPPER.readTree(readItem(UUID.fromString(item.get("id").asString())).payload()),
						item.get("payload"));
			}
		}
		assertEquals(audio.toString(), firstBody.get("parts").get(1).get("items").get(0).get("id").asString());
		// and the accepted answer and the hidden script are in the response
		assertTrue(first.asString().contains("ZXQ-answer"));
		assertTrue(first.asString().contains("ZXQ-script"));
		// and the second carries the question and the correct option unchanged, with the exact properties
		assertFields(LESSON_AGGREGATE_FIELDS, secondBody);
		assertFields(PART_AGGREGATE_FIELDS, secondBody.get("parts").get(0));
		assertFields(ITEM_FIELDS, secondBody.get("parts").get(0).get("items").get(0));
		assertEquals(test.toString(), secondBody.get("parts").get(0).get("items").get(0).get("id").asString());
		assertTrue(second.asString().contains("Кто съел сыр?"));
		assertTrue(second.asString().contains("Лиса"));
	}

	@Test
	@DisplayName("[admin-content/R3-S2] The lesson carries no student data")
	void theLessonCarriesNoStudentData() {
		// given a logged-in admin, teacher A with a lesson "Greetings" with a gap-fill item, and two students assigned with the lesson open, with answers, an answer file and results
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID anna = createUser("STUDENT", "Анна Иванова", "anna@example.com", "student-pass-1", true);
		UUID borys = createUser("STUDENT", "Borys", "borys@example.com", "student-pass-1", true);
		assignStudent(teacherA, anna);
		assignStudent(teacherA, borys);
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID part = createPart(teacherA, greetings, "Hello", 1);
		UUID item = createItem(teacherA, part, "gap-fill",
				"{\"segments\": [{\"type\": \"text\", \"text\": \"I \"}, {\"type\": \"gap\", \"answers\": [\"go\"]}]}",
				1);
		assignCourse(english, anna);
		assignCourse(english, borys);
		openLesson(english, anna, greetings);
		openLesson(english, borys, greetings);
		storeAnswer(anna, item, english, "{\"gaps\": [\"ZXQ-anna-answer\"]}", "wrong");
		storeAnswer(borys, item, english, "{\"gaps\": [\"go\"]}", "correct");
		UUID answerFile = storeAnswerFile(teacherA, anna, item);
		TestClient admin = loggedInAdmin();

		// when the admin reads the lesson
		Response response = admin.get(lesson(teacherA, english, greetings));

		// then the response is 200 with exactly the properties of R3
		response.then().statusCode(200);
		JsonNode body = tree(response);
		assertFields(LESSON_AGGREGATE_FIELDS, body);
		assertFields(PART_AGGREGATE_FIELDS, body.get("parts").get(0));
		assertFields(ITEM_FIELDS, body.get("parts").get(0).get("items").get(0));
		// and the body has no student name, id or email, no answer, no answer file id, no result and no access information
		String text = response.asString();
		for (String absent : List.of("Анна", "Иванова", "Borys", "anna@example.com", "borys@example.com",
				anna.toString(),
				borys.toString(), "ZXQ-anna-answer", answerFile.toString(), "\"result\"", "correct", "wrong",
				"openedAt",
				"studentId", "submittedAt")) {
			assertFalse(text.contains(absent), absent + " in " + text);
		}
	}

	@Test
	@DisplayName("[admin-content/R3-S3] A lesson that is unknown, malformed, in another course or of another teacher is not found")
	void aLessonThatIsUnknownMalformedInAnotherCourseOrOfAnotherTeacherIsNotFound() {
		// given a logged-in admin, teacher A with "English B1" (lesson "Greetings") and "Maths" (lesson "Algebra"), and teacher B with "Грамматика" (lesson "Падежи")
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID greetings = createLesson(teacherA, english, "Greetings", 1);
		UUID maths = createCourse(teacherA, "Maths", "en", null);
		UUID algebra = createLesson(teacherA, maths, "Algebra", 1);
		UUID grammar = createCourse(teacherB, "Грамматика", "ru", null);
		UUID cases = createLesson(teacherB, grammar, "Падежи", 1);
		TestClient admin = loggedInAdmin();

		// when the admin reads under "English B1" of teacher A the lessons "Algebra", "Падежи", an unknown uuid and "not-a-uuid", and then "Greetings"
		List<Response> refused = List.of(
				admin.get(lesson(teacherA, english, algebra)),
				admin.get(lesson(teacherA, english, cases)),
				admin.get(lesson(teacherA, english, UUID.randomUUID())),
				admin.get(lesson(teacherA, english, "not-a-uuid")));
		Response found = admin.get(lesson(teacherA, english, greetings));

		// then the first four are 404 NOT_FOUND without errors, equal apart from instance, none containing "Algebra" or "Падежи"
		assertUniformNotFound(refused, "Algebra", "Падежи");
		// and the last is 200
		found.then().statusCode(200);
	}

	@Test
	@DisplayName("[admin-content/R3-S4] A lesson without parts and a part without items are empty arrays")
	void aLessonWithoutPartsAndAPartWithoutItemsAreEmptyArrays() {
		// given a logged-in admin and teacher A with the lesson "Empty" with no parts and the lesson "Greetings" with the part "Hello" with no items
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID english = createCourse(teacherA, "English B1", "en", "en");
		UUID empty = createLesson(teacherA, english, "Empty", 1);
		UUID greetings = createLesson(teacherA, english, "Greetings", 2);
		createPart(teacherA, greetings, "Hello", 1);
		TestClient admin = loggedInAdmin();

		// when the admin reads both lessons
		Response emptyResponse = admin.get(lesson(teacherA, english, empty));
		Response greetingsResponse = admin.get(lesson(teacherA, english, greetings));

		// then the responses are 200 with parts [] and with one part whose items is []
		emptyResponse.then().statusCode(200);
		greetingsResponse.then().statusCode(200);
		JsonNode emptyParts = tree(emptyResponse).get("parts");
		assertTrue(emptyParts.isArray());
		assertEquals(0, emptyParts.size());
		JsonNode parts = tree(greetingsResponse).get("parts");
		assertEquals(1, parts.size());
		assertTrue(parts.get(0).get("items").isArray());
		assertEquals(0, parts.get(0).get("items").size());
	}
}
