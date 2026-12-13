package com.teachdash.items.domain.labelpictures;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import com.teachdash.items.domain.AnswerContext;
import com.teachdash.items.domain.normalise.AnswerNormalisationProperties;
import com.teachdash.items.domain.normalise.AnswerNormalisationProperties.LanguageSettings;
import com.teachdash.items.domain.normalise.AnswerNormaliser;
import com.teachdash.items.domain.normalise.NormalisationRules;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Design decision 6: marks and acceptedAnswers of label-pictures throw without a stored value on a corrupt snapshot. */
class LabelPicturesCorruptGuardTest {

	private static final JsonMapper MAPPER = JsonMapper.builder().build();

	private static final String SECRET = "secretvalue";

	private static final AnswerContext CONTEXT = new AnswerContext(null, null, null, null,
			new AnswerNormaliser(new AnswerNormalisationProperties(Map.of("en", new LanguageSettings("en", List.of()))),
					NormalisationRules.standard()).forLanguages("en", null));

	private final LabelPicturesItemType type = new LabelPicturesItemType();

	private static JsonNode json(String text) {
		return MAPPER.readTree(text);
	}

	private static LabelPicture picture(String label) {
		return new LabelPicture(UUID.randomUUID().toString(), label, null);
	}

	private static List<LabelPicture> pictures(int count) {
		List<LabelPicture> pictures = new ArrayList<>();
		for (int i = 0; i < count; i++) {
			pictures.add(picture(SECRET + i));
		}
		return pictures;
	}

	private static LabelPicturesPayload pick(List<LabelPicture> pictures) {
		return new LabelPicturesPayload("pick", pictures, null);
	}

	private void assertGuards(LabelPicturesPayload payload, JsonNode answer) {
		assertGuard(() -> type.marks(payload, answer, CONTEXT));
		assertGuard(() -> type.acceptedAnswers(payload, answer));
	}

	private static void assertGuard(Runnable call) {
		assertThatThrownBy(call::run)
				.isInstanceOf(IllegalStateException.class)
				.satisfies(e -> assertThat(String.valueOf(e.getMessage())).doesNotContain(SECRET));
	}

	@Test
	@DisplayName("A corrupt stored label-pictures payload makes marks and acceptedAnswers throw without a stored value")
	void aCorruptPayloadThrowsWithoutAStoredValue() {
		// given payloads that do not parse as a complete label-pictures payload and hold the secret value
		List<LabelPicturesPayload> corrupt = List.of(
				new LabelPicturesPayload(null, pictures(2), null),
				new LabelPicturesPayload(SECRET, pictures(2), null),
				new LabelPicturesPayload("pick", null, null),
				pick(Arrays.asList(picture(SECRET), null)),
				pick(List.of(picture(SECRET), new LabelPicture(UUID.randomUUID().toString(), null, null))),
				pick(List.of(picture(SECRET), new LabelPicture(SECRET, "b", null))),
				pick(List.of(picture(SECRET), new LabelPicture(null, "b", null))),
				new LabelPicturesPayload("pick", pictures(2), Arrays.asList(SECRET, null)));
		JsonNode answer = json("[\"a\", \"b\"]");

		// when marks and acceptedAnswers are read from each corrupt payload
		// then each call throws IllegalStateException and the message does not hold a stored value
		assertGuards(null, answer);
		for (LabelPicturesPayload payload : corrupt) {
			assertGuards(payload, answer);
		}
	}

	@Test
	@DisplayName("A stored label-pictures payload with fewer than 2 or more than 12 pictures makes marks and acceptedAnswers throw without a stored value")
	void aWrongPictureCountThrowsWithoutAStoredValue() {
		// given payloads with 0, 1 and 13 pictures that hold the secret value
		List<LabelPicturesPayload> corrupt = List.of(pick(List.of()), pick(pictures(1)), pick(pictures(13)));
		JsonNode answer = json("[\"a\"]");

		// when marks and acceptedAnswers are read from each payload
		// then each call throws IllegalStateException and the message does not hold a stored value
		for (LabelPicturesPayload payload : corrupt) {
			assertGuards(payload, answer);
		}
	}

	@Test
	@DisplayName("A stored label-pictures answer that is not a list makes marks and acceptedAnswers throw without a stored value")
	void aStoredAnswerThatIsNotAListThrowsWithoutAStoredValue() {
		// given a valid payload with two pictures and stored answers that are not a list and hold the secret value
		LabelPicturesPayload payload = pick(pictures(2));
		List<JsonNode> corrupt = List.of(
				json("\"" + SECRET + "\""),
				json("{\"answer\": \"" + SECRET + "\"}"),
				json("5"),
				json("null"),
				MAPPER.missingNode());

		// when marks and acceptedAnswers are read for each stored answer
		// then each call throws IllegalStateException and the message does not hold a stored value
		for (JsonNode answer : corrupt) {
			assertGuards(payload, answer);
		}
	}
}
