package com.teachdash.items.support;

import java.util.LinkedHashMap;
import java.util.Map;

import tools.jackson.databind.json.JsonMapper;

/** Builders of photo-answer payloads for the tests. */
public final class PhotoAnswerPayloads {

	public static final String EMOJI = "😀";

	/** Twenty thousand characters, the limit of a prompt. */
	public static final String LATIN_20000 = "a".repeat(20000);

	public static final String CYRILLIC_20000 = "Я".repeat(20000);

	/** 10000 emoji are 20000 UTF-16 code units. */
	public static final String EMOJI_20000_UNITS = EMOJI.repeat(10000);

	private static final JsonMapper JSON = JsonMapper.builder().build();

	private PhotoAnswerPayloads() {
	}

	public static String json(Object value) {
		return JSON.writeValueAsString(value);
	}

	/** A payload with the prompt and the photo limit; a null limit is left out. */
	public static Map<String, Object> payload(String prompt, Integer maxPhotos) {
		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("prompt", prompt);
		if (maxPhotos != null) {
			payload.put("maxPhotos", maxPhotos);
		}
		return payload;
	}

	/** A valid payload with the prompt "Photograph it." and three photos. */
	public static Map<String, Object> valid() {
		return payload("Photograph it.", 3);
	}
}
