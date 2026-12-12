package com.teachdash.items.api;

import static com.teachdash.items.support.VideoPayloads.json;
import static com.teachdash.items.support.VideoPayloads.payload;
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

/** item-video R1, add, edit and list. */
class VideoItemTest extends ItemApiTest {

	private static Map<String, Object> video(Object payload) {
		return body("video", payload);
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
	@DisplayName("[item-video/R1-S1] Add an English video item with a title, it is stored and listed exactly")
	void addAnEnglishVideoItem() {
		// given a logged-in teacher A with the course "English B1" (instruction "en", target "en") with a part
		var setup = teacherWithPart();

		// when teacher A adds an item of the type video with a title and then lists the items of the part
		var sent = payload("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=1m30s&si=abc", "Past simple in 5 minutes");
		var response = setup.client().post(setup.items(), video(sent));
		var listed = setup.client().get(setup.items());

		// then the add response is 201 with the type video, position 1, version 1 and a payload with exactly url and title
		response.then().statusCode(201)
				.body("type", equalTo("video"))
				.body("position", equalTo(1))
				.body("version", equalTo(1))
				.body("payload", equalTo(sent));
		assertEquals(Set.of("url", "title"), keys(response));
		// and the stored payload and the listed payload equal the sent one
		assertStoredPayload(UUID.fromString(response.path("id")), json(sent));
		listed.then().statusCode(200).body("[0].payload", equalTo(sent));
	}

	@Test
	@DisplayName("[item-video/R1-S2] Add a Russian video item with a Cyrillic title, Cyrillic is kept exactly")
	void addARussianVideoItem() {
		// given a logged-in teacher A with the course "Литература 9 класс" (instruction "ru", no target) with a part
		UUID teacher = createTeacher("a@example.com", "teacher-pass-1");
		UUID course = createCourse(teacher, "Литература 9 класс", "ru", null);
		UUID lesson = createLesson(teacher, course, "Падежи", 1);
		UUID part = createPart(teacher, lesson, "Разминка", 1);
		TestClient client = loggedInAs("a@example.com");
		String items = items(course, lesson, part);

		// when teacher A adds an item of the type video with a Cyrillic title
		var sent = payload("https://youtu.be/jNQXAC9IVRw?si=xyz", "Разбор «Ёлки»: падежи");
		var response = client.post(items, video(sent));

		// then the response is 201 and the payload equals the sent one character by character
		response.then().statusCode(201).body("payload", equalTo(sent));
		// and the stored payload has the same properties
		assertEquals(Set.of("url", "title"), keys(response));
		assertStoredPayload(UUID.fromString(response.path("id")), json(sent));
	}

	@Test
	@DisplayName("[item-video/R1-S3] The values are stored raw, with no trim, case change or normalisation")
	void theValuesAreStoredRaw() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds an item of the type video with an upper-case scheme and host, extra parameters, a fragment, spaces, HTML and $ signs
		var sent = payload("HTTPS://WWW.YOUTUBE.COM/watch?feature=share&v=dQw4w9WgXcQ&list=PL1&index=2&pp=y#Top",
				"  Spaced   title <b>Hi</b> $x^2$  ");
		var response = setup.client().post(setup.items(), video(sent));

		// then the response is 201 with the payload exactly as sent
		response.then().statusCode(201).body("payload", equalTo(sent));
		// and the stored payload equals the response
		assertStoredPayload(UUID.fromString(response.path("id")), json(sent));
	}

	@Test
	@DisplayName("[item-video/R1-S4] A missing or null title is not stored")
	void aMissingOrNullTitleIsNotStored() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items of the type video with the title missing and null
		var missing = setup.client().post(setup.items(),
				rawBody("video", "{\"url\": \"https://youtu.be/dQw4w9WgXcQ\"}"));
		var nullTitle = setup.client().post(setup.items(),
				rawBody("video", "{\"url\": \"https://youtu.be/dQw4w9WgXcQ\", \"title\": null}"));

		// then both responses are 201, in the positions 1 and 2
		missing.then().statusCode(201).body("position", equalTo(1));
		nullTitle.then().statusCode(201).body("position", equalTo(2));
		// and each payload has exactly the property url
		assertEquals(Set.of("url"), keys(missing));
		assertEquals(Set.of("url"), keys(nullTitle));
		// and the stored payloads equal the responses
		for (Response response : List.of(missing, nullTitle)) {
			assertStoredPayload(UUID.fromString(response.path("id")), json(response.path("payload")));
		}
	}

	@Test
	@DisplayName("[item-video/R1-S5] Edit a video item: the payload is replaced, the title with it")
	void editReplacesThePayload() {
		// given a logged-in teacher A with a video item with a title and version 1
		var setup = teacherWithPart();
		UUID item = createItem(setup.teacher(), setup.part(), "video",
				json(payload("https://youtu.be/dQw4w9WgXcQ", "Old")), 1);
		String path = item(setup.course(), setup.lesson(), setup.part(), item);

		// when teacher A edits it with version 1 and a payload without a title
		var replaced = payload("https://www.youtube.com/shorts/aBc-_123XyZ");
		var response = setup.client().patch(path, edit(1, replaced));

		// then the response is 200 with the type video, the new payload exactly as sent, version 2 and the same position
		response.then().statusCode(200)
				.body("type", equalTo("video"))
				.body("payload", equalTo(replaced))
				.body("version", equalTo(2))
				.body("position", equalTo(1));
		assertEquals(Set.of("url"), keys(response));
		// and the stored payload has exactly the property url
		assertStoredPayload(item, json(replaced));
	}

	@Test
	@DisplayName("[item-video/R1-S6] Editing a video item follows the video rules and a bad edit changes nothing")
	void aBadEditChangesNothing() {
		// given a logged-in teacher A with a video item with a valid payload and version 1
		var setup = teacherWithPart();
		var original = payload("https://youtu.be/dQw4w9WgXcQ", "Original");
		UUID item = createItem(setup.teacher(), setup.part(), "video", json(original), 1);
		String path = item(setup.course(), setup.lesson(), setup.part(), item);

		// when teacher A edits it with version 1 and a Vimeo url, and then with an unknown property
		var vimeo = setup.client().patch(path, editBody(1, "{\"url\": \"https://vimeo.com/76979871\"}"));
		var vimeoStored = readItem(item);
		var unknown = setup.client().patch(path,
				editBody(1, "{\"url\": \"https://youtu.be/dQw4w9WgXcQ\", \"answer\": \"x\"}"));

		// then the first response is 400 VALIDATION_FAILED with payload.url INVALID_FORMAT and no "vimeo" in the body
		expectValidation(vimeo, error("payload.url", "INVALID_FORMAT"));
		vimeo.then().body(not(containsString("vimeo")));
		// and the item keeps its payload and version 1 after the first
		assertStoredPayload(item, json(original));
		assertEquals(1, vimeoStored.version());
		// and the second response is 400 with payload UNKNOWN_FIELD
		expectValidation(unknown, error("payload", "UNKNOWN_FIELD"));
		unknown.then().body(not(containsString("vimeo")));
		// and the item keeps its payload and version 1 after the second
		assertStoredPayload(item, json(original));
		assertEquals(1, readItem(item).version());
	}

	@Test
	@DisplayName("[item-video/R1-S7] Another teacher cannot add or edit a video item")
	void anotherTeacherCannotAddOrEdit() {
		// given a logged-in teacher B, and teacher A with a part and a video item in it
		var setup = teacherWithPart();
		var original = payload("https://youtu.be/dQw4w9WgXcQ", "Original");
		UUID item = createItem(setup.teacher(), setup.part(), "video", json(original), 1);
		createTeacher("b@example.com", "teacher-pass-1");
		TestClient teacherB = loggedInAs("b@example.com");

		// when teacher B adds a video item to teacher A's part and edits teacher A's item with a valid payload
		var add = teacherB.post(setup.items(), video(payload("https://youtu.be/jNQXAC9IVRw", "B")));
		var editResponse = teacherB.patch(
				item(setup.course(), setup.lesson(), setup.part(), item),
				edit(1, payload("https://youtu.be/jNQXAC9IVRw", "B")));

		// then both responses are 404
		expectNotFound(add);
		expectNotFound(editResponse);
		// and teacher A's part still has exactly the one item with its payload and version unchanged
		assertEquals(1, countItems(setup.part()));
		assertStoredPayload(item, json(original));
		assertEquals(1, readItem(item).version());
	}
}
