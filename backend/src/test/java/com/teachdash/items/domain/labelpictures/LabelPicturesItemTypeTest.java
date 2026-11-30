package com.teachdash.items.domain.labelpictures;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.lang.reflect.RecordComponent;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.json.JsonTest;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** item-label-pictures R1, student view. */
@JsonTest
class LabelPicturesItemTypeTest {

	private static final UUID M1 = UUID.fromString("3f2b8c1e-5d4a-4e7b-9c0d-1a2b3c4d5e6f");

	private static final UUID M2 = UUID.fromString("0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d");

	private static final UUID M3 = UUID.fromString("1b2c3d4e-5f6a-4b7c-8d9e-0f1a2b3c4d5e");

	private static final UUID M4 = UUID.fromString("2c3d4e5f-6a7b-4c8d-9e0f-1a2b3c4d5e6f");

	@Autowired
	private JsonMapper mapper;

	private final LabelPicturesItemType type = new LabelPicturesItemType();

	private static LabelPicture picture(UUID id, String label, String alt) {
		return new LabelPicture(id.toString(), label, alt);
	}

	private static LabelPicture picture(UUID id, String label) {
		return picture(id, label, null);
	}

	private LabelPicturesStudentView view(LabelPicturesPayload payload) {
		Object view = type.studentView(payload);
		assertThat(view).isInstanceOf(LabelPicturesStudentView.class);
		return (LabelPicturesStudentView) view;
	}

	private static StudentPicture shown(UUID id, String alt) {
		return new StudentPicture("/api/media/" + id, alt);
	}

	@Test
	@DisplayName("[item-label-pictures/R1-S6] The student view of a pick item lists the pictures in order with the url and alt, and all labels as one seeded shuffled list")
	void thePickViewListsThePicturesAndOneShuffledListOfLabels() {
		// given the label-pictures type and a pick payload with three pictures and the extra labels fish and horse
		var payload = new LabelPicturesPayload("pick",
				List.of(picture(M1, "cat", "A grey cat"), picture(M2, "dog"), picture(M3, "bird")),
				List.of("fish", "horse"));

		// when studentView is called with the payload
		Object result = type.studentView(payload);

		// then the result is the allowlist record whose components are exactly mode, pictures and labels in this order
		assertThat(result).isInstanceOf(LabelPicturesStudentView.class);
		assertThat(Arrays.stream(result.getClass().getRecordComponents()).map(RecordComponent::getName))
				.containsExactly("mode", "pictures", "labels");
		LabelPicturesStudentView view = (LabelPicturesStudentView) result;
		// and the mode is "pick"
		assertThat(view.mode()).isEqualTo("pick");
		// and the pictures have the url in the stored order and the alt only when stored, never the label
		assertThat(view.pictures()).containsExactly(shown(M1, "A grey cat"), shown(M2, null), shown(M3, null));
		// and the labels are the sorted values shuffled with the seed from the combined sorted list
		assertThat(view.labels()).containsExactly("horse", "dog", "cat", "bird", "fish");
	}

	@Test
	@DisplayName("[item-label-pictures/R1-S7] The labels order is the same on every call and does not depend on the picture order or the pairing, in Russian too")
	void theLabelsOrderIsStable() {
		// given a drag payload with four Russian pictures and the extra label "Мадрид"
		var payload = new LabelPicturesPayload("drag", List.of(
				picture(M1, "Москва"), picture(M2, "Париж"), picture(M3, "Лондон"), picture(M4, "Берлин")),
				List.of("Мадрид"));
		var reversed = new LabelPicturesPayload("drag", List.of(
				picture(M4, "Берлин"), picture(M3, "Лондон"), picture(M2, "Париж"), picture(M1, "Москва")),
				List.of("Мадрид"));
		var repaired = new LabelPicturesPayload("drag", List.of(
				picture(M1, "Берлин"), picture(M2, "Лондон"), picture(M3, "Москва"), picture(M4, "Париж")),
				List.of("Мадрид"));

		// when studentView is called three times with the same payload, once reversed, and once with the labels assigned differently
		LabelPicturesStudentView first = view(payload);
		LabelPicturesStudentView second = view(payload);
		LabelPicturesStudentView third = view(payload);
		LabelPicturesStudentView reversedView = view(reversed);
		LabelPicturesStudentView repairedView = view(repaired);

		// then the results of the three equal calls are equal
		assertThat(second).isEqualTo(first);
		assertThat(third).isEqualTo(first);
		// and every one of the five labels lists is the seeded shuffle of the sorted values
		List<String> expected = List.of("Москва", "Париж", "Лондон", "Мадрид", "Берлин");
		for (LabelPicturesStudentView view : List.of(first, second, third, reversedView, repairedView)) {
			assertThat(view.labels()).containsExactlyElementsOf(expected);
		}
		// and the pictures follow the stored order in each result
		assertThat(first.pictures()).extracting(StudentPicture::url)
				.containsExactly("/api/media/" + M1, "/api/media/" + M2, "/api/media/" + M3, "/api/media/" + M4);
		assertThat(reversedView.pictures()).extracting(StudentPicture::url)
				.containsExactly("/api/media/" + M4, "/api/media/" + M3, "/api/media/" + M2, "/api/media/" + M1);
	}

	private JsonNode json(LabelPicturesPayload payload) {
		return mapper.valueToTree(type.studentView(payload));
	}

	private static List<String> names(JsonNode node) {
		List<String> names = new ArrayList<>();
		node.propertyNames().forEach(names::add);
		return names;
	}

	private static List<String> texts(JsonNode array) {
		List<String> texts = new ArrayList<>();
		array.forEach(value -> texts.add(value.asString()));
		return texts;
	}

	@Test
	@DisplayName("[item-label-pictures/R1-S8] The type mode has no labels, and the serialised student view has no label next to a picture and no media id")
	void theSerialisedViewHasNoLabelNextToAPictureAndNoMediaId() {
		// given a type payload, a pick payload with a Russian label and no extra labels, and a drag payload with an extra label
		var typePayload = new LabelPicturesPayload("type", List.of(picture(M1, "cat"), picture(M2, "dog")), null);
		var pickPayload = new LabelPicturesPayload("pick", List.of(picture(M1, "cat", "Cat"), picture(M2, "Ёж")), null);
		var dragPayload = new LabelPicturesPayload("drag", List.of(picture(M1, "cat"), picture(M2, "dog")),
				List.of("fish"));

		// when each payload's student view is serialised to JSON with the application's JSON mapper
		JsonNode typeJson = json(typePayload);
		JsonNode pickJson = json(pickPayload);
		JsonNode dragJson = json(dragPayload);

		// then the type JSON has exactly mode and pictures, no null value, and neither "cat" nor "dog" anywhere
		assertThat(names(typeJson)).containsExactly("mode", "pictures");
		assertThat(typeJson.toString()).doesNotContain("null", "cat", "dog");
		// and the pick JSON has exactly mode, pictures and labels, with "cat" and "Ёж" once each
		assertThat(names(pickJson)).containsExactly("mode", "pictures", "labels");
		assertThat(texts(pickJson.get("labels"))).containsExactlyInAnyOrder("cat", "Ёж");
		// and the drag JSON has labels holding "cat", "dog" and "fish" once each
		assertThat(texts(dragJson.get("labels"))).containsExactlyInAnyOrder("cat", "dog", "fish");
		// and in all three every picture has only the keys url (and alt when stored)
		for (JsonNode node : List.of(typeJson, pickJson, dragJson)) {
			assertThat(node.get("pictures")).hasSize(2);
			node.get("pictures").forEach(picture -> assertThat(names(picture)).isSubsetOf("url", "alt").contains("url"));
			// and no JSON has a mediaId, label, extraLabels, pairs or index key, or a host name
			assertThat(node.toString()).doesNotContain("mediaId", "\"label\"", "extraLabels", "pairs", "index", "http");
		}
		assertThat(names(pickJson.get("pictures").get(0))).containsExactly("url", "alt");
	}

	@Test
	@DisplayName("[item-label-pictures/R1-S9] The student view of corrupt data throws without echoing the stored values")
	void theStudentViewOfCorruptDataThrowsWithoutEchoing() {
		// given corrupt payloads built directly, not validated
		List<LabelPicture> valid = List.of(picture(M1, "ok-one"), picture(M2, "ok-two"));
		List<LabelPicturesPayload> corrupt = Arrays.asList(
				null,
				new LabelPicturesPayload("pick", null, null),
				new LabelPicturesPayload("pick", Arrays.asList(picture(M1, "secret-label"), null), null),
				new LabelPicturesPayload("pick",
						List.of(picture(M1, "ok-one"), new LabelPicture(null, "secret-label-2", null)), null),
				new LabelPicturesPayload("pick",
						List.of(picture(M1, "ok-one"), new LabelPicture("secret-888-not-a-uuid", "ok-two", null)), null),
				new LabelPicturesPayload("pick",
						List.of(picture(M1, "ok-one"), new LabelPicture(M2.toString().toUpperCase(), "ok-two", null)), null),
				new LabelPicturesPayload("pick",
						List.of(picture(M1, "ok-one"), new LabelPicture(M2.toString(), null, null)), null),
				new LabelPicturesPayload(null, valid, null),
				new LabelPicturesPayload("secret-mode-999", valid, null),
				new LabelPicturesPayload("pick", valid, Arrays.asList(null, "secret-extra")));

		for (LabelPicturesPayload payload : corrupt) {
			// when studentView is called, then it throws IllegalStateException, not a NullPointerException, with no cause
			// and no message that contains a stored value
			assertThatThrownBy(() -> type.studentView(payload))
					.isExactlyInstanceOf(IllegalStateException.class)
					.hasNoCause()
					.message().isNotNull().satisfies(message -> assertThat(message)
							.doesNotContain("secret-label", "secret-label-2", "secret-888", "secret-extra",
									"secret-mode-999", "ok-one", "ok-two"));
		}
	}
}
