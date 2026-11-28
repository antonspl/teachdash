package com.teachdash.items.support;

import java.util.LinkedHashMap;
import java.util.Map;

import tools.jackson.databind.json.JsonMapper;

/** Builders of link payloads for the tests. */
public final class LinkPayloads {

	public static final String EMOJI = "😀";

	public static final String HOST_PREFIX = "https://example.com/";

	private static final JsonMapper JSON = JsonMapper.builder().build();

	private LinkPayloads() {
	}

	public static String json(Object value) {
		return JSON.writeValueAsString(value);
	}

	/** A payload with the three fields; a null note is left out. */
	public static Map<String, Object> payload(String url, String title, String note) {
		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("url", url);
		payload.put("title", title);
		if (note != null) {
			payload.put("note", note);
		}
		return payload;
	}

	public static Map<String, Object> payload(String url, String title) {
		return payload(url, title, null);
	}

	/** A payload with the given url and the title "Ok". */
	public static Map<String, Object> withUrl(String url) {
		return payload(url, "Ok");
	}

	/** A payload with a valid url and the given title. */
	public static Map<String, Object> withTitle(String title) {
		return payload("https://example.com", title);
	}

	/** A payload with a valid url and title and the given note. */
	public static Map<String, Object> withNote(String note) {
		return payload("https://example.com", "Ok", note);
	}

	/** A valid payload with the given field replaced by any JSON value, also null. */
	public static Map<String, Object> replacing(String field, Object value) {
		Map<String, Object> payload = new LinkedHashMap<>(payload("https://example.com", "Ok", "Note"));
		payload.put(field, value);
		return payload;
	}

	/** A valid payload with one extra property. */
	public static Map<String, Object> withExtra(String name, Object value) {
		Map<String, Object> payload = new LinkedHashMap<>(payload("https://example.com", "Ok"));
		payload.put(name, value);
		return payload;
	}

	/** The url "https://example.com/" followed by the filler, repeated until the url has the given number of UTF-16 units. */
	public static String urlOfLength(int length, String filler) {
		return HOST_PREFIX + filler.repeat((length - HOST_PREFIX.length()) / filler.length());
	}
}
