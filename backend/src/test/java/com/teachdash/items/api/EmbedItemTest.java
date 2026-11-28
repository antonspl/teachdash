package com.teachdash.items.api;

import static com.teachdash.items.support.EmbedPayloads.LEARNINGAPPS_URL;
import static com.teachdash.items.support.EmbedPayloads.VALID_URL;
import static com.teachdash.items.support.EmbedPayloads.WORDWALL_URL;
import static com.teachdash.items.support.EmbedPayloads.json;
import static com.teachdash.items.support.EmbedPayloads.payload;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** item-embed R1, add, edit and list. */
class EmbedItemTest extends ItemApiTest {

	private static Map<String, Object> embed(Object payload) {
		return body("embed", payload);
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
	@DisplayName("[item-embed/R1-S1] Add an English LearningApps embed item, it is stored and listed exactly")
	void addAnEnglishLearningAppsEmbedItem() {
		// given a logged-in teacher A with the course "English B1" (instruction "en", target "en") with a part
		var setup = teacherWithPart();

		// when teacher A adds an item of the type embed and then lists the items of the part
		var sent = payload("https://learningapps.org/watch?app=pn9r7abc5", "Match the words");
		var response = setup.client().post(setup.items(), embed(sent));
		var listed = setup.client().get(setup.items());

		// then the add response is 201 with the type embed, position 1, version 1 and a payload with exactly url and title
		response.then().statusCode(201)
				.body("type", equalTo("embed"))
				.body("position", equalTo(1))
				.body("version", equalTo(1))
				.body("payload", equalTo(sent));
		assertEquals(Set.of("url", "title"), keys(response));
		// and the stored payload and the listed payload equal the sent one
		assertStoredPayload(UUID.fromString(response.path("id")), json(sent));
		listed.then().statusCode(200).body("[0].payload", equalTo(sent));
	}

	@Test
	@DisplayName("[item-embed/R1-S2] Add a Russian Wordwall embed item with a Cyrillic title, Cyrillic is kept exactly")
	void addARussianWordwallEmbedItem() {
		// given a logged-in teacher A with the course "Литература 9 класс" (instruction "ru", no target) with a part
		UUID teacher = createTeacher("a@example.com", "teacher-pass-1");
		UUID course = createCourse(teacher, "Литература 9 класс", "ru", null);
		UUID lesson = createLesson(teacher, course, "Падежи", 1);
		UUID part = createPart(teacher, lesson, "Разминка", 1);
		TestClient client = loggedInAs("a@example.com");
		String items = items(course, lesson, part);

		// when teacher A adds an item of the type embed with a Cyrillic title
		var sent = payload(WORDWALL_URL + "?themeId=1&templateId=5", "Игра «Ёлка»: падежи");
		var response = client.post(items, embed(sent));

		// then the response is 201 and the payload equals the sent one character by character
		response.then().statusCode(201).body("payload", equalTo(sent));
		// and the stored payload has the same properties
		assertEquals(Set.of("url", "title"), keys(response));
		assertStoredPayload(UUID.fromString(response.path("id")), json(sent));
	}

	@Test
	@DisplayName("[item-embed/R1-S3] Add embed items on the `www` host of each provider")
	void addEmbedItemsOnTheWwwHost() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items of the type embed on the www host of each provider
		var wordwall = payload("https://www.wordwall.net/embed/0123456789abcdef0123456789abcdef", "Quiz");
		var learningApps = payload("https://www.learningapps.org/watch?app=12345", "Quiz");
		var first = setup.client().post(setup.items(), embed(wordwall));
		var second = setup.client().post(setup.items(), embed(learningApps));

		// then both responses are 201, in the positions 1 and 2, each payload equals the sent one
		first.then().statusCode(201).body("position", equalTo(1)).body("payload", equalTo(wordwall));
		second.then().statusCode(201).body("position", equalTo(2)).body("payload", equalTo(learningApps));
		// and the stored payloads equal the responses
		assertStoredPayload(UUID.fromString(first.path("id")), json(wordwall));
		assertStoredPayload(UUID.fromString(second.path("id")), json(learningApps));
	}

	@Test
	@DisplayName("[item-embed/R1-S4] The values are stored raw, with no trim, case change or normalisation")
	void theValuesAreStoredRaw() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds an item with an upper-case scheme and host, a query, a fragment, spaces, HTML and $ signs
		var sent = payload(
				"HTTPS://WWW.WORDWALL.NET/embed/0123456789abcdef0123456789abcdef?themeId=1&templateId=5#Top",
				"  Spaced   title <b>Hi</b> $x^2$  ");
		var response = setup.client().post(setup.items(), embed(sent));

		// then the response is 201 with the payload exactly as sent, no provider or id property
		response.then().statusCode(201).body("payload", equalTo(sent));
		assertEquals(Set.of("url", "title"), keys(response));
		// and the stored payload equals the response
		assertStoredPayload(UUID.fromString(response.path("id")), json(sent));
	}

	@Test
	@DisplayName("[item-embed/R1-S5] Edit an embed item: the payload is replaced, also with another provider")
	void editReplacesThePayload() {
		// given a logged-in teacher A with an embed item with a Wordwall payload and version 1
		var setup = teacherWithPart();
		UUID item = createItem(setup.teacher(), setup.part(), "embed", json(payload(WORDWALL_URL, "Old")), 1);
		String path = item(setup.course(), setup.lesson(), setup.part(), item);

		// when teacher A edits it with version 1 and a LearningApps payload
		var replaced = payload("https://learningapps.org/watch?app=pn9r7abc5", "New");
		var response = setup.client().patch(path, edit(1, replaced));

		// then the response is 200 with the type embed, the new payload exactly as sent, version 2 and the same position
		response.then().statusCode(200)
				.body("type", equalTo("embed"))
				.body("payload", equalTo(replaced))
				.body("version", equalTo(2))
				.body("position", equalTo(1));
		// and the stored payload equals the response
		assertStoredPayload(item, json(replaced));
	}

	@Test
	@DisplayName("[item-embed/R1-S6] Editing an embed item follows the embed rules and a bad edit changes nothing")
	void aBadEditChangesNothing() {
		// given a logged-in teacher A with an embed item with a valid payload and version 1
		var setup = teacherWithPart();
		var original = payload(VALID_URL, "Original");
		UUID item = createItem(setup.teacher(), setup.part(), "embed", json(original), 1);
		String path = item(setup.course(), setup.lesson(), setup.part(), item);

		// when teacher A edits it with a Miro url, and then, separately, with a property of no embed payload
		var miro = setup.client().patch(path, edit(1, payload("https://miro.com/app/embed/uXjVabc=/", "Board")));
		var miroStored = readItem(item);
		Map<String, Object> withProgress = new LinkedHashMap<>(payload(WORDWALL_URL, "Ok"));
		withProgress.put("progress", 0);
		var progress = setup.client().patch(path, edit(1, withProgress));

		// then the first response is 400 VALIDATION_FAILED with payload.url INVALID_FORMAT and no "miro" in the body
		expectValidation(miro, error("payload.url", "INVALID_FORMAT"));
		miro.then().body(not(containsString("miro")));
		// and the item keeps its payload and version 1 after the first
		assertStoredPayload(item, json(original));
		assertEquals(1, miroStored.version());
		// and the second response is 400 with payload UNKNOWN_FIELD
		expectValidation(progress, error("payload", "UNKNOWN_FIELD"));
		progress.then().body(not(containsString("miro")));
		// and the item keeps its payload and version 1 after the second
		assertStoredPayload(item, json(original));
		assertEquals(1, readItem(item).version());
	}

	@Test
	@DisplayName("[item-embed/R1-S7] Another teacher cannot add or edit an embed item")
	void anotherTeacherCannotAddOrEdit() {
		// given a logged-in teacher B, and teacher A with a part and an embed item in it
		var setup = teacherWithPart();
		var original = payload(VALID_URL, "Original");
		UUID item = createItem(setup.teacher(), setup.part(), "embed", json(original), 1);
		createTeacher("b@example.com", "teacher-pass-1");
		TestClient teacherB = loggedInAs("b@example.com");

		// when teacher B adds an embed item to teacher A's part and edits teacher A's item with a valid payload
		var add = teacherB.post(setup.items(), embed(payload(LEARNINGAPPS_URL, "B")));
		var editResponse = teacherB.patch(
				item(setup.course(), setup.lesson(), setup.part(), item),
				edit(1, payload(LEARNINGAPPS_URL, "B")));

		// then both responses are 404
		expectNotFound(add);
		expectNotFound(editResponse);
		// and teacher A's part still has exactly the one item with its payload and version unchanged
		assertEquals(1, countItems(setup.part()));
		assertStoredPayload(item, json(original));
		assertEquals(1, readItem(item).version());
	}

	@Test
	@DisplayName("[item-embed/R1-S11] An embed payload has no answer and no progress")
	void anEmbedPayloadHasNoAnswerAndNoProgress() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with a valid payload plus "answer", plus "progress", and plus both
		Map<String, Object> answer = new LinkedHashMap<>(payload(VALID_URL, "Ok"));
		answer.put("answer", "x");
		Map<String, Object> progress = new LinkedHashMap<>(payload(VALID_URL, "Ok"));
		progress.put("progress", 1);
		Map<String, Object> both = new LinkedHashMap<>(answer);
		both.put("progress", 1);
		var responses = List.of(
				setup.client().post(setup.items(), embed(answer)),
				setup.client().post(setup.items(), embed(progress)),
				setup.client().post(setup.items(), embed(both)));

		// then all three responses are 400 with payload UNKNOWN_FIELD only, the property name not echoed
		for (Response response : responses) {
			expectValidation(response, error("payload", "UNKNOWN_FIELD"));
			response.then().body(not(containsString("progress"))).body(not(containsString("answer")));
		}
		// and the part has no item
		assertEquals(0, countItems(setup.part()));
	}
}
