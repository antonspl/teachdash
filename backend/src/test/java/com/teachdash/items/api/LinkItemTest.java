package com.teachdash.items.api;

import static com.teachdash.items.support.LinkPayloads.json;
import static com.teachdash.items.support.LinkPayloads.payload;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** item-link R1. */
class LinkItemTest extends ItemApiTest {

	private static Map<String, Object> link(Object payload) {
		return body("link", payload);
	}

	private static Map<String, Object> edit(Object version, Object payload) {
		Map<String, Object> request = new HashMap<>();
		request.put("version", version);
		request.put("payload", payload);
		return request;
	}

	private static Set<String> keys(Response response) {
		return response.<Map<String, Object>>path("payload").keySet();
	}

	@Test
	@DisplayName("[item-link/R1-S1] Add an English link item with a note, it is stored and listed exactly")
	void addAnEnglishLinkItem() {
		// given a logged-in teacher A with the course "English B1" (instruction "en", target "en") with a part
		var setup = teacherWithPart();

		// when teacher A adds an item of the type link with a note and then lists the items of the part
		var sent = payload("https://www.example.com/watch?v=abc123&t=30#intro", "Past simple in 5 minutes",
				"Watch the first 3 minutes.\nThen do the quiz.");
		var response = setup.client().post(setup.items(), link(sent));
		var listed = setup.client().get(setup.items());

		// then the add response is 201 with the type link, position 1, version 1 and a payload with exactly the sent properties
		response.then().statusCode(201)
				.body("type", equalTo("link"))
				.body("position", equalTo(1))
				.body("version", equalTo(1))
				.body("payload", equalTo(sent));
		assertEquals(Set.of("url", "title", "note"), keys(response));
		// and the stored payload and the listed payload equal the sent one
		assertStoredPayload(UUID.fromString(response.path("id")), json(sent));
		listed.then().statusCode(200).body("[0].payload", equalTo(sent));
	}

	@Test
	@DisplayName("[item-link/R1-S2] Add a Russian link item with a Cyrillic host, Cyrillic is kept exactly")
	void addARussianLinkItem() {
		// given a logged-in teacher A with the course "Литература 9 класс" (instruction "ru", no target) with a part
		UUID teacher = createTeacher("a@example.com", "teacher-pass-1");
		UUID course = createCourse(teacher, "Литература 9 класс", "ru", null);
		UUID lesson = createLesson(teacher, course, "Падежи", 1);
		UUID part = createPart(teacher, lesson, "Разминка", 1);
		TestClient client = loggedInAs("a@example.com");
		String items = items(course, lesson, part);

		// when teacher A adds an item of the type link with a Cyrillic url, title and note
		var sent = payload("https://пример.рф/статьи/ёлка?тема=падежи#начало", "Статья о «падежах»",
				"Прочитайте до конца.");
		var response = client.post(items, link(sent));

		// then the response is 201 and the payload equals the sent one character by character
		response.then().statusCode(201).body("payload", equalTo(sent));
		// and the stored payload has the same properties
		assertEquals(Set.of("url", "title", "note"), keys(response));
		assertStoredPayload(UUID.fromString(response.path("id")), json(sent));
	}

	@Test
	@DisplayName("[item-link/R1-S3] The values are stored raw, with no trim, case change or normalisation")
	void theValuesAreStoredRaw() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds an item of the type link with upper-case scheme, spaces, HTML and $ signs
		var sent = payload("HTTPS://Example.COM:8080/A%20b?x=1&y=<b>#Top", "  Spaced   title  ",
				"<b>Hi</b> $x^2$ <img src=x onerror=alert(1)>");
		var response = setup.client().post(setup.items(), link(sent));

		// then the response is 201 with the payload exactly as sent
		response.then().statusCode(201).body("payload", equalTo(sent));
		// and the stored payload equals the response
		assertStoredPayload(UUID.fromString(response.path("id")), json(sent));
	}

	@Test
	@DisplayName("[item-link/R1-S4] A missing or null note is not stored")
	void aMissingOrNullNoteIsNotStored() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items of the type link with the note missing and null
		var missing = setup.client().post(setup.items(),
				rawBody("link", "{\"url\": \"http://example.com\", \"title\": \"Dictionary\"}"));
		var nullNote = setup.client().post(setup.items(),
				rawBody("link", "{\"url\": \"http://example.com\", \"title\": \"Dictionary\", \"note\": null}"));

		// then both responses are 201, in the positions 1 and 2
		missing.then().statusCode(201).body("position", equalTo(1));
		nullNote.then().statusCode(201).body("position", equalTo(2));
		// and each payload has exactly the properties url and title
		assertEquals(Set.of("url", "title"), keys(missing));
		assertEquals(Set.of("url", "title"), keys(nullNote));
		// and the stored payloads equal the responses
		for (Response response : List.of(missing, nullNote)) {
			assertStoredPayload(UUID.fromString(response.path("id")), json(response.path("payload")));
		}
	}

	@Test
	@DisplayName("[item-link/R1-S5] Edit a link item: the payload is replaced, the note with it")
	void editReplacesThePayload() {
		// given a logged-in teacher A with a link item with a note and version 1
		var setup = teacherWithPart();
		UUID item = createItem(setup.teacher(), setup.part(), "link",
				json(payload("https://example.com/a", "Old", "Old note")), 1);
		String path = item(setup.course(), setup.lesson(), setup.part(), item);

		// when teacher A edits it with version 1 and a payload without a note
		var replaced = payload("https://example.com/б", "Новая ссылка");
		var response = setup.client().patch(path, edit(1, replaced));

		// then the response is 200 with the type link, the new payload exactly as sent, version 2 and the same position
		response.then().statusCode(200)
				.body("type", equalTo("link"))
				.body("payload", equalTo(replaced))
				.body("version", equalTo(2))
				.body("position", equalTo(1));
		assertEquals(Set.of("url", "title"), keys(response));
		// and the stored payload has exactly the properties url and title
		assertStoredPayload(item, json(replaced));
	}

	@Test
	@DisplayName("[item-link/R1-S6] Editing a link item follows the link rules and a bad edit changes nothing")
	void aBadEditChangesNothing() {
		// given a logged-in teacher A with a link item with a valid payload and version 1
		var setup = teacherWithPart();
		var original = payload("https://example.com", "Original");
		UUID item = createItem(setup.teacher(), setup.part(), "link", json(original), 1);
		String path = item(setup.course(), setup.lesson(), setup.part(), item);

		// when teacher A edits it with version 1 and a javascript url, and then with an unknown property
		var script = setup.client().patch(path, editBody(1, "{\"url\": \"javascript:alert(1)\", \"title\": \"Ok\"}"));
		var scriptStored = readItem(item);
		var unknown = setup.client().patch(path,
				editBody(1, "{\"url\": \"https://example.com\", \"title\": \"Ok\", \"answer\": \"x\"}"));

		// then the first response is 400 VALIDATION_FAILED with payload.url INVALID_FORMAT and no "javascript" in the body
		expectValidation(script, error("payload.url", "INVALID_FORMAT"));
		script.then().body(not(containsString("javascript")));
		// and the item keeps its payload and version 1 after the first
		assertStoredPayload(item, json(original));
		assertEquals(1, scriptStored.version());
		// and the second response is 400 with payload UNKNOWN_FIELD
		expectValidation(unknown, error("payload", "UNKNOWN_FIELD"));
		// and the item keeps its payload and version 1 after the second
		assertStoredPayload(item, json(original));
		assertEquals(1, readItem(item).version());
	}

	@Test
	@DisplayName("[item-link/R1-S7] Another teacher cannot add or edit a link item")
	void anotherTeacherCannotAddOrEdit() {
		// given a logged-in teacher B, and teacher A with a part and a link item in it
		var setup = teacherWithPart();
		var original = payload("https://example.com", "Original");
		UUID item = createItem(setup.teacher(), setup.part(), "link", json(original), 1);
		createTeacher("b@example.com", "teacher-pass-1");
		TestClient teacherB = loggedInAs("b@example.com");

		// when teacher B adds a link item to teacher A's part and edits teacher A's item with a valid payload
		var add = teacherB.post(setup.items(), link(payload("https://example.com/b", "B")));
		var editResponse = teacherB.patch(
				item(setup.course(), setup.lesson(), setup.part(), item),
				edit(1, payload("https://example.com/b", "B")));

		// then both responses are 404
		expectNotFound(add);
		expectNotFound(editResponse);
		// and teacher A's part still has exactly the one item with its payload and version unchanged
		assertEquals(1, countItems(setup.part()));
		assertStoredPayload(item, json(original));
		assertEquals(1, readItem(item).version());
	}
}
