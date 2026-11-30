package com.teachdash.items.support;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

import com.teachdash.media.support.MediaFixtures;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;

/** Builders of audio payloads and uploaded audio files for the tests. */
public final class AudioPayloads {

	public static final String EMOJI = "😀";

	private AudioPayloads() {
	}

	/** A payload with the file, the script and the hidden flag; a null script or flag is left out. */
	public static Map<String, Object> payload(Object mediaId, String script, Boolean scriptHidden) {
		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("mediaId", String.valueOf(mediaId));
		if (script != null) {
			payload.put("script", script);
		}
		if (scriptHidden != null) {
			payload.put("scriptHidden", scriptHidden);
		}
		return payload;
	}

	/** A payload with only the file. */
	public static Map<String, Object> payload(Object mediaId) {
		return payload(mediaId, null, null);
	}

	/** A payload with the given script and no flag. */
	public static Map<String, Object> withScript(Object mediaId, String script) {
		return payload(mediaId, script, null);
	}

	/** A valid payload with the script "Ok" and the given field replaced by any value, also null. */
	public static Map<String, Object> replacing(Object mediaId, String field, Object value) {
		Map<String, Object> payload = new LinkedHashMap<>(payload(mediaId, "Ok", null));
		payload.put(field, value);
		return payload;
	}

	/** A valid payload with one extra property. */
	public static Map<String, Object> withExtra(Object mediaId, String name, Object value) {
		return replacing(mediaId, name, value);
	}

	/** Uploads an MP3 of the given size as an audio file of the logged-in teacher and returns the id. */
	public static UUID uploadMp3(TestClient teacher, int size) {
		return upload(teacher, MediaFixtures.padded(MediaFixtures.mp3WithId3(), size), "a.mp3", "audio/mpeg");
	}

	public static UUID uploadMp3(TestClient teacher) {
		return ImagePayloads.uploadAudio(teacher);
	}

	public static UUID uploadM4a(TestClient teacher) {
		return upload(teacher, MediaFixtures.m4a(), "a.m4a", "audio/mp4");
	}

	private static UUID upload(TestClient teacher, byte[] content, String fileName, String contentType) {
		Response response = teacher.postMultipart(ImagePayloads.MEDIA_UPLOAD, "file", fileName, contentType, content);
		if (response.statusCode() != 201) {
			throw new IllegalStateException("Upload failed with " + response.statusCode());
		}
		return UUID.fromString(response.path("id"));
	}
}
