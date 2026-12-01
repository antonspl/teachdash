package com.teachdash.items.api;

import static com.teachdash.items.support.VoiceRecordingPayloads.EMOJI;
import static com.teachdash.items.support.VoiceRecordingPayloads.json;
import static com.teachdash.items.support.VoiceRecordingPayloads.payload;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;

/** item-voice-recording R1: the limits of the payload (R1-S2 to R1-S4). */
class VoiceRecordingPayloadTest extends ItemApiTest {

	private Response addRaw(Setup setup, String payloadJson) {
		return setup.client().post(setup.items(), rawBody("voice-recording", payloadJson));
	}

	private void assertCreated(Response response, Object sent) {
		response.then().statusCode(201).body("payload", equalTo(sent));
		assertStoredPayload(UUID.fromString(response.path("id")), json(sent));
	}

	@Test
	@DisplayName("[item-voice-recording/R1-S2] A payload at every limit is accepted in both languages")
	void aPayloadAtEveryLimitIsAccepted() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items of the type voice-recording with the five payloads of the scenario
		var english = payload("a".repeat(20000), "a".repeat(20000), 1);
		var cyrillic = payload("Я".repeat(20000), "ё".repeat(20000), 180);
		var emoji = payload(EMOJI.repeat(10000), EMOJI.repeat(10000), 60);
		var noBreak = payload(" ", " ", 60);
		var markup = payload("<b>Hi</b> $x^2$ <img src=x onerror=alert(1)>", 90);
		List<Response> responses = List.of(
				setup.client().post(setup.items(), body("voice-recording", english)),
				setup.client().post(setup.items(), body("voice-recording", cyrillic)),
				setup.client().post(setup.items(), body("voice-recording", emoji)),
				setup.client().post(setup.items(), body("voice-recording", noBreak)),
				setup.client().post(setup.items(), body("voice-recording", markup)));

		// then all five responses are 201 with the payload exactly as sent, and the stored payloads equal the sent ones
		assertCreated(responses.get(0), english);
		assertCreated(responses.get(1), cyrillic);
		assertCreated(responses.get(2), emoji);
		assertCreated(responses.get(3), noBreak);
		assertCreated(responses.get(4), markup);
	}

	@Test
	@DisplayName("[item-voice-recording/R1-S3] A bad prompt or text is rejected with its field and no value is echoed")
	void aBadPromptOrTextIsRejected() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();
		String limit = "\"timeLimitSeconds\": 60";

		// when teacher A adds items of the type voice-recording, each with a time limit of 60 besides, with the fourteen payloads of the scenario
		var noPrompt = addRaw(setup, "{" + limit + "}");
		var nullPrompt = addRaw(setup, "{\"prompt\": null, " + limit + "}");
		var emptyPrompt = addRaw(setup, "{\"prompt\": \"\", " + limit + "}");
		var blankPrompt = addRaw(setup, "{\"prompt\": \"   \", " + limit + "}");
		var emptyText = addRaw(setup, "{\"prompt\": \"ok\", \"text\": \"\", " + limit + "}");
		var blankText = addRaw(setup, "{\"prompt\": \"ok\", \"text\": \"  \\n \", " + limit + "}");
		var longCyrillic = addRaw(setup, "{\"prompt\": \"" + "Я".repeat(20001) + "\", " + limit + "}");
		var longEmoji = addRaw(setup, "{\"prompt\": \"" + EMOJI.repeat(10001) + "\", " + limit + "}");
		var longText = addRaw(setup, "{\"prompt\": \"ok\", \"text\": \"" + "a".repeat(20001) + "\", " + limit + "}");
		var numberPrompt = addRaw(setup, "{\"prompt\": 5, " + limit + "}");
		var arrayText = addRaw(setup, "{\"prompt\": \"ok\", \"text\": [\"Привет\"], " + limit + "}");
		var nulInText = addRaw(setup, "{\"prompt\": \"ok\", \"text\": \"a\\u0000b\", " + limit + "}");
		var surrogate = addRaw(setup, "{\"prompt\": \"ok\\ud800\", " + limit + "}");
		var unknown = addRaw(setup, "{\"prompt\": \"ok\", \"mediaId\": \"Привет\", " + limit + "}");

		// then all responses are 400 VALIDATION_FAILED with the field and code of the scenario
		for (Response response : List.of(noPrompt, nullPrompt, emptyPrompt, blankPrompt)) {
			expectValidation(response, error("payload.prompt", "REQUIRED"));
		}
		for (Response response : List.of(emptyText, blankText)) {
			expectValidation(response, error("payload.text", "REQUIRED"));
		}
		expectValidation(longCyrillic, error("payload.prompt", "TOO_LONG"));
		expectValidation(longEmoji, error("payload.prompt", "TOO_LONG"));
		expectValidation(longText, error("payload.text", "TOO_LONG"));
		expectValidation(numberPrompt, error("payload.prompt", "INVALID_TYPE"));
		expectValidation(arrayText, error("payload.text", "INVALID_TYPE"));
		expectValidation(nulInText, error("payload.text", "INVALID_FORMAT"));
		expectValidation(surrogate, error("payload.prompt", "INVALID_FORMAT"));
		expectValidation(unknown, error("payload", "UNKNOWN_FIELD"));
		// and no body contains a rejectedValue, "Привет" or the sent text
		for (Response response : List.of(noPrompt, nullPrompt, emptyPrompt, blankPrompt, emptyText, blankText,
				longCyrillic, longEmoji, longText, numberPrompt, arrayText, nulInText, surrogate, unknown)) {
			response.then()
					.body(not(containsString("rejectedValue")))
					.body(not(containsString("Привет")))
					.body(not(containsString("aaaaaaaaaa")))
					.body(not(containsString("ЯЯЯЯЯЯЯЯЯЯ")));
		}
		// and the part has no item
		assertEquals(0, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-voice-recording/R1-S4] A missing or out-of-range time limit is rejected")
	void aMissingOrOutOfRangeTimeLimitIsRejected() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items of the type voice-recording with the prompt "Speak." and the ten time limits of the scenario
		List<String> members = List.of(
				"",
				", \"timeLimitSeconds\": null",
				", \"timeLimitSeconds\": 0",
				", \"timeLimitSeconds\": -1",
				", \"timeLimitSeconds\": 181",
				", \"timeLimitSeconds\": 2147483647",
				", \"timeLimitSeconds\": 60.5",
				", \"timeLimitSeconds\": \"60\"",
				", \"timeLimitSeconds\": 2147483648",
				", \"timeLimitSeconds\": true");
		List<Response> responses = members.stream()
				.map(member -> addRaw(setup, "{\"prompt\": \"Speak.\"" + member + "}"))
				.toList();

		// then (a) and (b) are 400 VALIDATION_FAILED with payload.timeLimitSeconds REQUIRED
		for (int i : List.of(0, 1)) {
			expectValidation(responses.get(i), error("payload.timeLimitSeconds", "REQUIRED"));
		}
		// and (c), (d), (e) and (f) with INVALID_FORMAT
		for (int i : List.of(2, 3, 4, 5)) {
			expectValidation(responses.get(i), error("payload.timeLimitSeconds", "INVALID_FORMAT"));
		}
		// and (g), (h), (i) and (j) with INVALID_TYPE
		for (int i : List.of(6, 7, 8, 9)) {
			expectValidation(responses.get(i), error("payload.timeLimitSeconds", "INVALID_TYPE"));
		}
		// and the part has no item
		assertEquals(0, countItems(setup.part()));
	}
}
