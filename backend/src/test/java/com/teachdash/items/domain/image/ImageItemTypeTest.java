package com.teachdash.items.domain.image;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.lang.reflect.RecordComponent;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.json.JsonTest;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** item-image R1, student view. */
@JsonTest
class ImageItemTypeTest {

	private static final UUID M1 = UUID.fromString("3f2b8c1e-5d4a-4e7b-9c0d-1a2b3c4d5e6f");

	private static final UUID M2 = UUID.fromString("0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d");

	@Autowired
	private JsonMapper mapper;

	private final ImageItemType type = new ImageItemType();

	@Test
	@DisplayName("[item-image/R1-S7] The student view carries the url, caption and alt, in English and Russian")
	void theStudentViewCarriesTheUrlCaptionAndAlt() {
		// given the image type and an English payload and a Russian payload with no caption
		var english = new ImagePayload(M1.toString(), "A red bus", "Red bus");
		var russian = new ImagePayload(M2.toString(), null, "Ворона на ёлке");

		// when the student view of each payload is built and serialised with the application's JSON mapper
		Object englishView = type.studentView(english);
		Object russianView = type.studentView(russian);
		JsonNode englishJson = mapper.valueToTree(englishView);
		JsonNode russianJson = mapper.valueToTree(russianView);

		// then each view is an ImageStudentView whose record components are exactly url, caption and alt in this order
		for (Object view : List.of(englishView, russianView)) {
			assertThat(view).isInstanceOf(ImageStudentView.class);
			assertThat(Arrays.stream(view.getClass().getRecordComponents()).map(RecordComponent::getName))
					.containsExactly("url", "caption", "alt");
		}
		// and the English JSON has exactly the keys url, caption and alt with the url built from the id
		assertThat(englishJson.propertyNames()).containsExactlyInAnyOrder("url", "caption", "alt");
		assertThat(englishJson.get("url").asString()).isEqualTo("/api/media/" + M1);
		assertThat(englishJson.get("caption").asString()).isEqualTo("A red bus");
		assertThat(englishJson.get("alt").asString()).isEqualTo("Red bus");
		// and the Russian JSON has exactly the keys url and alt, no caption key and no null value
		assertThat(russianJson.propertyNames()).containsExactlyInAnyOrder("url", "alt");
		assertThat(russianJson.get("url").asString()).isEqualTo("/api/media/" + M2);
		assertThat(russianJson.get("alt").asString()).isEqualTo("Ворона на ёлке");
		// and neither JSON has a mediaId key or a host name
		for (JsonNode json : List.of(englishJson, russianJson)) {
			assertThat(json.has("mediaId")).isFalse();
			assertThat(json.toString()).doesNotContain("http");
		}
	}

	@Test
	@DisplayName("[item-image/R1-S7] A corrupt payload throws IllegalStateException with no stored value in the message")
	void aCorruptPayloadThrowsIllegalState() {
		// given payload records built directly, not validated, that count as corrupt
		List<ImagePayload> corrupt = Arrays.asList(
				null,
				new ImagePayload(null, "Secret-caption-777", null),
				new ImagePayload("secret-888-not-a-uuid", null, "Secret-alt-999"),
				new ImagePayload(M1.toString().toUpperCase(), null, null),
				new ImagePayload(M1.toString().replace("-", ""), null, null),
				new ImagePayload("1-1-1-1-1", null, null));

		for (ImagePayload payload : corrupt) {
			// when the student view is built, then it throws IllegalStateException, not a NullPointerException, with no cause
			// and no message that contains a stored value
			assertThatThrownBy(() -> type.studentView(payload))
					.isExactlyInstanceOf(IllegalStateException.class)
					.hasNoCause()
					.message().satisfies(message -> assertThat(message)
							.doesNotContain("777", "888", "999", "Secret"));
		}
	}
}
