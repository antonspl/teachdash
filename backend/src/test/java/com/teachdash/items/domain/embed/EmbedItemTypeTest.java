package com.teachdash.items.domain.embed;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.json.JsonTest;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** item-embed R1, student view. */
@JsonTest
class EmbedItemTypeTest {

	private static final String HEX = "0123456789abcdef0123456789abcdef";

	@Autowired
	private JsonMapper mapper;

	private final EmbedItemType type = new EmbedItemType();

	private EmbedStudentView view(String url, String title) {
		Object view = type.studentView(new EmbedPayload(url, title));
		assertThat(view).isInstanceOf(EmbedStudentView.class);
		return (EmbedStudentView) view;
	}

	@Test
	@DisplayName("[item-embed/R1-S8] The student view carries the provider and the embed id for every provider and url form, never the url")
	void theStudentViewCarriesTheProviderAndTheEmbedId() {
		// given the embed type and the six payloads of the scenario
		String[] urls = {
				"https://wordwall.net/embed/" + HEX + "?themeId=1",
				"https://www.wordwall.net/embed/" + HEX,
				"HTTPS://WORDWALL.NET/embed/" + HEX + "#x",
				"https://learningapps.org/watch?app=pn9r7abc5",
				"https://www.learningapps.org/watch?x=1&app=pn9r7abc5#v=2",
				"https://wordwall.net/ru/embed/" + HEX + "?themeId=1" };
		String[] titles = { "Board", "Board", "Board", "Board", "  Урок «Ё»  ", "Board" };
		String[] providers = { "wordwall", "wordwall", "wordwall", "learningapps", "learningapps", "wordwall" };
		String[] ids = { HEX, HEX, HEX, "pn9r7abc5", "pn9r7abc5", HEX };

		// when studentView is called with each payload
		List<EmbedStudentView> views = new ArrayList<>();
		for (int i = 0; i < urls.length; i++) {
			views.add(view(urls[i], titles[i]));
		}

		// then each view is an instance of the allowlist record with exactly these components in this order
		assertThat(Arrays.stream(EmbedStudentView.class.getRecordComponents()).map(c -> c.getName()).toList())
				.containsExactly("provider", "embedId", "title");
		// and the provider, the embed id and the title are as the scenario lists
		for (int i = 0; i < urls.length; i++) {
			assertThat(views.get(i).provider()).as(urls[i]).isEqualTo(providers[i]);
			assertThat(views.get(i).embedId()).as(urls[i]).isEqualTo(ids[i]);
			assertThat(views.get(i).title()).as(urls[i]).isEqualTo(titles[i]);
		}
		// and no component holds the url
		for (int i = 0; i < urls.length; i++) {
			var shown = views.get(i);
			assertThat(List.of(shown.provider(), shown.embedId(), shown.title())).as(urls[i]).doesNotContain(urls[i]);
		}
	}

	@Test
	@DisplayName("[item-embed/R1-S9] The serialised student view has exactly the allowed keys, in English and Russian")
	void theSerialisedStudentViewHasExactlyTheAllowedKeys() {
		// given the embed type and an English and a Russian payload
		var english = new EmbedPayload("https://wordwall.net/embed/" + HEX + "?themeId=1", "Past simple");
		var russian = new EmbedPayload("https://learningapps.org/watch?app=pn9r7abc5", "Падежи");

		// when each payload's student view is serialised to JSON with the application's JSON mapper
		String englishJson = mapper.writeValueAsString(type.studentView(english));
		String russianJson = mapper.writeValueAsString(type.studentView(russian));

		// then each JSON has exactly the keys provider, embedId and title, in this order, with the values of the scenario
		JsonNode englishTree = mapper.readTree(englishJson);
		assertThat(englishTree.propertyNames()).containsExactly("provider", "embedId", "title");
		assertThat(englishTree.get("provider").asString()).isEqualTo("wordwall");
		assertThat(englishTree.get("embedId").asString()).isEqualTo(HEX);
		assertThat(englishTree.get("title").asString()).isEqualTo("Past simple");
		JsonNode russianTree = mapper.readTree(russianJson);
		assertThat(russianTree.propertyNames()).containsExactly("provider", "embedId", "title");
		assertThat(russianTree.get("provider").asString()).isEqualTo("learningapps");
		assertThat(russianTree.get("embedId").asString()).isEqualTo("pn9r7abc5");
		assertThat(russianTree.get("title").asString()).isEqualTo("Падежи");
		// and there is no null value, and neither JSON contains the url parts
		for (String json : List.of(englishJson, russianJson)) {
			assertThat(json).doesNotContain("null", "wordwall.net", "learningapps.org", "themeId", "watch");
		}
	}

	@Test
	@DisplayName("[item-embed/R1-S10] The student view of corrupt data throws one fixed message without echoing stored values")
	void theStudentViewOfCorruptDataThrows() {
		// given payload records built directly, as the seven cases (a) to (g) of the scenario
		List<EmbedPayload> corrupt = Arrays.asList(
				null,
				new EmbedPayload(null, "Secret-title-777"),
				new EmbedPayload("https://wordwall.net/embed/" + HEX, null),
				new EmbedPayload("https://secret-333.example.com/embed/" + HEX, "Secret-title-444"),
				new EmbedPayload("https://wordwall.net/embed/Secret-id-555", "Ok"),
				new EmbedPayload("https://wordwall.net/embed/" + HEX + "?si=a b", "Ok"),
				new EmbedPayload("https://learningapps.org/watch?app=abcd&si=a\n", "Ok"));

		// when studentView is called with each payload
		Set<String> messages = new HashSet<>();
		for (EmbedPayload payload : corrupt) {
			try {
				type.studentView(payload);
				messages.add("no exception");
			}
			catch (IllegalStateException e) {
				// then each call throws IllegalStateException with no cause chained
				assertThat(e.getCause()).isNull();
				assertThat(e.getMessage()).isNotNull().doesNotContain("Secret", "777", "333", "444", "555");
				messages.add(e.getMessage());
			}
			catch (RuntimeException e) {
				messages.add(e.getClass().getName());
			}
		}

		// and the message is the same one fixed string in all seven cases
		assertThat(messages).hasSize(1);
		assertThat(messages).doesNotContain("no exception");
		assertThat(messages.iterator().next()).doesNotContain("Exception");
	}
}
