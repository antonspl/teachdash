package com.teachdash.items.api;

import static com.teachdash.support.EchoCheck.assertAbsent;
import static com.teachdash.items.support.EmbedPayloads.EMOJI;
import static com.teachdash.items.support.EmbedPayloads.HEX_ID;
import static com.teachdash.items.support.EmbedPayloads.VALID_URL;
import static com.teachdash.items.support.EmbedPayloads.json;
import static com.teachdash.items.support.EmbedPayloads.payload;
import static com.teachdash.items.support.EmbedPayloads.replacing;
import static com.teachdash.items.support.EmbedPayloads.urlOfLength;
import static com.teachdash.items.support.EmbedPayloads.withExtra;
import static com.teachdash.items.support.EmbedPayloads.withTitle;
import static com.teachdash.items.support.EmbedPayloads.withUrl;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;

/** item-embed R2. */
class EmbedPayloadTest extends ItemApiTest {

	private static final String LEARNINGAPPS_PREFIX = "https://learningapps.org/watch?app=abcd&x=";

	private static final String WORDWALL_PREFIX = "https://wordwall.net/embed/" + HEX_ID + "?themeId=";

	private Response add(Setup setup, Object payload) {
		return setup.client().post(setup.items(), body("embed", payload));
	}

	private Response addRaw(Setup setup, String payloadJson) {
		return setup.client().post(setup.items(), rawBody("embed", payloadJson));
	}

	private List<Response> addUrls(Setup setup, String... urls) {
		List<Response> responses = new ArrayList<>();
		for (String url : urls) {
			responses.add(add(setup, withUrl(url)));
		}
		return responses;
	}

	private void assertCreated(Response response, Object sent) {
		response.then().statusCode(201).body("payload", equalTo(sent));
		assertStoredPayload(UUID.fromString(response.path("id")), json(sent));
	}

	private static void assertSingleError(Response response, String field, String code) {
		expectValidation(response, error(field, code));
		response.then().body(not(containsString("rejectedValue")));
	}

	private void assertAllRejectedAsInvalidUrl(Setup setup, String[] urls) {
		var responses = addUrls(setup, urls);
		assertEquals(urls.length, responses.size());
		for (Response response : responses) {
			assertSingleError(response, "payload.url", "INVALID_FORMAT");
		}
		assertEquals(0, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-embed/R2-S1] A payload at every limit is accepted in both languages")
	void aPayloadAtEveryLimitIsAccepted() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with the url and the title at their limits in English, Russian and emoji
		var english = payload(urlOfLength(LEARNINGAPPS_PREFIX, 2000, "a"), "a".repeat(200));
		var russian = payload(urlOfLength(WORDWALL_PREFIX, 2000, "я"), "Я".repeat(200));
		var emoji = payload(urlOfLength(WORDWALL_PREFIX, 2000, EMOJI), EMOJI.repeat(100));
		var responses = List.of(add(setup, english), add(setup, russian), add(setup, emoji));

		// then all three responses are 201 with the payload exactly as sent, and the stored payloads equal the sent ones
		assertEquals(2000, english.get("url").toString().length());
		assertEquals(2000, russian.get("url").toString().length());
		assertEquals(2000, emoji.get("url").toString().length());
		assertCreated(responses.get(0), english);
		assertCreated(responses.get(1), russian);
		assertCreated(responses.get(2), emoji);
	}

	@Test
	@DisplayName("[item-embed/R2-S2] A missing or blank url is required")
	void aMissingOrBlankUrlIsRequired() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with the title "Ok" and the url missing, null, "", blank, whitespace and 2001 spaces
		Map<String, Object> missing = new LinkedHashMap<>();
		missing.put("title", "Ok");
		Map<String, Object> nullUrl = new LinkedHashMap<>();
		nullUrl.put("url", null);
		nullUrl.put("title", "Ok");
		List<Response> responses = new ArrayList<>();
		responses.add(add(setup, missing));
		responses.add(add(setup, nullUrl));
		responses.addAll(addUrls(setup, "", "   ", "\n\t  ", " ".repeat(2001)));

		// then all six responses are 400 with payload.url REQUIRED only
		assertEquals(6, responses.size());
		for (Response response : responses) {
			assertSingleError(response, "payload.url", "REQUIRED");
		}
		// and the part has no item
		assertEquals(0, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-embed/R2-S3] A url over 2000 characters is too long")
	void aUrlOver2000CharactersIsTooLong() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with a long LearningApps url, a long emoji url, a long url with a space and a long Google url
		var responses = addUrls(setup,
				urlOfLength(LEARNINGAPPS_PREFIX, 2001, "a"),
				urlOfLength(LEARNINGAPPS_PREFIX, 2002, EMOJI),
				urlOfLength("https://wordwall.net/embed/" + HEX_ID + "?x=", 2000, "a") + " ",
				urlOfLength("https://docs.google.com/", 2001, "a"));

		// then all four responses are 400 with payload.url TOO_LONG
		assertEquals(4, responses.size());
		for (Response response : responses) {
			assertSingleError(response, "payload.url", "TOO_LONG");
		}
		// and no body contains the sent text
		for (Response response : responses) {
			assertAbsent(response, "aaaaaaaaaa", EMOJI.repeat(5));
		}
		// and the part has no item
		assertEquals(0, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-embed/R2-S4] Every accepted url form is accepted, in any scheme and host case, with other parameters and a fragment")
	void everyAcceptedUrlFormIsAccepted() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with the sixteen urls of the scenario
		String[] urls = {
				"https://wordwall.net/embed/0123456789abcdef0123456789abcdef",
				"https://www.wordwall.net/embed/0123456789abcdef0123456789abcdef",
				"https://wordwall.net/embed/0123456789abcdef0123456789abcdef?themeId=1&templateId=5",
				"https://wordwall.net/ru/embed/0123456789abcdef0123456789abcdef",
				"https://www.wordwall.net/pt-br/embed/0123456789abcdef0123456789abcdef",
				"HTTPS://WWW.WORDWALL.NET/embed/0123456789abcdef0123456789abcdef#top",
				"https://learningapps.org/watch?app=pn9r7abc5",
				"https://www.learningapps.org/watch?app=12345",
				"https://learningapps.org/watch?app=abcd",
				"https://learningapps.org/watch?app=" + "a".repeat(32),
				"https://LearningApps.org/watch?app=1234#top",
				"https://learningapps.org/watch?app=1234#v=2",
				"https://learningapps.org/watch?app=1234&&x",
				"https://learningapps.org/watch?&app=1234",
				"https://learningapps.org/watch?app=1234&v=2",
				"https://learningapps.org/watch?x=1&app=1234" };
		assertEquals(16, urls.length);
		var responses = addUrls(setup, urls);

		// then all sixteen responses are 201 with the url exactly as sent
		for (int i = 0; i < urls.length; i++) {
			assertCreated(responses.get(i), withUrl(urls[i]));
		}
		// and the part has exactly sixteen items
		assertEquals(16, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-embed/R2-S5] A url that is not an allowed host is an invalid format, Google Drive, lookalikes and other providers included")
	void aUrlThatIsNotAnAllowedHostIsAnInvalidFormat() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with the twenty-three urls of the scenario
		String[] urls = {
				"https://docs.google.com/file/d/1AbCdEfGhIj/view",
				"https://drive.google.com/file/d/1AbCdEfGhIj/view",
				"https://drive.google.com/file/d/1AbCdEfGhIj/preview",
				"https://drive.google.com.evil.com/file/d/1AbCdEfGhIj/view",
				"https://evildrive.google.com/file/d/1AbCdEfGhIj/view",
				"https://wordwall.net.x.com/embed/0123456789abcdef0123456789abcdef",
				"https://notwordwall.net/embed/0123456789abcdef0123456789abcdef",
				"https://sub.wordwall.net/embed/0123456789abcdef0123456789abcdef",
				"https://learningapps.org.x.com/watch?app=1234",
				"https://xlearningapps.org/watch?app=1234",
				"https://de.learningapps.org/watch?app=1234",
				"https://miro.com/app/embed/uXjVabc=/",
				"https://docs.google.com/presentation/d/1AbCdEfGhIj/embed",
				"https://www.youtube.com/embed/dQw4w9WgXcQ",
				"https://padlet.com/teacher/board",
				"https://www.canva.com/design/DAF1AbCdEfG/view",
				"https://disk.yandex.ru/i/AbCdEfGhIj",
				"https://quizlet.com/123456/cards",
				"https://view.genial.ly/1AbCdEfGhIj",
				"https://wordw\u0430ll.net/embed/0123456789abcdef0123456789abcdef",
				"https://wordwall.net./embed/0123456789abcdef0123456789abcdef",
				"https://learningapps.org./watch?app=1234",
				"https:///embed/0123456789abcdef0123456789abcdef" };
		assertEquals(23, urls.length);
		var responses = addUrls(setup, urls);

		// then all twenty-three responses are 400 with payload.url INVALID_FORMAT
		for (Response response : responses) {
			assertSingleError(response, "payload.url", "INVALID_FORMAT");
		}
		// and no body contains the sent url
		for (int i = 0; i < urls.length; i++) {
			responses.get(i).then().body(not(containsString(urls[i])));
		}
		// and the part has no item
		assertEquals(0, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-embed/R2-S6] A url with a bad scheme, userinfo, port, whitespace, control or format character is an invalid format")
	void aUrlWithABadSchemeOrCharacterIsAnInvalidFormat() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with the thirteen urls of the scenario
		String[] urls = {
				"javascript:alert(1)",
				"ftp://wordwall.net/embed/0123456789abcdef0123456789abcdef",
				"//wordwall.net/embed/0123456789abcdef0123456789abcdef",
				"wordwall.net/embed/0123456789abcdef0123456789abcdef",
				"https://user@wordwall.net/embed/0123456789abcdef0123456789abcdef",
				"https://wordwall.net:443/embed/0123456789abcdef0123456789abcdef",
				"https://wordwall.net:0/embed/0123456789abcdef0123456789abcdef",
				" https://learningapps.org/watch?app=1234",
				"https://learningapps.org/watch?app=1234 ",
				"https://learningapps.org/watch?app=1234\n",
				"https://wordwall.net\\embed/0123456789abcdef0123456789abcdef",
				"https://learningapps.org/watch?app=1234&x=a\u200b",
				"htt\u017fs://learningapps.org/watch?app=1234" };
		assertEquals(13, urls.length);
		var responses = addUrls(setup, urls);

		// then all thirteen responses are 400 with payload.url INVALID_FORMAT
		for (Response response : responses) {
			assertSingleError(response, "payload.url", "INVALID_FORMAT");
		}
		// and no body contains "javascript"
		for (Response response : responses) {
			response.then().body(not(containsString("javascript")));
		}
		// and the part has no item
		assertEquals(0, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-embed/R2-S7] A Wordwall url with a wrong path, language segment or id is an invalid format, the share link included")
	void aBadWordwallUrlIsAnInvalidFormat() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with the nineteen urls of the scenario
		String[] urls = {
				"https://wordwall.net/",
				"https://wordwall.net/embed",
				"https://wordwall.net/embed/",
				"https://wordwall.net/resource/12345/my-quiz",
				"https://wordwall.net/resource/12345",
				"https://wordwall.net/play/12345/my-quiz",
				"https://wordwall.net/embed/12345",
				"https://wordwall.net/embed/0123456789abcdef0123456789abcde",
				"https://wordwall.net/embed/0123456789abcdef0123456789abcdef0",
				"https://wordwall.net/embed/0123456789ABCDEF0123456789ABCDEF",
				"https://wordwall.net/embed/0123456789abcdef0123456789abcdeg",
				"https://wordwall.net/embed/0123456789abcdef0123456789abcdef/",
				"https://wordwall.net/embed/0123456789abcdef0123456789abcdef/extra",
				"https://wordwall.net/Embed/0123456789abcdef0123456789abcdef",
				"https://wordwall.net/EMBED/0123456789abcdef0123456789abcdef",
				"https://wordwall.net/RU/embed/0123456789abcdef0123456789abcdef",
				"https://wordwall.net/rus/embed/0123456789abcdef0123456789abcdef",
				"https://wordwall.net/ru/en/embed/0123456789abcdef0123456789abcdef",
				"https://wordwall.net//embed/0123456789abcdef0123456789abcdef" };
		assertEquals(19, urls.length);

		// then all nineteen responses are 400 with payload.url INVALID_FORMAT and the part has no item
		assertAllRejectedAsInvalidUrl(setup, urls);
	}

	@Test
	@DisplayName("[item-embed/R2-S8] A LearningApps url with a wrong path, query or id is an invalid format, the `v` share link included")
	void aBadLearningAppsUrlIsAnInvalidFormat() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with the twenty-six urls of the scenario
		String[] urls = {
				"https://learningapps.org/",
				"https://learningapps.org/watch",
				"https://learningapps.org/watch?x=1",
				"https://learningapps.org/watch?app=",
				"https://learningapps.org/watch?app=abc",
				"https://learningapps.org/watch?app=1234&app=5678",
				"https://learningapps.org/watch?app=1234&app=1234",
				"https://learningapps.org/watch?v=1234",
				"https://learningapps.org/watch?v=pn9r7abc5",
				"https://learningapps.org/watch?v=",
				"https://learningapps.org/watch?app=" + "a".repeat(33),
				"https://learningapps.org/watch?app=ab_c1",
				"https://learningapps.org/watch?app=%61bcd",
				"https://learningapps.org/watch?app=абвг",
				"https://learningapps.org/watch?%61pp=1234",
				"https://learningapps.org/watch?APP=1234",
				"https://learningapps.org/watch?app=1234&app",
				"https://learningapps.org/watch?app=1234&app=",
				"https://learningapps.org/watch?app",
				"https://learningapps.org/watch?app=1234;x=1",
				"https://learningapps.org/watch/?app=1234",
				"https://learningapps.org/watch/1234",
				"https://learningapps.org/display?app=1234",
				"https://learningapps.org/Watch?app=1234",
				"https://learningapps.org/watch#?app=1234",
				"https://learningapps.org/watch?app=1234/" };
		assertEquals(26, urls.length);

		// then all twenty-six responses are 400 with payload.url INVALID_FORMAT and the part has no item
		assertAllRejectedAsInvalidUrl(setup, urls);
	}

	@Test
	@DisplayName("[item-embed/R2-S9] A missing or blank title is required before the length is checked, a title over 200 characters is too long")
	void aBlankTitleIsRequired() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with a valid url and the nine titles of the scenario
		Map<String, Object> missing = new LinkedHashMap<>();
		missing.put("url", VALID_URL);
		Map<String, Object> nullTitle = new LinkedHashMap<>();
		nullTitle.put("url", VALID_URL);
		nullTitle.put("title", null);
		List<Response> required = new ArrayList<>();
		required.add(add(setup, missing));
		required.add(add(setup, nullTitle));
		for (String title : List.of("", "   ", "\t", " ".repeat(201))) {
			required.add(add(setup, withTitle(title)));
		}
		List<Response> tooLong = List.of(
				add(setup, withTitle("Я".repeat(201))),
				add(setup, withTitle(EMOJI.repeat(101))));
		var noBreak = add(setup, withTitle("\u00a0"));
		// and with the title "   " together with the url "https://miro.com/1"
		var combined = add(setup, payload("https://miro.com/1", "   "));

		// then the first six responses are 400 with payload.title REQUIRED
		assertEquals(6, required.size());
		for (Response response : required) {
			assertSingleError(response, "payload.title", "REQUIRED");
		}
		// and the next two are 400 with payload.title TOO_LONG
		for (Response response : tooLong) {
			assertSingleError(response, "payload.title", "TOO_LONG");
			response.then().body(not(containsString("ЯЯЯЯЯЯЯЯЯЯ"))).body(not(containsString(EMOJI.repeat(5))));
		}
		// and the no-break space is 201 with the title exactly as sent
		assertCreated(noBreak, withTitle("\u00a0"));
		// and the last response has the errors payload.title REQUIRED and payload.url INVALID_FORMAT
		expectValidation(combined, error("payload.title", "REQUIRED"), error("payload.url", "INVALID_FORMAT"));
		combined.then().body(not(containsString("miro")));
		// and the part has exactly one item
		assertEquals(1, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-embed/R2-S10] A wrong JSON type is an invalid type")
	void aWrongJsonTypeIsAnInvalidType() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with a valid payload changed in one field to a number, a list or a boolean
		var urlNumber = add(setup, replacing("url", 5));
		var urlList = add(setup, replacing("url", List.of(VALID_URL)));
		var urlBoolean = add(setup, replacing("url", true));
		var titleNumber = add(setup, replacing("title", 5));
		var titleList = add(setup, replacing("title", List.of("Привет")));

		// then the first three responses are 400 with payload.url INVALID_TYPE
		for (Response response : List.of(urlNumber, urlList, urlBoolean)) {
			assertSingleError(response, "payload.url", "INVALID_TYPE");
		}
		// and the last two with payload.title INVALID_TYPE
		for (Response response : List.of(titleNumber, titleList)) {
			assertSingleError(response, "payload.title", "INVALID_TYPE");
		}
		// and no body contains "Привет"
		titleList.then().body(not(containsString("Привет")));
		// and the part has no item
		assertEquals(0, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-embed/R2-S11] An unknown property is rejected and stops further checks")
	void anUnknownPropertyIsRejected() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with a valid payload plus "provider", plus "embedId", and with an invalid payload plus "provider"
		var provider = add(setup, withExtra("provider", "wordwall"));
		var embedId = add(setup, withExtra("embedId", "pn9r7abc5"));
		var invalid = addRaw(setup, "{\"url\": \"ftp://x\", \"title\": \"\", \"provider\": \"wordwall\"}");

		// then all three responses are 400 with payload UNKNOWN_FIELD only
		for (Response response : List.of(provider, embedId, invalid)) {
			assertSingleError(response, "payload", "UNKNOWN_FIELD");
		}
		// and the property name is not echoed
		provider.then().body(not(containsString("provider")));
		embedId.then().body(not(containsString("embedId")));
		invalid.then().body(not(containsString("provider")));
		// and the part has no item
		assertEquals(0, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-embed/R2-S12] Errors come one per field and sorted by field")
	void errorsComeOnePerFieldAndSorted() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds the four payloads of the scenario
		var first = add(setup, payload("javascript:x", "  "));
		var second = add(setup, payload(urlOfLength(LEARNINGAPPS_PREFIX, 2000, "a") + " ", "Я".repeat(201)));
		var third = add(setup, payload("   ", "Ok"));
		var fourth = add(setup, payload("https://miro.com/1", " ".repeat(201)));

		// then the errors are exactly as the scenario lists, one per field
		expectValidation(first, error("payload.title", "REQUIRED"), error("payload.url", "INVALID_FORMAT"));
		expectValidation(second, error("payload.title", "TOO_LONG"), error("payload.url", "TOO_LONG"));
		expectValidation(third, error("payload.url", "REQUIRED"));
		expectValidation(fourth, error("payload.title", "REQUIRED"), error("payload.url", "INVALID_FORMAT"));
		// and the part has no item
		assertEquals(0, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-embed/R2-S13] A NUL character or a lone surrogate in a field is rejected as payload")
	void aNulOrALoneSurrogateIsRejected() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with the JSON escapes \u0000 in the url and \ud800 in the title
		var url = addRaw(setup, "{\"url\": \"https://learningapps.org/watch?app=ab\\u0000\", \"title\": \"Ok\"}");
		var title = addRaw(setup, "{\"url\": \"" + VALID_URL + "\", \"title\": \"a\\ud800b\"}");

		// then both responses are 400 with payload INVALID_FORMAT
		for (Response response : List.of(url, title)) {
			assertSingleError(response, "payload", "INVALID_FORMAT");
		}
		// and no body contains the rejected value
		url.then().body(not(containsString("app=ab"))).body(not(containsString("\\u0000")));
		title.then().body(not(containsString("ud800")));
		// and the part has no item
		assertEquals(0, countItems(setup.part()));
	}
}
