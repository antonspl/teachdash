package com.teachdash.items.support;

import java.util.LinkedHashMap;
import java.util.Map;

import tools.jackson.databind.json.JsonMapper;

/** Builders of voice-recording payloads for the tests. */
public final class VoiceRecordingPayloads {

	public static final String EMOJI = "😀";

	private static final JsonMapper JSON = JsonMapper.builder().build();

	private VoiceRecordingPayloads() {
	}

	public static String json(Object value) {
		return JSON.writeValueAsString(value);
	}

	/** A payload with the prompt, the text and the time limit; a null text or time limit is left out. */
	public static Map<String, Object> payload(String prompt, String text, Integer timeLimitSeconds) {
		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("prompt", prompt);
		if (text != null) {
			payload.put("text", text);
		}
		if (timeLimitSeconds != null) {
			payload.put("timeLimitSeconds", timeLimitSeconds);
		}
		return payload;
	}

	public static Map<String, Object> payload(String prompt, Integer timeLimitSeconds) {
		return payload(prompt, null, timeLimitSeconds);
	}

	/** A valid payload with the prompt "Read." and a time limit of 60 seconds. */
	public static Map<String, Object> valid() {
		return payload("Read.", "The cat sat.", 60);
	}
}
