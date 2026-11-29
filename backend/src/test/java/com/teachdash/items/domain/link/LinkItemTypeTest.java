package com.teachdash.items.domain.link;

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

/** item-link R1, student view. */
@JsonTest
class LinkItemTypeTest {

	@Autowired
	private JsonMapper mapper;

	private final LinkItemType type = new LinkItemType();

	@Test
	@DisplayName("[item-link/R1-S8] The student view keeps the url, the title and the note and shows no note that is absent")
	void theStudentViewKeepsTheFields() {
		// given the link type and three payloads
		var withNote = new LinkPayload("https://example.com/a", "Dictionary", "Use it daily.");
		var russian = new LinkPayload("https://пример.рф", "Словарь", null);
		var plain = new LinkPayload("http://example.com", "Reading", null);

		// when studentView is called with each payload
		List<Object> views = Arrays.asList(
				type.studentView(withNote),
				type.studentView(russian),
				type.studentView(plain));

		// then each view is an instance of the allowlist record LinkStudentView
		for (Object view : views) {
			assertThat(view).isInstanceOf(LinkStudentView.class);
		}
		// and its record components are exactly url, title and note in this order
		assertThat(Arrays.stream(LinkStudentView.class.getRecordComponents()).map(c -> c.getName()).toList())
				.containsExactly("url", "title", "note");
		// and they hold the url and the title as stored and the note "Use it daily.", no note and no note
		var first = (LinkStudentView) views.get(0);
		var second = (LinkStudentView) views.get(1);
		var third = (LinkStudentView) views.get(2);
		assertThat(first.url()).isEqualTo("https://example.com/a");
		assertThat(first.title()).isEqualTo("Dictionary");
		assertThat(first.note()).isEqualTo("Use it daily.");
		assertThat(second.url()).isEqualTo("https://пример.рф");
		assertThat(second.title()).isEqualTo("Словарь");
		assertThat(second.note()).isNull();
		assertThat(third.url()).isEqualTo("http://example.com");
		assertThat(third.title()).isEqualTo("Reading");
		assertThat(third.note()).isNull();
	}

	@Test
	@DisplayName("[item-link/R1-S9] The serialised student view has exactly the allowed keys, in English and Russian")
	void theSerialisedStudentViewHasExactlyTheAllowedKeys() {
		// given the link type and an English and a Russian payload
		var english = new LinkPayload("https://example.com/a?b=1", "Dictionary", "Use it daily.");
		var russian = new LinkPayload("https://пример.рф/ёлка", "Словарь «ё»", null);

		// when each payload's student view is serialised to JSON with the application's JSON mapper
		String englishJson = mapper.writeValueAsString(type.studentView(english));
		String russianJson = mapper.writeValueAsString(type.studentView(russian));

		// then the English JSON has exactly the keys url, title and note, in this order, with the sent values
		JsonNode englishTree = mapper.readTree(englishJson);
		assertThat(englishTree.propertyNames()).containsExactly("url", "title", "note");
		assertThat(englishTree.get("url").asString()).isEqualTo("https://example.com/a?b=1");
		assertThat(englishTree.get("title").asString()).isEqualTo("Dictionary");
		assertThat(englishTree.get("note").asString()).isEqualTo("Use it daily.");
		// and the Russian JSON has exactly url and title, with no note key and no null value anywhere
		JsonNode russianTree = mapper.readTree(russianJson);
		assertThat(russianTree.propertyNames()).containsExactly("url", "title");
		assertThat(russianTree.get("url").asString()).isEqualTo("https://пример.рф/ёлка");
		assertThat(russianTree.get("title").asString()).isEqualTo("Словарь «ё»");
		assertThat(russianJson).doesNotContain("null");
	}

	@Test
	@DisplayName("[item-link/R1-S10] The student view of corrupt data throws without echoing stored values")
	void theStudentViewOfCorruptDataThrows() {
		// given payload records built directly: a null payload, a null url and a null title
		LinkPayload nullPayload = null;
		var nullUrl = new LinkPayload(null, "Secret-title-777", "Secret-note-888");
		var nullTitle = new LinkPayload("https://secret-777.example.com", null, "Secret-note-888");

		// when studentView is called with each payload, then each call throws IllegalStateException
		// and no message contains a stored value
		for (LinkPayload payload : Arrays.asList(nullPayload, nullUrl, nullTitle)) {
			assertThatThrownBy(() -> type.studentView(payload))
					.isExactlyInstanceOf(IllegalStateException.class)
					.message()
					.satisfiesAnyOf(
							message -> assertThat(message).isNull(),
							message -> assertThat(message).doesNotContain("777", "888"));
		}
	}
}
