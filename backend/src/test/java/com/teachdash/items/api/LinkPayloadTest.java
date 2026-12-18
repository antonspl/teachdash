package com.teachdash.items.api;

import static com.teachdash.support.EchoCheck.assertAbsent;
import static com.teachdash.items.support.LinkPayloads.EMOJI;
import static com.teachdash.items.support.LinkPayloads.json;
import static com.teachdash.items.support.LinkPayloads.payload;
import static com.teachdash.items.support.LinkPayloads.replacing;
import static com.teachdash.items.support.LinkPayloads.urlOfLength;
import static com.teachdash.items.support.LinkPayloads.withExtra;
import static com.teachdash.items.support.LinkPayloads.withNote;
import static com.teachdash.items.support.LinkPayloads.withTitle;
import static com.teachdash.items.support.LinkPayloads.withUrl;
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

/** item-link R2. */
class LinkPayloadTest extends ItemApiTest {

	private Response add(Setup setup, Object payload) {
		return setup.client().post(setup.items(), body("link", payload));
	}

	private Response addRaw(Setup setup, String payloadJson) {
		return setup.client().post(setup.items(), rawBody("link", payloadJson));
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

	/** A payload JSON with a valid url and title and the given extra member. */
	private static String validWith(String... members) {
		StringBuilder json = new StringBuilder("{\"url\": \"https://example.com\", \"title\": \"Ok\"");
		for (String member : members) {
			json.append(", ").append(member);
		}
		return json.append('}').toString();
	}

	@Test
	@DisplayName("[item-link/R2-S1] A payload at every limit is accepted in both languages")
	void aPayloadAtEveryLimitIsAccepted() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with the url, title and note at their limits in English, Russian and emoji
		var english = payload(urlOfLength(2000, "a"), "a".repeat(200), "a".repeat(1000));
		var russian = payload("https://пример.рф/" + "я".repeat(1982), "Я".repeat(200), "Я".repeat(1000));
		var emoji = payload(urlOfLength(2000, EMOJI), EMOJI.repeat(100), EMOJI.repeat(500));
		var responses = List.of(add(setup, english), add(setup, russian), add(setup, emoji));

		// then all three responses are 201 with the payload exactly as sent, and the stored payloads equal the sent ones
		assertCreated(responses.get(0), english);
		assertCreated(responses.get(1), russian);
		assertCreated(responses.get(2), emoji);
	}

	@Test
	@DisplayName("[item-link/R2-S2] A missing or blank url is required")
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
	@DisplayName("[item-link/R2-S3] A url over 2000 characters is too long")
	void aUrlOver2000CharactersIsTooLong() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with a url of 2001 characters, of 2002 UTF-16 units of emoji and of 2001 characters with a space
		var longAscii = urlOfLength(2001, "a");
		var longEmoji = urlOfLength(2002, EMOJI);
		var withSpace = urlOfLength(2000, "a") + " ";
		var responses = addUrls(setup, longAscii, longEmoji, withSpace);

		// then all three responses are 400 with payload.url TOO_LONG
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
	@DisplayName("[item-link/R2-S4] http and https urls are accepted, in any case, with any port, path, query or fragment")
	void httpAndHttpsUrlsAreAccepted() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with the fifteen urls of the scenario
		String[] urls = {
				"http://example.com", "https://example.com", "HTTP://EXAMPLE.COM", "HtTpS://example.com/a",
				"https://example.com?q=1", "https://example.com#top", "https://a_b.com", "https://localhost",
				"https://192.168.0.1:8080/x", "https://a.com:1", "https://a.com:65535/", "https://example.com/@user",
				"https://example.com/?email=a@b.com", "https://a.com?e=a@b.com", "https://a.com#x@y" };
		var responses = addUrls(setup, urls);

		// then all fifteen responses are 201 with the url exactly as sent
		assertEquals(15, responses.size());
		for (int i = 0; i < urls.length; i++) {
			assertCreated(responses.get(i), withUrl(urls[i]));
		}
		// and the part has exactly fifteen items
		assertEquals(15, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-link/R2-S5] Another scheme, or a url without \"//\", is an invalid format")
	void anotherSchemeIsAnInvalidFormat() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with the fifteen urls of the scenario
		String[] urls = {
				"javascript:alert(1)", "JAVASCRIPT:alert(1)", "data:text/html,hi", "ftp://example.com",
				"mailto:a@b.com", "file:///etc/passwd", "//example.com", "example.com", "www.example.com/a",
				"https:/example.com", "https:example.com", "httpx://example.com", "http//example.com",
				"https://evil.com\\.example.com", "http\u017f://example.com" };
		var responses = addUrls(setup, urls);

		// then all fifteen responses are 400 with payload.url INVALID_FORMAT
		assertEquals(15, responses.size());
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
	@DisplayName("[item-link/R2-S6] A missing host, an IPv6 literal, or a port that is not 1 to 65535 in ASCII digits without a leading zero, is an invalid format")
	void aBadHostOrPortIsAnInvalidFormat() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with the eighteen urls of the scenario
		var responses = addUrls(setup,
				"https://", "https:///p", "https://:80", "https://?q=1", "https://#top", "https://a.com:0",
				"https://a.com:70000", "https://a.com:65536", "https://a.com:", "https://a.com:80a",
				"https://a.com:-1", "https://a.com:00080", "https://a.com:000000", "https://a.com:\u0668\u0660",
				"https://a.com:80:90", "https://a.com:99999999999999999999", "https://[::1]/",
				"https://[2001:db8::1]:80");

		// then all eighteen responses are 400 with payload.url INVALID_FORMAT
		assertEquals(18, responses.size());
		for (Response response : responses) {
			assertSingleError(response, "payload.url", "INVALID_FORMAT");
		}
		// and the part has no item
		assertEquals(0, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-link/R2-S7] A url with userinfo is an invalid format")
	void aUrlWithUserinfoIsAnInvalidFormat() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with the five urls of the scenario
		var responses = addUrls(setup, "https://user@example.com", "https://user:pass@example.com/",
				"https://@example.com", "https://example.com@evil.com/", "https://a.com:80@b.com");

		// then all five responses are 400 with payload.url INVALID_FORMAT
		assertEquals(5, responses.size());
		for (Response response : responses) {
			assertSingleError(response, "payload.url", "INVALID_FORMAT");
		}
		// and no body contains "evil"
		for (Response response : responses) {
			response.then().body(not(containsString("evil")));
		}
		// and the part has no item
		assertEquals(0, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-link/R2-S8] A url with whitespace, a control or a format character is an invalid format and is never trimmed")
	void aUrlWithWhitespaceOrControlIsAnInvalidFormat() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with the fifteen urls of the scenario and then a url with an emoji
		var responses = addUrls(setup,
				" https://example.com", "https://example.com ", "https://exa mple.com", "https://example.com/a b",
				"https://example.com\n", "https://example.com/\t", "https://example.com/\u0007",
				"https://example.com\u200b", "https://exam\u200bple.com", "https://example.com/\u00a0",
				"https://example.com/\u3000", "https://example.com/\u2028", "https://example.com/\ufeff",
				"https://example.com/\u0085", "https://example.com/\udb40\udc01");
		var emoji = add(setup, withUrl("https://example.com/" + EMOJI));

		// then the first fifteen responses are 400 with payload.url INVALID_FORMAT
		assertEquals(15, responses.size());
		for (Response response : responses) {
			assertSingleError(response, "payload.url", "INVALID_FORMAT");
		}
		// and the emoji url is 201 exactly as sent
		assertCreated(emoji, withUrl("https://example.com/" + EMOJI));
		// and the part has exactly one item
		assertEquals(1, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-link/R2-S9] A missing or blank title is required, over 200 characters is too long")
	void aMissingOrBlankTitleIsRequired() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with the url "https://example.com" and eight titles of the scenario
		Map<String, Object> missing = new LinkedHashMap<>();
		missing.put("url", "https://example.com");
		Map<String, Object> nullTitle = new LinkedHashMap<>();
		nullTitle.put("url", "https://example.com");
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

		// then the first six responses are 400 with payload.title REQUIRED
		assertEquals(6, required.size());
		for (Response response : required) {
			assertSingleError(response, "payload.title", "REQUIRED");
		}
		// and the last two are 400 with payload.title TOO_LONG
		for (Response response : tooLong) {
			assertSingleError(response, "payload.title", "TOO_LONG");
			response.then().body(not(containsString("ЯЯЯЯЯЯЯЯЯЯ"))).body(not(containsString(EMOJI.repeat(5))));
		}
		// and the part has no item
		assertEquals(0, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-link/R2-S10] A present blank note is required before the length is checked, a note over 1000 characters is too long")
	void aBlankNoteIsRequired() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with a valid url and title and the seven notes of the scenario
		List<Response> required = new ArrayList<>();
		for (String note : List.of("", "   ", "\n\t", " ".repeat(1001))) {
			required.add(add(setup, withNote(note)));
		}
		List<Response> tooLong = List.of(
				add(setup, withNote("Я".repeat(1001))),
				add(setup, withNote(EMOJI.repeat(501))));
		var noBreak = add(setup, withNote("\u00a0"));
		// and with the note "   " together with the url "ftp://x"
		var combined = add(setup, payload("ftp://x", "Ok", "   "));

		// then the first four responses are 400 with payload.note REQUIRED
		for (Response response : required) {
			assertSingleError(response, "payload.note", "REQUIRED");
		}
		// and the next two are 400 with payload.note TOO_LONG
		for (Response response : tooLong) {
			assertSingleError(response, "payload.note", "TOO_LONG");
		}
		// and the no-break space is 201 with the note exactly as sent
		assertCreated(noBreak, withNote("\u00a0"));
		// and the last response has the errors payload.note REQUIRED and payload.url INVALID_FORMAT
		expectValidation(combined, error("payload.note", "REQUIRED"), error("payload.url", "INVALID_FORMAT"));
		// and the part has exactly one item
		assertEquals(1, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-link/R2-S11] A wrong JSON type is an invalid type")
	void aWrongJsonTypeIsAnInvalidType() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with a valid payload changed in one field to a number, a list or a boolean
		var urlNumber = add(setup, replacing("url", 5));
		var urlList = add(setup, replacing("url", List.of("https://example.com")));
		var urlBoolean = add(setup, replacing("url", true));
		var titleNumber = add(setup, replacing("title", 5));
		var titleList = add(setup, replacing("title", List.of("Привет")));
		var noteNumber = add(setup, replacing("note", 5));
		var noteList = add(setup, replacing("note", List.of("Привет")));

		// then the first three responses are 400 with payload.url INVALID_TYPE
		for (Response response : List.of(urlNumber, urlList, urlBoolean)) {
			assertSingleError(response, "payload.url", "INVALID_TYPE");
		}
		// and the next two with payload.title INVALID_TYPE
		for (Response response : List.of(titleNumber, titleList)) {
			assertSingleError(response, "payload.title", "INVALID_TYPE");
		}
		// and the last two with payload.note INVALID_TYPE
		for (Response response : List.of(noteNumber, noteList)) {
			assertSingleError(response, "payload.note", "INVALID_TYPE");
		}
		// and no body contains "Привет"
		for (Response response : List.of(titleList, noteList)) {
			response.then().body(not(containsString("Привет")));
		}
		// and the part has no item
		assertEquals(0, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-link/R2-S12] An unknown property is rejected and stops further checks")
	void anUnknownPropertyIsRejected() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with a valid payload plus "preview", plus "answer", and with an invalid payload plus "href"
		var preview = add(setup, withExtra("preview", true));
		var answer = add(setup, withExtra("answer", "x"));
		var invalid = addRaw(setup, "{\"url\": \"ftp://x\", \"title\": \"\", \"href\": \"https://example.com\"}");

		// then all three responses are 400 with payload UNKNOWN_FIELD only
		for (Response response : List.of(preview, answer, invalid)) {
			assertSingleError(response, "payload", "UNKNOWN_FIELD");
		}
		// and the property name is not echoed
		preview.then().body(not(containsString("preview")));
		answer.then().body(not(containsString("answer")));
		invalid.then().body(not(containsString("href")));
		// and the part has no item
		assertEquals(0, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-link/R2-S13] Errors come one per field and sorted by field")
	void errorsComeOnePerFieldAndSorted() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with a bad url and a blank title, with every field too long, and with a blank url
		var first = add(setup, payload("javascript:x", "  "));
		var second = add(setup, payload(urlOfLength(2000, "a") + " ", "Я".repeat(201), "я".repeat(1001)));
		var third = add(setup, payload("   ", "Ok"));

		// then the errors are exactly as the scenario lists, one per field
		expectValidation(first, error("payload.title", "REQUIRED"), error("payload.url", "INVALID_FORMAT"));
		expectValidation(second, error("payload.note", "TOO_LONG"), error("payload.title", "TOO_LONG"),
				error("payload.url", "TOO_LONG"));
		expectValidation(third, error("payload.url", "REQUIRED"));
		// and the part has no item
		assertEquals(0, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-link/R2-S14] A NUL character or a lone surrogate in a field is rejected as payload")
	void aNulOrALoneSurrogateIsRejected() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with the JSON escapes \u0000 and \ud800 in the url, the title and the note
		var url = addRaw(setup, "{\"url\": \"https://exa\\u0000mple.com\", \"title\": \"Ok\"}");
		var title = addRaw(setup, "{\"url\": \"https://example.com\", \"title\": \"a\\u0000b\"}");
		var note = addRaw(setup, validWith("\"note\": \"a\\ud800b\""));

		// then all three responses are 400 with payload INVALID_FORMAT
		for (Response response : List.of(url, title, note)) {
			assertSingleError(response, "payload", "INVALID_FORMAT");
		}
		// and no body contains the rejected value
		url.then().body(not(containsString("exa\u0000mple"))).body(not(containsString("\\u0000")));
		title.then().body(not(containsString("a\u0000b"))).body(not(containsString("\\u0000")));
		note.then().body(not(containsString("ud800")));
		// and the part has no item
		assertEquals(0, countItems(setup.part()));
	}
}
