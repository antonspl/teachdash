package com.teachdash.items.api;

import static com.teachdash.items.support.PhotoAnswerPayloads.CYRILLIC_20000;
import static com.teachdash.items.support.PhotoAnswerPayloads.EMOJI;
import static com.teachdash.items.support.PhotoAnswerPayloads.EMOJI_20000_UNITS;
import static com.teachdash.items.support.PhotoAnswerPayloads.LATIN_20000;
import static com.teachdash.items.support.PhotoAnswerPayloads.json;
import static com.teachdash.items.support.PhotoAnswerPayloads.payload;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;

/** item-photo-answer R1: the limits of the payload (R1-S2 to R1-S4). */
class PhotoAnswerPayloadTest extends ItemApiTest {

	private Response addRaw(Setup setup, String payloadJson) {
		return setup.client().post(setup.items(), rawBody("photo-answer", payloadJson));
	}

	private void assertCreated(Response response, Object sent) {
		response.then().statusCode(201).body("payload", equalTo(sent));
		assertStoredPayload(UUID.fromString(response.path("id")), json(sent));
	}

	@Test
	@DisplayName("[item-photo-answer/R1-S2] A payload at every limit is accepted in both languages")
	void aPayloadAtEveryLimitIsAccepted() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items of the type photo-answer with the five payloads of the scenario
		var english = payload(LATIN_20000, 1);
		var cyrillic = payload(CYRILLIC_20000, 5);
		var emoji = payload(EMOJI_20000_UNITS, 2);
		var noBreak = payload(" ", 3);
		var markup = payload("<b>Hi</b> $x^2$ <img src=x onerror=alert(1)>", 4);
		List<Response> responses = List.of(
				setup.client().post(setup.items(), body("photo-answer", english)),
				setup.client().post(setup.items(), body("photo-answer", cyrillic)),
				setup.client().post(setup.items(), body("photo-answer", emoji)),
				setup.client().post(setup.items(), body("photo-answer", noBreak)),
				setup.client().post(setup.items(), body("photo-answer", markup)));

		// then all five responses are 201 with the payload exactly as sent, and the stored payloads equal the sent ones
		assertCreated(responses.get(0), english);
		assertCreated(responses.get(1), cyrillic);
		assertCreated(responses.get(2), emoji);
		assertCreated(responses.get(3), noBreak);
		assertCreated(responses.get(4), markup);
		assertEquals(5, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-photo-answer/R1-S3] A bad prompt is rejected with its field and no value is echoed")
	void aBadPromptIsRejected() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();
		String limit = "\"maxPhotos\": 3";

		// when teacher A adds items of the type photo-answer, each with "maxPhotos": 3 besides, with the ten payloads of the scenario
		var noPrompt = addRaw(setup, "{" + limit + "}");
		var nullPrompt = addRaw(setup, "{\"prompt\": null, " + limit + "}");
		var emptyPrompt = addRaw(setup, "{\"prompt\": \"\", " + limit + "}");
		var blankPrompt = addRaw(setup, "{\"prompt\": \"   \", " + limit + "}");
		var longCyrillic = addRaw(setup, "{\"prompt\": \"" + "Я".repeat(20001) + "\", " + limit + "}");
		var longEmoji = addRaw(setup, "{\"prompt\": \"" + EMOJI.repeat(10001) + "\", " + limit + "}");
		var numberPrompt = addRaw(setup, "{\"prompt\": 5, " + limit + "}");
		var nul = addRaw(setup, "{\"prompt\": \"a\\u0000b\", " + limit + "}");
		var surrogate = addRaw(setup, "{\"prompt\": \"ok\\ud800\", " + limit + "}");
		var unknown = addRaw(setup, "{\"prompt\": \"ok\", \"mediaId\": \"Привет\", " + limit + "}");

		// then all responses are 400 VALIDATION_FAILED with the field and code of the scenario
		for (Response response : List.of(noPrompt, nullPrompt, emptyPrompt, blankPrompt)) {
			expectValidation(response, error("payload.prompt", "REQUIRED"));
		}
		expectValidation(longCyrillic, error("payload.prompt", "TOO_LONG"));
		expectValidation(longEmoji, error("payload.prompt", "TOO_LONG"));
		expectValidation(numberPrompt, error("payload.prompt", "INVALID_TYPE"));
		expectValidation(nul, error("payload", "INVALID_FORMAT"));
		expectValidation(surrogate, error("payload", "INVALID_FORMAT"));
		expectValidation(unknown, error("payload", "UNKNOWN_FIELD"));
		// and no body contains a rejectedValue or "Привет"
		for (Response response : List.of(noPrompt, nullPrompt, emptyPrompt, blankPrompt, longCyrillic, longEmoji,
				numberPrompt, nul, surrogate, unknown)) {
			response.then()
					.body(not(containsString("rejectedValue")))
					.body(not(containsString("Привет")))
					.body(not(containsString("ЯЯЯЯЯЯЯЯЯЯ")));
		}
		// and the part has no item
		assertEquals(0, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-photo-answer/R1-S4] A missing or out-of-range photo limit is rejected")
	void aMissingOrOutOfRangePhotoLimitIsRejected() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items of the type photo-answer with the prompt "Photograph it." and the ten limits of the scenario
		List<String> members = List.of(
				"",
				", \"maxPhotos\": null",
				", \"maxPhotos\": 0",
				", \"maxPhotos\": -1",
				", \"maxPhotos\": 6",
				", \"maxPhotos\": 2147483647",
				", \"maxPhotos\": 2.5",
				", \"maxPhotos\": \"3\"",
				", \"maxPhotos\": 2147483648",
				", \"maxPhotos\": true");
		List<Response> responses = members.stream()
				.map(member -> addRaw(setup, "{\"prompt\": \"Photograph it.\"" + member + "}"))
				.toList();

		// then (a) and (b) are 400 VALIDATION_FAILED with payload.maxPhotos REQUIRED
		for (int i : List.of(0, 1)) {
			expectValidation(responses.get(i), error("payload.maxPhotos", "REQUIRED"));
		}
		// and (c), (d), (e) and (f) with INVALID_FORMAT
		for (int i : List.of(2, 3, 4, 5)) {
			expectValidation(responses.get(i), error("payload.maxPhotos", "INVALID_FORMAT"));
		}
		// and (g), (h), (i) and (j) with INVALID_TYPE
		for (int i : List.of(6, 7, 8, 9)) {
			expectValidation(responses.get(i), error("payload.maxPhotos", "INVALID_TYPE"));
		}
		// and the part has no item
		assertEquals(0, countItems(setup.part()));
	}
}
