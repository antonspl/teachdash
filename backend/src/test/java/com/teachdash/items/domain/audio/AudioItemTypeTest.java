package com.teachdash.items.domain.audio;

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

/** item-audio R1, student view. */
@JsonTest
class AudioItemTypeTest {

	private static final UUID M1 = UUID.fromString("3f2b8c1e-5d4a-4e7b-9c0d-1a2b3c4d5e6f");

	private static final UUID M2 = UUID.fromString("0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d");

	private static final UUID M3 = UUID.fromString("1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e");

	private static final UUID M4 = UUID.fromString("2c3d4e5f-6a7b-4c8d-9e0f-1a2b3c4d5e6f");

	private static final UUID M5 = UUID.fromString("4d5e6f7a-8b9c-4d0e-8f1a-2b3c4d5e6f7a");

	@Autowired
	private JsonMapper mapper;

	private final AudioItemType type = new AudioItemType();

	@Test
	@DisplayName("[item-audio/R1-S7] The student view carries the url and the script and hides a hidden script")
	void theStudentViewCarriesTheUrlAndTheScript() {
		// given the audio type and the payloads (a) to (e)
		var a = new AudioPayload(M1.toString(), "Tom: Hello", false);
		var b = new AudioPayload(M2.toString(), "Диктор: Добрый день", null);
		var c = new AudioPayload(M3.toString(), "Secret-script-111", true);
		var d = new AudioPayload(M4.toString(), null, null);
		var e = new AudioPayload(M5.toString(), null, true);
		List<Object> payloads = List.of(a, b, c, d, e);

		// when the student view of each payload is built and serialised with the application's JSON mapper
		List<Object> views = payloads.stream().map(p -> type.studentView((AudioPayload) p)).toList();
		List<JsonNode> json = views.stream().map(mapper::<JsonNode>valueToTree).toList();

		// then each view is an AudioStudentView whose record components are exactly url and script in this order
		for (Object view : views) {
			assertThat(view).isInstanceOf(AudioStudentView.class);
			assertThat(Arrays.stream(view.getClass().getRecordComponents()).map(RecordComponent::getName))
					.containsExactly("url", "script");
		}
		// and (a) has exactly url and script with the url built from the id and the sent text
		assertThat(json.get(0).propertyNames()).containsExactlyInAnyOrder("url", "script");
		assertThat(json.get(0).get("url").asString()).isEqualTo("/api/media/" + M1);
		assertThat(json.get(0).get("script").asString()).isEqualTo("Tom: Hello");
		// and (b) has exactly url and script with the Cyrillic text unchanged
		assertThat(json.get(1).propertyNames()).containsExactlyInAnyOrder("url", "script");
		assertThat(json.get(1).get("url").asString()).isEqualTo("/api/media/" + M2);
		assertThat(json.get(1).get("script").asString()).isEqualTo("Диктор: Добрый день");
		// and (c), (d) and (e) have exactly url, and no value contains the hidden script
		UUID[] ids = { M3, M4, M5 };
		for (int i = 0; i < 3; i++) {
			JsonNode node = json.get(i + 2);
			assertThat(node.propertyNames()).containsExactly("url");
			assertThat(node.get("url").asString()).isEqualTo("/api/media/" + ids[i]);
			assertThat(node.toString()).doesNotContain("Secret-script-111");
		}
		// and no JSON has a mediaId or scriptHidden key, a host name or a null value
		for (JsonNode node : json) {
			assertThat(node.has("mediaId")).isFalse();
			assertThat(node.has("scriptHidden")).isFalse();
			assertThat(node.toString()).doesNotContain("http").doesNotContain("null");
		}
	}

	@Test
	@DisplayName("[item-audio/R1-S7] A corrupt payload throws IllegalStateException with no stored value in the message")
	void aCorruptPayloadThrowsIllegalState() {
		// given payload records built directly, not validated, that count as corrupt
		List<AudioPayload> corrupt = Arrays.asList(
				null,
				new AudioPayload(null, "Secret-script-777", null),
				new AudioPayload("secret-888-not-a-uuid", "Secret-script-999", null),
				new AudioPayload(M1.toString().toUpperCase(), null, null),
				new AudioPayload(M1.toString().replace("-", ""), null, null),
				new AudioPayload("1-1-1-1-1", null, null));

		for (AudioPayload payload : corrupt) {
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
