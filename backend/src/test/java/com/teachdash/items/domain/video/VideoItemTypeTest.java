package com.teachdash.items.domain.video;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.json.JsonTest;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** item-video R1, student view. */
@JsonTest
class VideoItemTypeTest {

	private static final String WATCH = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";

	@Autowired
	private JsonMapper mapper;

	private final VideoItemType type = new VideoItemType();

	private VideoStudentView view(String url, String title) {
		Object view = type.studentView(new VideoPayload(url, title));
		assertThat(view).isInstanceOf(VideoStudentView.class);
		return (VideoStudentView) view;
	}

	@Test
	@DisplayName("[item-video/R1-S8] The student view carries the provider and the video id for every accepted url form, never the url")
	void theStudentViewCarriesTheProviderAndTheVideoId() {
		// given the video type and the payloads of the scenario, each with the title "Clip", and one without a title
		String[] urls = {
				"https://www.youtube.com/watch?v=dQw4w9WgXcQ&si=x&list=PL1",
				"https://youtube.com/watch?feature=share&v=dQw4w9WgXcQ",
				"https://m.youtube.com/watch?v=dQw4w9WgXcQ",
				"HTTPS://WWW.YOUTUBE.COM/watch?v=dQw4w9WgXcQ",
				"https://youtu.be/jNQXAC9IVRw?si=abc",
				"https://www.youtube.com/shorts/aBc-_123XyZ",
				"https://www.youtube.com/embed/dQw4w9WgXcQ",
				"https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
				"https://youtube-nocookie.com/embed/dQw4w9WgXcQ",
				"https://www.youtube.com/live/dQw4w9WgXcQ#t=5" };
		String[] ids = { "dQw4w9WgXcQ", "dQw4w9WgXcQ", "dQw4w9WgXcQ", "dQw4w9WgXcQ", "jNQXAC9IVRw", "aBc-_123XyZ",
				"dQw4w9WgXcQ", "dQw4w9WgXcQ", "dQw4w9WgXcQ", "dQw4w9WgXcQ" };
		var urlsWithTitle = new ArrayList<>(Arrays.asList(urls));

		// when studentView is called with each payload
		List<VideoStudentView> views = new ArrayList<>();
		for (String url : urlsWithTitle) {
			views.add(view(url, "Clip"));
		}
		var untitled = view("https://youtu.be/dQw4w9WgXcQ", null);

		// then each view is an instance of the allowlist record VideoStudentView with exactly these components in this order
		assertThat(Arrays.stream(VideoStudentView.class.getRecordComponents()).map(c -> c.getName()).toList())
				.containsExactly("provider", "videoId", "startSeconds", "title");
		// and the provider is "youtube", the video id is the one of the url, there is no start time and the title is "Clip"
		for (int i = 0; i < urls.length; i++) {
			assertThat(views.get(i).provider()).as(urls[i]).isEqualTo("youtube");
			assertThat(views.get(i).videoId()).as(urls[i]).isEqualTo(ids[i]);
			assertThat(views.get(i).startSeconds()).as(urls[i]).isNull();
			assertThat(views.get(i).title()).as(urls[i]).isEqualTo("Clip");
		}
		// and the payload without a title has the video id and no title
		assertThat(untitled.provider()).isEqualTo("youtube");
		assertThat(untitled.videoId()).isEqualTo("dQw4w9WgXcQ");
		assertThat(untitled.startSeconds()).isNull();
		assertThat(untitled.title()).isNull();
		// and no component holds the url
		for (int i = 0; i < urls.length; i++) {
			var shown = views.get(i);
			assertThat(List.of(shown.provider(), shown.videoId(), shown.title())).as(urls[i]).doesNotContain(urls[i]);
		}
	}

	@Test
	@DisplayName("[item-video/R1-S9] The start time is read from the query `start` or `t` and is otherwise ignored")
	void theStartTimeIsReadFromTheQuery() {
		// given the video type and the url with the query added or changed, as the scenario lists
		Map<String, Integer> valid = new LinkedHashMap<>();
		valid.put(WATCH + "&start=90", 90);
		valid.put(WATCH + "&t=90", 90);
		valid.put(WATCH + "&t=90s", 90);
		valid.put(WATCH + "&t=1m30s", 90);
		valid.put(WATCH + "&t=1h2m3s", 3723);
		valid.put(WATCH + "&t=359999", 359999);
		valid.put(WATCH + "&start=10&t=20", 10);
		valid.put(WATCH + "&t=1h", 3600);
		valid.put(WATCH + "&t=2m", 120);
		valid.put(WATCH + "&t=1h30s", 3630);
		valid.put(WATCH + "&t=1m60s", 120);
		valid.put(WATCH + "&start=0&t=45", 45);
		valid.put(WATCH + "&start=abc&t=1m30s", 90);
		valid.put(WATCH + "&t=10&t=20", 10);
		valid.put("https://youtu.be/dQw4w9WgXcQ?t=45", 45);
		List<String> ignored = List.of(
				WATCH + "&t=0", WATCH + "&start=0", WATCH + "&t=0m0s", WATCH + "&t=0s", WATCH + "&t=360000",
				WATCH + "&t=", WATCH + "&t=abc", WATCH + "&t=1x", WATCH + "&t=-5", WATCH + "&t=+90",
				WATCH + "&t=1.5", WATCH + "&t=30s1m", WATCH + "&t=1m1m", WATCH + "&t=١٢",
				WATCH + "&T=90", WATCH + "&%74=90", WATCH + "&t=1H", WATCH + "&t=abc&t=20",
				WATCH + "&t=1h2m3s4", WATCH + "&start=0&start=30", WATCH + "&t=99999999999999999999",
				WATCH + "#t=90");

		// when studentView is called with each payload
		// then the start times are as the scenario lists
		for (Map.Entry<String, Integer> entry : valid.entrySet()) {
			var shown = view(entry.getKey(), "Clip");
			assertThat(shown.videoId()).as(entry.getKey()).isEqualTo("dQw4w9WgXcQ");
			assertThat(shown.startSeconds()).as(entry.getKey()).isEqualTo(entry.getValue());
		}
		// and every ignored case gives a view with the video id and no start time
		for (String url : ignored) {
			var shown = view(url, "Clip");
			assertThat(shown.videoId()).as(url).isEqualTo("dQw4w9WgXcQ");
			assertThat(shown.startSeconds()).as(url).isNull();
		}
	}

	@Test
	@DisplayName("[item-video/R1-S10] The serialised student view has exactly the allowed keys, in English and Russian")
	void theSerialisedStudentViewHasExactlyTheAllowedKeys() {
		// given the video type and an English and a Russian payload
		var english = new VideoPayload("https://www.youtube.com/watch?v=dQw4w9WgXcQ&start=90", "Past simple");
		var russian = new VideoPayload("https://youtu.be/jNQXAC9IVRw", null);

		// when each payload's student view is serialised to JSON with the application's JSON mapper
		String englishJson = mapper.writeValueAsString(type.studentView(english));
		String russianJson = mapper.writeValueAsString(type.studentView(russian));

		// then the English JSON has exactly the keys provider, videoId, startSeconds and title, in this order, with the values
		JsonNode englishTree = mapper.readTree(englishJson);
		assertThat(englishTree.propertyNames()).containsExactly("provider", "videoId", "startSeconds", "title");
		assertThat(englishTree.get("provider").asString()).isEqualTo("youtube");
		assertThat(englishTree.get("videoId").asString()).isEqualTo("dQw4w9WgXcQ");
		assertThat(englishTree.get("startSeconds").asInt()).isEqualTo(90);
		assertThat(englishTree.get("title").asString()).isEqualTo("Past simple");
		// and the Russian JSON has exactly provider and videoId, with no null value anywhere
		JsonNode russianTree = mapper.readTree(russianJson);
		assertThat(russianTree.propertyNames()).containsExactly("provider", "videoId");
		assertThat(russianTree.get("videoId").asString()).isEqualTo("jNQXAC9IVRw");
		assertThat(russianJson).doesNotContain("null");
		// and neither JSON contains the sent url, "youtu.be" or "watch"
		for (String json : List.of(englishJson, russianJson)) {
			assertThat(json).doesNotContain("youtu.be", "watch", "youtube.com");
		}
	}

	@Test
	@DisplayName("[item-video/R1-S11] The student view of corrupt data throws without echoing stored values")
	void theStudentViewOfCorruptDataThrows() {
		// given payload records built directly: a null payload, a null url, an unparsable url, a bad id, a space and a newline
		List<VideoPayload> corrupt = Arrays.asList(
				null,
				new VideoPayload(null, "Secret-title-777"),
				new VideoPayload("https://secret-777.example.com/watch?v=dQw4w9WgXcQ", "Secret-title-888"),
				new VideoPayload("https://www.youtube.com/watch?v=Secret-id-999999", "Clip"),
				new VideoPayload("https://youtu.be/dQw4w9WgXcQ?si=a b", "Clip"),
				new VideoPayload("https://youtu.be/dQw4w9WgXcQ?si=a\n", "Clip"));

		// when studentView is called with each payload, then each call throws IllegalStateException with no cause
		// and no message contains a stored value
		for (VideoPayload payload : corrupt) {
			assertThatThrownBy(() -> type.studentView(payload))
					.isExactlyInstanceOf(IllegalStateException.class)
					.hasNoCause()
					.message()
					.satisfiesAnyOf(
							message -> assertThat(message).isNull(),
							message -> assertThat(message).doesNotContain("777", "888", "999", "ecret"));
		}
	}
}
