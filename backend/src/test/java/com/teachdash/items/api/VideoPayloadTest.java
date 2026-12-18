package com.teachdash.items.api;

import static com.teachdash.support.EchoCheck.assertAbsent;
import static com.teachdash.items.support.VideoPayloads.EMOJI;
import static com.teachdash.items.support.VideoPayloads.VALID_URL;
import static com.teachdash.items.support.VideoPayloads.json;
import static com.teachdash.items.support.VideoPayloads.payload;
import static com.teachdash.items.support.VideoPayloads.replacing;
import static com.teachdash.items.support.VideoPayloads.urlOfLength;
import static com.teachdash.items.support.VideoPayloads.withExtra;
import static com.teachdash.items.support.VideoPayloads.withTitle;
import static com.teachdash.items.support.VideoPayloads.withUrl;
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

/** item-video R2. */
class VideoPayloadTest extends ItemApiTest {

	private static final String WATCH_PREFIX = "https://www.youtube.com/watch?v=dQw4w9WgXcQ&si=";

	private static final String SHORT_PREFIX = "https://youtu.be/dQw4w9WgXcQ?si=";

	private Response add(Setup setup, Object payload) {
		return setup.client().post(setup.items(), body("video", payload));
	}

	private Response addRaw(Setup setup, String payloadJson) {
		return setup.client().post(setup.items(), rawBody("video", payloadJson));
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
	@DisplayName("[item-video/R2-S1] A payload at every limit is accepted in both languages")
	void aPayloadAtEveryLimitIsAccepted() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with the url and the title at their limits in English, Russian and emoji
		var english = payload(urlOfLength(WATCH_PREFIX, 2000, "a"), "a".repeat(200));
		var russian = payload(urlOfLength(SHORT_PREFIX, 2000, "я"), "Я".repeat(200));
		var emoji = payload(urlOfLength(SHORT_PREFIX, 2000, EMOJI), EMOJI.repeat(100));
		var responses = List.of(add(setup, english), add(setup, russian), add(setup, emoji));

		// then all three responses are 201 with the payload exactly as sent, and the stored payloads equal the sent ones
		assertCreated(responses.get(0), english);
		assertCreated(responses.get(1), russian);
		assertCreated(responses.get(2), emoji);
	}

	@Test
	@DisplayName("[item-video/R2-S2] A missing or blank url is required")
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
	@DisplayName("[item-video/R2-S3] A url over 2000 characters is too long")
	void aUrlOver2000CharactersIsTooLong() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with a long YouTube url, a long emoji url, a long url with a space and a long Vimeo url
		var responses = addUrls(setup,
				urlOfLength(WATCH_PREFIX, 2001, "a"),
				urlOfLength(SHORT_PREFIX, 2002, EMOJI),
				urlOfLength(SHORT_PREFIX, 2000, "a") + " ",
				urlOfLength("https://vimeo.com/", 2001, "a"));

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
	@DisplayName("[item-video/R2-S4] Every YouTube url form is accepted, in any scheme and host case, with other parameters and a fragment")
	void everyYoutubeUrlFormIsAccepted() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with the fourteen urls of the scenario
		String[] urls = {
				"https://www.youtube.com/watch?v=dQw4w9WgXcQ", "https://youtube.com/watch?v=dQw4w9WgXcQ",
				"https://m.youtube.com/watch?v=dQw4w9WgXcQ", "http://www.youtube.com/watch?v=dQw4w9WgXcQ",
				"HTTPS://WWW.YOUTUBE.COM/watch?v=dQw4w9WgXcQ", "https://YouTu.be/dQw4w9WgXcQ",
				"https://youtu.be/dQw4w9WgXcQ?si=abc&t=30",
				"https://www.youtube.com/watch?feature=share&v=dQw4w9WgXcQ&si=x&list=PL1&index=2&pp=y",
				"https://www.youtube.com/watch?v=dQw4w9WgXcQ#comments", "https://www.youtube.com/shorts/aBc-_123XyZ",
				"https://www.youtube.com/embed/dQw4w9WgXcQ", "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
				"https://youtube-nocookie.com/embed/dQw4w9WgXcQ", "https://www.youtube.com/live/dQw4w9WgXcQ" };
		var responses = addUrls(setup, urls);

		// then all fourteen responses are 201 with the url exactly as sent
		assertEquals(14, urls.length);
		for (int i = 0; i < urls.length; i++) {
			assertCreated(responses.get(i), withUrl(urls[i]));
		}
		// and the part has exactly fourteen items
		assertEquals(14, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-video/R2-S5] A url that is not a YouTube host is an invalid format, lookalikes and other providers included")
	void aUrlThatIsNotAYoutubeHostIsAnInvalidFormat() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with the sixteen urls of the scenario
		String[] urls = {
				"https://music.youtube.com/watch?v=dQw4w9WgXcQ", "https://sub.youtube.com/watch?v=dQw4w9WgXcQ",
				"https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ", "https://notyoutube.com/watch?v=dQw4w9WgXcQ",
				"https://xyoutu.be/dQw4w9WgXcQ", "https://youtu.be.x.com/dQw4w9WgXcQ",
				"https://www.youtube-nocookıe.com/embed/dQw4w9WgXcQ", "https://www.youtube.co/watch?v=dQw4w9WgXcQ",
				"https://evil.com/youtube.com/watch?v=dQw4w9WgXcQ",
				"https://example.com/watch?v=dQw4w9WgXcQ?x=youtube.com", "https://vimeo.com/76979871",
				"https://player.vimeo.com/video/76979871",
				"https://rutube.ru/video/0123456789abcdef0123456789abcdef/", "https://vk.com/video-1_2",
				"https://vkvideo.ru/video-1_2", "https://www.dailymotion.com/video/x7tgad0" };
		assertEquals(16, urls.length);
		var responses = addUrls(setup, urls);

		// then all sixteen responses are 400 with payload.url INVALID_FORMAT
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
	@DisplayName("[item-video/R2-S6] The link url rules also apply to a video url")
	void theLinkUrlRulesAlsoApply() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with the eighteen urls of the scenario
		String[] urls = {
				"javascript:alert(1)", "ftp://youtu.be/dQw4w9WgXcQ", "//youtu.be/dQw4w9WgXcQ", "youtu.be/dQw4w9WgXcQ",
				"www.youtube.com/watch?v=dQw4w9WgXcQ", "https://youtube.com@evil.com/watch?v=dQw4w9WgXcQ",
				"https://user@www.youtube.com/watch?v=dQw4w9WgXcQ", "https://www.youtube.com:443/watch?v=dQw4w9WgXcQ",
				"https://youtu.be:80/dQw4w9WgXcQ", "https://www.youtube.com:0/watch?v=dQw4w9WgXcQ",
				" https://youtu.be/dQw4w9WgXcQ", "https://youtu.be/dQw4w9WgXcQ ", "https://youtu.be/dQw4w9WgXcQ\n",
				"https://www.youtube.com\\watch?v=dQw4w9WgXcQ", "https://youtu.be/dQw4w9WgXcQ​",
				"httſs://youtu.be/dQw4w9WgXcQ", "KTTPS://youtu.be/dQw4w9WgXcQ",
				"https://www.youtube.com/watch?v=dQw4w9WgXcQ&si=a​" };
		assertEquals(18, urls.length);
		var responses = addUrls(setup, urls);

		// then all eighteen responses are 400 with payload.url INVALID_FORMAT
		for (Response response : responses) {
			assertSingleError(response, "payload.url", "INVALID_FORMAT");
		}
		// and no body contains "evil" or "javascript"
		for (Response response : responses) {
			response.then().body(not(containsString("evil"))).body(not(containsString("javascript")));
		}
		// and the part has no item
		assertEquals(0, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-video/R2-S7] A video id that is not exactly 11 characters of letters, digits, \"_\" and \"-\" is an invalid format")
	void aBadVideoIdIsAnInvalidFormat() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with the fourteen urls of the scenario
		String[] urls = {
				"https://www.youtube.com/watch?v=", "https://www.youtube.com/watch?v=short",
				"https://www.youtube.com/watch?v=dQw4w9WgXc", "https://www.youtube.com/watch?v=dQw4w9WgXcQQ",
				"https://www.youtube.com/watch?v=dQw4w9WgXc!", "https://www.youtube.com/watch?v=dQw4w9WgXc%20",
				"https://www.youtube.com/watch?v=dQw4w9WgXcЯ", "https://www.youtube.com/watch?v=dQw4w9WgXcé",
				"https://youtu.be", "https://youtu.be/", "https://youtu.be/dQw4w9WgXc",
				"https://www.youtube.com/shorts/dQw4w9WgXcQQ", "https://www.youtube.com/embed/dQw4w9WgXc",
				"https://www.youtube.com/live/dQw4w9WgXc!" };
		assertEquals(14, urls.length);

		// then all fourteen responses are 400 with payload.url INVALID_FORMAT and the part has no item
		assertAllRejectedAsInvalidUrl(setup, urls);
	}

	@Test
	@DisplayName("[item-video/R2-S8] A YouTube url that is not a single video is an invalid format")
	void aUrlThatIsNotASingleVideoIsAnInvalidFormat() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with the twenty-six urls of the scenario
		String[] urls = {
				"https://www.youtube.com/", "https://www.youtube.com/watch",
				"https://www.youtube.com/watch?feature=share",
				"https://www.youtube.com/watch/dQw4w9WgXcQ", "https://www.youtube.com/v/dQw4w9WgXcQ",
				"https://www.youtube.com/playlist?list=PL1234567890", "https://www.youtube.com/channel/UC1234567890",
				"https://www.youtube.com/@teacher", "https://www.youtube.com/user/teacher",
				"https://www.youtube.com/embed/videoseries?list=PL1234567890",
				"https://www.youtube.com/embed/live_stream?channel=UC1234567890",
				"https://www.youtube.com/watch?v=videoseries", "https://www.youtube-nocookie.com/watch?v=dQw4w9WgXcQ",
				"https://youtu.be/watch?v=dQw4w9WgXcQ", "https://www.youtube.com/shorts/dQw4w9WgXcQ/",
				"https://www.youtube.com/embed/dQw4w9WgXcQ/", "https://www.youtube.com/watch/?v=dQw4w9WgXcQ",
				"https://www.youtube-nocookie.com/shorts/dQw4w9WgXcQ", "https://www.youtube.com/watch?v=&v=dQw4w9WgXcQ",
				"https://www.youtube.com/watch?x=1;v=dQw4w9WgXcQ", "https://www.youtube.com/watch?%76=dQw4w9WgXcQ",
				"https://www.youtube.com/embed/dQw4w9WgXcQ/extra", "https://www.youtube.com/shorts/dQw4w9WgXcQ/extra",
				"https://youtu.be/dQw4w9WgXcQ/extra", "https://www.youtube.com/watch?v=dQw4w9WgXcQ&v=jNQXAC9IVRw",
				"https://www.youtube.com/watch?v=dQw4w9WgXcQ&v=dQw4w9WgXcQ" };
		assertEquals(26, urls.length);

		// then all twenty-six responses are 400 with payload.url INVALID_FORMAT and the part has no item
		assertAllRejectedAsInvalidUrl(setup, urls);
	}

	@Test
	@DisplayName("[item-video/R2-S9] A present blank title is required before the length is checked, a title over 200 characters is too long")
	void aBlankTitleIsRequired() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with a valid url and the eight titles of the scenario
		List<Response> required = new ArrayList<>();
		for (String title : List.of("", "   ", "\t", " ".repeat(201))) {
			required.add(add(setup, withTitle(title)));
		}
		List<Response> tooLong = List.of(
				add(setup, withTitle("Я".repeat(201))),
				add(setup, withTitle(EMOJI.repeat(101))));
		var noBreak = add(setup, withTitle(" "));
		// and with the title "   " together with the url "https://vimeo.com/1"
		var combined = add(setup, payload("https://vimeo.com/1", "   "));

		// then the first four responses are 400 with payload.title REQUIRED
		assertEquals(4, required.size());
		for (Response response : required) {
			assertSingleError(response, "payload.title", "REQUIRED");
		}
		// and the next two are 400 with payload.title TOO_LONG
		for (Response response : tooLong) {
			assertSingleError(response, "payload.title", "TOO_LONG");
			response.then().body(not(containsString("ЯЯЯЯЯЯЯЯЯЯ"))).body(not(containsString(EMOJI.repeat(5))));
		}
		// and the no-break space is 201 with the title exactly as sent
		assertCreated(noBreak, withTitle(" "));
		// and the last response has the errors payload.title REQUIRED and payload.url INVALID_FORMAT
		expectValidation(combined, error("payload.title", "REQUIRED"), error("payload.url", "INVALID_FORMAT"));
		// and the part has exactly one item
		assertEquals(1, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-video/R2-S10] A wrong JSON type is an invalid type")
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
	@DisplayName("[item-video/R2-S11] An unknown property is rejected and stops further checks")
	void anUnknownPropertyIsRejected() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with a valid payload plus "provider", plus "answer", and with an invalid payload plus "videoId"
		var provider = add(setup, withExtra("provider", "youtube"));
		var answer = add(setup, withExtra("answer", "x"));
		var invalid = addRaw(setup, "{\"url\": \"ftp://x\", \"title\": \"\", \"videoId\": \"dQw4w9WgXcQ\"}");

		// then all three responses are 400 with payload UNKNOWN_FIELD only
		for (Response response : List.of(provider, answer, invalid)) {
			assertSingleError(response, "payload", "UNKNOWN_FIELD");
		}
		// and the property name is not echoed
		provider.then().body(not(containsString("provider")));
		answer.then().body(not(containsString("answer")));
		invalid.then().body(not(containsString("videoId")));
		// and the part has no item
		assertEquals(0, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-video/R2-S12] Errors come one per field and sorted by field")
	void errorsComeOnePerFieldAndSorted() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with a bad url and a blank title, too long fields, a blank url, and a Vimeo url with a blank long title
		var first = add(setup, payload("javascript:x", "  "));
		var second = add(setup, payload(urlOfLength(SHORT_PREFIX, 2000, "a") + " ", "Я".repeat(201)));
		var third = add(setup, payload("   ", null));
		var fourth = add(setup, payload("https://vimeo.com/1", " ".repeat(201)));

		// then the errors are exactly as the scenario lists, one per field
		expectValidation(first, error("payload.title", "REQUIRED"), error("payload.url", "INVALID_FORMAT"));
		expectValidation(second, error("payload.title", "TOO_LONG"), error("payload.url", "TOO_LONG"));
		expectValidation(third, error("payload.url", "REQUIRED"));
		expectValidation(fourth, error("payload.title", "REQUIRED"), error("payload.url", "INVALID_FORMAT"));
		// and the part has no item
		assertEquals(0, countItems(setup.part()));
	}

	@Test
	@DisplayName("[item-video/R2-S13] A NUL character or a lone surrogate in a field is rejected as payload")
	void aNulOrALoneSurrogateIsRejected() {
		// given a logged-in teacher A with a part
		var setup = teacherWithPart();

		// when teacher A adds items with the JSON escapes \u0000 in the url and \ud800 in the title
		var url = addRaw(setup, "{\"url\": \"https://youtu.be/dQw4w9WgXc\\u0000\", \"title\": \"Ok\"}");
		var title = addRaw(setup, "{\"url\": \"https://youtu.be/dQw4w9WgXcQ\", \"title\": \"a\\ud800b\"}");

		// then both responses are 400 with payload INVALID_FORMAT
		for (Response response : List.of(url, title)) {
			assertSingleError(response, "payload", "INVALID_FORMAT");
		}
		// and no body contains the rejected value
		url.then().body(not(containsString("dQw4w9WgXc"))).body(not(containsString("\\u0000")));
		title.then().body(not(containsString("ud800")));
		// and the part has no item
		assertEquals(0, countItems(setup.part()));
	}
}
