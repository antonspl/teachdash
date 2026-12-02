package com.teachdash.items.api;

import static com.teachdash.items.support.VoiceRecordingPayloads.json;
import static com.teachdash.items.support.VoiceRecordingPayloads.payload;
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

/** item-voice-recording R1: add, edit and the teacher's scope (R1-S1, R1-S5, R1-S6). */
class VoiceRecordingItemTest extends ItemApiTest {

	private static Map<String, Object> voice(Object payload) {
		return body("voice-recording", payload);
	}

	private static Set<String> keys(Response response) {
		return response.<Map<String, Object>>path("payload").keySet();
	}

	@Test
	@DisplayName("[item-voice-recording/R1-S1] Add an English item with a text and a Russian item without one, each is stored and listed exactly")
	void addAnEnglishItemWithATextAndRussianItemsWithoutOne() {
		// given a logged-in teacher A with the course "English B1" (instruction "en", target "en") and the course "Литература 9 класс" (instruction "ru", no target), each with a part
		UUID teacher = createTeacher("a@example.com", "teacher-pass-1");
		UUID english = createCourse(teacher, "English B1", "en", "en");
		UUID englishLesson = createLesson(teacher, english, "Present Simple", 1);
		UUID englishPart = createPart(teacher, englishLesson, "Warm-up", 1);
		UUID russian = createCourse(teacher, "Литература 9 класс", "ru", null);
		UUID russianLesson = createLesson(teacher, russian, "Падежи", 1);
		UUID russianPart = createPart(teacher, russianLesson, "Разминка", 1);
		TestClient client = loggedInAs("a@example.com");
		String englishItems = items(english, englishLesson, englishPart);
		String russianItems = items(russian, russianLesson, russianPart);

		// when teacher A adds to the first part an item of the type voice-recording with a prompt, a text and a time limit of 60
		var sent = payload("## Read\n\nRead the text **aloud**.\n", "The cat sat on the mat.", 60);
		var first = client.post(englishItems, voice(sent));
		// and adds to the second part items with spaces and guillemets, with a null text, and with a Cyrillic text
		String spaced = "  Расскажите о «Ёжике в тумане».  ";
		var second = client.post(russianItems, rawBody("voice-recording",
				"{\"prompt\": \"" + spaced + "\", \"timeLimitSeconds\": 180}"));
		var third = client.post(russianItems, rawBody("voice-recording",
				"{\"prompt\": \"Прочитайте вслух.\", \"text\": null, \"timeLimitSeconds\": 1}"));
		var fourth = client.post(russianItems, rawBody("voice-recording",
				"{\"prompt\": \"Прочитайте вслух.\", \"text\": \"Ёлка стоит в лесу.\", \"timeLimitSeconds\": 30}"));
		// and lists the items of both parts
		var englishListed = client.get(englishItems);
		var russianListed = client.get(russianItems);

		// then all four add responses are 201 with the type voice-recording and version 1
		List<Response> responses = List.of(first, second, third, fourth);
		for (Response response : responses) {
			response.then().statusCode(201).body("type", equalTo("voice-recording")).body("version", equalTo(1));
		}
		// and the first payload equals the sent one with exactly prompt, text and timeLimitSeconds, the newlines kept
		first.then().body("payload", equalTo(sent));
		assertEquals(Set.of("prompt", "text", "timeLimitSeconds"), keys(first));
		// and the second keeps the spaces and the guillemets, the second and the third have exactly prompt and timeLimitSeconds
		second.then().body("payload.prompt", equalTo(spaced)).body("payload.timeLimitSeconds", equalTo(180));
		third.then().body("payload.prompt", equalTo("Прочитайте вслух.")).body("payload.timeLimitSeconds", equalTo(1));
		assertEquals(Set.of("prompt", "timeLimitSeconds"), keys(second));
		assertEquals(Set.of("prompt", "timeLimitSeconds"), keys(third));
		// and the fourth has the Cyrillic text character by character
		fourth.then().body("payload.text", equalTo("Ёлка стоит в лесу.")).body("payload.timeLimitSeconds", equalTo(30));
		assertEquals(Set.of("prompt", "text", "timeLimitSeconds"), keys(fourth));
		// and the positions are 1 in the first part and 1, 2 and 3 in the second
		first.then().body("position", equalTo(1));
		for (int i = 1; i < 4; i++) {
			responses.get(i).then().body("position", equalTo(i));
		}
		// and the stored and the listed payloads equal the responses
		List<Object> listedPayloads = new ArrayList<>();
		for (Response response : responses) {
			assertStoredPayload(UUID.fromString(response.path("id")), json(response.path("payload")));
		}
		listedPayloads.add(englishListed.path("[0].payload"));
		for (int i = 0; i < 3; i++) {
			listedPayloads.add(russianListed.path("[" + i + "].payload"));
		}
		for (int i = 0; i < 4; i++) {
			assertEquals(responses.get(i).path("payload"), listedPayloads.get(i));
		}
		// and item_media has no row for any of the items
		assertEquals(0, countRows("item_media"));
	}

	@Test
	@DisplayName("[item-voice-recording/R1-S5] Edit a voice-recording item: the payload is replaced, and a bad edit changes nothing")
	void editReplacesThePayloadAndABadEditChangesNothing() {
		// given a logged-in teacher A with an item of the type voice-recording with a prompt, a text and a time limit of 60, and version 1
		var setup = teacherWithPart();
		var original = payload("Read.", "The cat sat.", 60);
		UUID item = createItem(setup.teacher(), setup.part(), "voice-recording", json(original), 1);
		String path = item(setup.course(), setup.lesson(), setup.part(), item);

		// when teacher A edits it with version 1 and a new prompt and time limit
		var replaced = payload("Прочитайте.", 120);
		var response = setup.client().patch(path, editBody(1, json(replaced)));
		// and then with version 2 and a blank prompt, and with a time limit of 181
		var blank = setup.client().patch(path, editBody(2, "{\"prompt\": \"  \"}"));
		var tooLong = setup.client().patch(path, editBody(2, "{\"prompt\": \"Ok\", \"timeLimitSeconds\": 181}"));

		// then the first response is 200 with the new payload exactly as sent, so there is no text any more, version 2 and the same position
		response.then().statusCode(200)
				.body("type", equalTo("voice-recording"))
				.body("payload", equalTo(replaced))
				.body("version", equalTo(2))
				.body("position", equalTo(1));
		assertEquals(Set.of("prompt", "timeLimitSeconds"), keys(response));
		// and the other two are 400 VALIDATION_FAILED with the errors of the scenario
		expectValidation(blank, error("payload.prompt", "REQUIRED"), error("payload.timeLimitSeconds", "REQUIRED"));
		expectValidation(tooLong, error("payload.timeLimitSeconds", "INVALID_FORMAT"));
		// and the item keeps its payload and version 2
		assertStoredPayload(item, json(replaced));
		assertEquals(2, readItem(item).version());
	}

	@Test
	@DisplayName("[item-voice-recording/R1-S6] Another teacher cannot add or edit a voice-recording item at any level")
	void anotherTeacherCannotAddOrEditAtAnyLevel() {
		// given a logged-in teacher B with a course, a lesson and a part, and teacher A with a course, a lesson, a part and a voice-recording item in it
		var a = teacherWithPart();
		var original = payload("Read.", "The cat sat.", 60);
		UUID item = createItem(a.teacher(), a.part(), "voice-recording", json(original), 1);
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		UUID courseB = createCourse(teacherB, "Грамматика", "ru", null);
		UUID lessonB = createLesson(teacherB, courseB, "Падежи", 1);
		UUID partB = createPart(teacherB, lessonB, "Разминка", 1);
		TestClient teacherBClient = loggedInAs("b@example.com");

		// when teacher B adds a valid item using A's course, lesson and part ids, B's course id with A's lesson and part ids, and B's course and lesson ids with A's part id
		var valid = voice(payload("Hi.", 30));
		List<Response> responses = new ArrayList<>();
		responses.add(teacherBClient.post(items(a.course(), a.lesson(), a.part()), valid));
		responses.add(teacherBClient.post(items(courseB, a.lesson(), a.part()), valid));
		responses.add(teacherBClient.post(items(courseB, lessonB, a.part()), valid));
		// and edits A's item with a valid payload, using A's ids and B's ids in the course, lesson and part places
		String edit = editBody(1, json(payload("Hi.", 30)));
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
