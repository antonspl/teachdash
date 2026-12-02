package com.teachdash.items.domain.voice;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.Arrays;
import java.util.List;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.json.JsonTest;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** item-voice-recording R1, student view (R1-S7 unit part, R1-S8). */
@JsonTest
class VoiceRecordingItemTypeTest {

	@Autowired
	private JsonMapper mapper;

	private final VoiceRecordingItemType type = new VoiceRecordingItemType();

	@Test
	@DisplayName("[item-voice-recording/R1-S7] The student view keeps the prompt, the text and the time limit, and shows no text that is absent")
	void theStudentViewKeepsThePromptTheTextAndTheTimeLimit() {
		// given the voice-recording type and the payloads with a text and without one
		var english = new VoiceRecordingPayload("Read.", "The cat sat.", 60);
		var russian = new VoiceRecordingPayload("Прочитайте «ёлку».", null, 180);

		// when studentView is called with each payload and each view is serialised to JSON with the application's JSON mapper
		Object englishView = type.studentView(english);
		Object russianView = type.studentView(russian);
		String englishJson = mapper.writeValueAsString(englishView);
		String russianJson = mapper.writeValueAsString(russianView);

		// then each view is an instance of the allowlist record VoiceRecordingStudentView with exactly the fields prompt, text and timeLimitSeconds
		for (Object view : List.of(englishView, russianView)) {
			assertThat(view).isInstanceOf(VoiceRecordingStudentView.class);
		}
		assertThat(Arrays.stream(VoiceRecordingStudentView.class.getRecordComponents()).map(c -> c.getName()).toList())
				.containsExactly("prompt", "text", "timeLimitSeconds");
		// and the English JSON has exactly the keys prompt, text and timeLimitSeconds in this order
		JsonNode englishTree = mapper.readTree(englishJson);
		assertThat(englishTree.propertyNames()).containsExactly("prompt", "text", "timeLimitSeconds");
		assertThat(englishTree.get("prompt").asString()).isEqualTo("Read.");
		assertThat(englishTree.get("text").asString()).isEqualTo("The cat sat.");
		assertThat(englishTree.get("timeLimitSeconds").asInt()).isEqualTo(60);
		// and the Russian JSON exactly prompt and timeLimitSeconds, with no text key and no null anywhere
		JsonNode russianTree = mapper.readTree(russianJson);
		assertThat(russianTree.propertyNames()).containsExactly("prompt", "timeLimitSeconds");
		assertThat(russianTree.get("prompt").asString()).isEqualTo("Прочитайте «ёлку».");
		assertThat(russianTree.get("timeLimitSeconds").asInt()).isEqualTo(180);
		assertThat(russianJson).doesNotContain("null");
	}

	@Test
	@DisplayName("[item-voice-recording/R1-S8] The student view of corrupt data throws without echoing stored values")
	void theStudentViewOfCorruptDataThrowsWithoutEchoingStoredValues() {
		// given the voice-recording type and payload records built directly: a null payload, a null prompt, and a null time limit
		VoiceRecordingPayload nullPayload = null;
		var nullPrompt = new VoiceRecordingPayload(null, "secrettext", 777);
		var nullLimit = new VoiceRecordingPayload("secretprompt", "secrettext", null);

		// when studentView is called with each payload, then each call throws IllegalStateException (not a NullPointerException)
		for (VoiceRecordingPayload payload : Arrays.asList(nullPayload, nullPrompt, nullLimit)) {
			// then no message contains a stored value, such as "secrettext" or "777"
			assertThatThrownBy(() -> type.studentView(payload))
					.isExactlyInstanceOf(IllegalStateException.class)
					.message().isNotNull().doesNotContain("secrettext", "secretprompt", "777");
		}
	}
}
