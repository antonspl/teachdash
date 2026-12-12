package com.teachdash.items.api;

import static com.teachdash.items.support.PhotoAnswerPayloads.json;
import static com.teachdash.items.support.PhotoAnswerPayloads.payload;
import static org.hamcrest.Matchers.equalTo;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** item-photo-answer R1: add, edit and the teacher's scope (R1-S1, R1-S5, R1-S6). */
class PhotoAnswerItemTest extends ItemApiTest {

	private static Set<String> keys(Response response) {
		return response.<Map<String, Object>>path("payload").keySet();
	}

	@Test
	@DisplayName("[item-photo-answer/R1-S1] Add an English and a Russian item, each is stored and listed exactly")
	void addAnEnglishAndRussianItemsEachIsStoredAndListedExactly() {
		// given a logged-in teacher A with the course "English B1" (instruction "en", target "en") and the course "Литература 9 класс" (instruction "ru", no target), each with a part
		UUID teacher = createTeacher("a@example.com", "teacher-pass-1");
		UUID english = createCourse(teacher, "English B1", "en", "en");
		UUID englishLesson = createLesson(teacher, english, "Homework", 1);
		UUID englishPart = createPart(teacher, englishLesson, "Writing", 1);
		UUID russian = createCourse(teacher, "Литература 9 класс", "ru", null);
		UUID russianLesson = createLesson(teacher, russian, "Сочинение", 1);
		UUID russianPart = createPart(teacher, russianLesson, "Тетрадь", 1);
		TestClient client = loggedInAs("a@example.com");
		String englishItems = items(english, englishLesson, englishPart);
		String russianItems = items(russian, russianLesson, russianPart);

		// when teacher A adds to the first part an item of the type photo-answer with a Markdown prompt and maxPhotos 3
		var sent = payload("## Homework\n\nPhotograph your **written** answer.\n", 3);
		var first = client.post(englishItems, body("photo-answer", sent));
		// and adds to the second part items with spaces and guillemets and maxPhotos 5, and with maxPhotos 1
		String spaced = "  Сфотографируйте сочинение «Ёжик в тумане».  ";
		var second = client.post(russianItems,
				rawBody("photo-answer", "{\"prompt\": \"" + spaced + "\", \"maxPhotos\": 5}"));
		var third = client.post(russianItems, rawBody("photo-answer",
				"{\"prompt\": \"Сфотографируйте тетрадь.\", \"maxPhotos\": 1}"));
		// and lists the items of both parts
		var englishListed = client.get(englishItems);
		var russianListed = client.get(russianItems);

		// then all three add responses are 201 with the type photo-answer and version 1
		List<Response> responses = List.of(first, second, third);
		for (Response response : responses) {
			response.then().statusCode(201).body("type", equalTo("photo-answer")).body("version", equalTo(1));
			assertEquals(Set.of("prompt", "maxPhotos"), keys(response));
		}
		// and the payloads equal the sent ones character by character
		first.then().body("payload", equalTo(sent));
		second.then().body("payload.prompt", equalTo(spaced)).body("payload.maxPhotos", equalTo(5));
		third.then().body("payload.prompt", equalTo("Сфотографируйте тетрадь.")).body("payload.maxPhotos", equalTo(1));
		// and the positions are 1 in the first part and 1 and 2 in the second
		first.then().body("position", equalTo(1));
		second.then().body("position", equalTo(1));
		third.then().body("position", equalTo(2));
		// and the stored and the listed payloads equal the responses
		for (Response response : responses) {
			assertStoredPayload(UUID.fromString(response.path("id")), json(response.path("payload")));
		}
		assertEquals(first.<Object>path("payload"), englishListed.<Object>path("[0].payload"));
		assertEquals(second.<Object>path("payload"), russianListed.<Object>path("[0].payload"));
		assertEquals(third.<Object>path("payload"), russianListed.<Object>path("[1].payload"));
		// and item_media has no row for any of the items
		assertEquals(0, countRows("item_media"));
	}

	@Test
	@DisplayName("[item-photo-answer/R1-S5] Edit a photo-answer item: the payload is replaced, and a bad edit changes nothing")
	void editReplacesThePayloadAndABadEditChangesNothing() {
		// given a logged-in teacher A with an item of the type photo-answer with the payload {"prompt": "Photograph it.", "maxPhotos": 3} and version 1
		var setup = teacherWithPart();
		UUID item = createItem(setup.teacher(), setup.part(), "photo-answer", json(payload("Photograph it.", 3)), 1);
		String path = item(setup.course(), setup.lesson(), setup.part(), item);

		// when teacher A edits it with version 1 and a new payload
		var replaced = payload("Сфотографируйте.", 5);
		var response = setup.client().patch(path, editBody(1, json(replaced)));
		// and then with version 2 and the payloads {"prompt": "  "} and {"prompt": "Ok", "maxPhotos": 6}
		var blank = setup.client().patch(path, editBody(2, "{\"prompt\": \"  \"}"));
		var tooMany = setup.client().patch(path, editBody(2, "{\"prompt\": \"Ok\", \"maxPhotos\": 6}"));

		// then the first response is 200 with the new payload exactly as sent, version 2 and the same position
		response.then().statusCode(200)
				.body("type", equalTo("photo-answer"))
				.body("payload", equalTo(replaced))
				.body("version", equalTo(2))
				.body("position", equalTo(1));
		assertEquals(Set.of("prompt", "maxPhotos"), keys(response));
		// and the other two are 400 VALIDATION_FAILED with the errors of the scenario
		expectValidation(blank, error("payload.maxPhotos", "REQUIRED"), error("payload.prompt", "REQUIRED"));
		expectValidation(tooMany, error("payload.maxPhotos", "INVALID_FORMAT"));
		// and the item keeps its payload and version 2
		assertStoredPayload(item, json(replaced));
		assertEquals(2, readItem(item).version());
	}

	@Test
	@DisplayName("[item-photo-answer/R1-S6] Another teacher cannot add or edit a photo-answer item at any level")
	void anotherTeacherCannotAddOrEditAtAnyLevel() {
		// given a logged-in teacher B with a course, a lesson and a part, and teacher A with a course, a lesson, a part and a photo-answer item in it
		var a = teacherWithPart();
		var original = payload("Photograph it.", 3);
		UUID item = createItem(a.teacher(), a.part(), "photo-answer", json(original), 1);
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		UUID courseB = createCourse(teacherB, "Грамматика", "ru", null);
		UUID lessonB = createLesson(teacherB, courseB, "Падежи", 1);
		UUID partB = createPart(teacherB, lessonB, "Разминка", 1);
		TestClient teacherBClient = loggedInAs("b@example.com");

		// when teacher B adds a valid item using A's course, lesson and part ids, B's course id with A's lesson and part ids, and B's course and lesson ids with A's part id
		var valid = body("photo-answer", payload("Hi.", 2));
		List<Response> responses = new ArrayList<>();
		responses.add(teacherBClient.post(items(a.course(), a.lesson(), a.part()), valid));
		responses.add(teacherBClient.post(items(courseB, a.lesson(), a.part()), valid));
		responses.add(teacherBClient.post(items(courseB, lessonB, a.part()), valid));
		// and edits A's item with a valid payload, using A's ids and B's ids in the course, lesson and part places
		String edit = editBody(1, json(payload("Hi.", 2)));
		responses.add(teacherBClient.patch(item(a.course(), a.lesson(), a.part(), item), edit));
		responses.add(teacherBClient.patch(item(courseB, a.lesson(), a.part(), item), edit));
		responses.add(teacherBClient.patch(item(courseB, lessonB, a.part(), item), edit));
		responses.add(teacherBClient.patch(item(courseB, lessonB, partB, item), edit));

		// then every response is 404 NOT_FOUND
		for (Response response : responses) {
			expectNotFound(response);
		}
		// and teacher A's part still has exactly the one item with its payload and version unchanged
		assertEquals(1, countItems(a.part()));
		assertStoredPayload(item, json(original));
		assertEquals(1, readItem(item).version());
		assertEquals(0, countItems(partB));
	}
}
