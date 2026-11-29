package com.teachdash.items.support;

import java.util.LinkedHashMap;
import java.util.Map;

import tools.jackson.databind.json.JsonMapper;

/** Builders of embed payloads for the tests. */
public final class EmbedPayloads {

	public static final String EMOJI = "😀";

	public static final String HEX_ID = "0123456789abcdef0123456789abcdef";

	public static final String WORDWALL_URL = "https://wordwall.net/embed/" + HEX_ID;

	public static final String LEARNINGAPPS_URL = "https://learningapps.org/watch?app=pn9r7abc5";

	public static final String VALID_URL = WORDWALL_URL;

	private static final JsonMapper JSON = JsonMapper.builder().build();

	private EmbedPayloads() {
	}

	public static String json(Object value) {
		return JSON.writeValueAsString(value);
	}

	/** A payload with the url and the title; a null title is left out. */
	public static Map<String, Object> payload(String url, String title) {
		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("url", url);
		if (title != null) {
			payload.put("title", title);
		}
		return payload;
	}

	/** A payload with the given url and the title "Ok". */
	public static Map<String, Object> withUrl(String url) {
		return payload(url, "Ok");
	}

	/** A payload with a valid url and the given title. */
	public static Map<String, Object> withTitle(String title) {
		return payload(VALID_URL, title);
	}

	/** A valid payload with the given field replaced by any JSON value, also null. */
	public static Map<String, Object> replacing(String field, Object value) {
		Map<String, Object> payload = new LinkedHashMap<>(payload(VALID_URL, "Ok"));
		payload.put(field, value);
		return payload;
	}

	/** A valid payload with one extra property. */
	public static Map<String, Object> withExtra(String name, Object value) {
		Map<String, Object> payload = new LinkedHashMap<>(payload(VALID_URL, "Ok"));
		payload.put(name, value);
		return payload;
	}

	/** The prefix followed by the filler, repeated until the url has the given number of UTF-16 units. */
	public static String urlOfLength(String prefix, int length, String filler) {
		return prefix + filler.repeat((length - prefix.length()) / filler.length());
	}
}
