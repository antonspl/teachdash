package com.teachdash.items.domain.photo;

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

/** item-photo-answer R1, student view (R1-S7 unit part, R1-S8). */
@JsonTest
class PhotoAnswerItemTypeTest {

	@Autowired
	private JsonMapper mapper;

	private final PhotoAnswerItemType type = new PhotoAnswerItemType();

	@Test
	@DisplayName("[item-photo-answer/R1-S7] The student view keeps the prompt and the photo limit and nothing else")
	void theStudentViewKeepsThePromptAndThePhotoLimit() {
		// given the photo-answer type and the payloads {prompt: "Photograph it.", maxPhotos: 3} and {prompt: "Сфотографируйте «ёлку».", maxPhotos: 5}
		var english = new PhotoAnswerPayload("Photograph it.", 3);
		var russian = new PhotoAnswerPayload("Сфотографируйте «ёлку».", 5);

		// when studentView is called with each payload and each view is serialised to JSON with the application's JSON mapper
		Object englishView = type.studentView(english);
		Object russianView = type.studentView(russian);
		String englishJson = mapper.writeValueAsString(englishView);
		String russianJson = mapper.writeValueAsString(russianView);

		// then each view is an instance of the allowlist record PhotoAnswerStudentView with exactly the fields prompt and maxPhotos
		for (Object view : List.of(englishView, russianView)) {
			assertThat(view).isInstanceOf(PhotoAnswerStudentView.class);
		}
		assertThat(Arrays.stream(PhotoAnswerStudentView.class.getRecordComponents()).map(c -> c.getName()).toList())
				.containsExactly("prompt", "maxPhotos");
		// and each JSON has exactly the keys prompt and maxPhotos in this order and no null
		JsonNode englishTree = mapper.readTree(englishJson);
		assertThat(englishTree.propertyNames()).containsExactly("prompt", "maxPhotos");
		assertThat(englishTree.get("prompt").asString()).isEqualTo("Photograph it.");
		assertThat(englishTree.get("maxPhotos").asInt()).isEqualTo(3);
		JsonNode russianTree = mapper.readTree(russianJson);
		assertThat(russianTree.propertyNames()).containsExactly("prompt", "maxPhotos");
		assertThat(russianTree.get("prompt").asString()).isEqualTo("Сфотографируйте «ёлку».");
		assertThat(russianTree.get("maxPhotos").asInt()).isEqualTo(5);
		assertThat(englishJson).doesNotContain("null");
		assertThat(russianJson).doesNotContain("null");
	}

	@Test
	@DisplayName("[item-photo-answer/R1-S8] The student view of corrupt data throws without echoing stored values")
	void theStudentViewOfCorruptDataThrowsWithoutEchoingStoredValues() {
		// given the photo-answer type and payload records built directly: a null payload, a null prompt with maxPhotos 777, and the prompt "secretprompt" with a null maxPhotos
		PhotoAnswerPayload nullPayload = null;
		var nullPrompt = new PhotoAnswerPayload(null, 777);
		var nullLimit = new PhotoAnswerPayload("secretprompt", null);

		// when studentView is called with each payload, then each call throws IllegalStateException (not a NullPointerException)
		for (PhotoAnswerPayload payload : Arrays.asList(nullPayload, nullPrompt, nullLimit)) {
			// then no message contains a stored value, such as "secretprompt" or "777"
			assertThatThrownBy(() -> type.studentView(payload))
					.isExactlyInstanceOf(IllegalStateException.class)
					.message().isNotNull().doesNotContain("secretprompt", "777");
		}
	}
}
