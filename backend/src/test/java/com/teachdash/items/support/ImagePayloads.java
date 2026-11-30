package com.teachdash.items.support;

import java.util.LinkedHashMap;
import java.util.Map;
import java.util.UUID;

import com.teachdash.media.support.MediaFixtures;
import com.teachdash.support.TestClient;

import io.restassured.response.Response;
import tools.jackson.databind.json.JsonMapper;

/** Builders of image payloads and uploaded files for the tests. */
public final class ImagePayloads {

	public static final String EMOJI = "😀";

	public static final String MEDIA_UPLOAD = "/api/teacher/media";

	private static final JsonMapper JSON = JsonMapper.builder().build();

	private ImagePayloads() {
	}

	public static String json(Object value) {
		return JSON.writeValueAsString(value);
	}

	/** A payload with the file, the caption and the alt text; a null caption or alt is left out. */
	public static Map<String, Object> payload(Object mediaId, String caption, String alt) {
		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("mediaId", String.valueOf(mediaId));
		if (caption != null) {
			payload.put("caption", caption);
		}
		if (alt != null) {
			payload.put("alt", alt);
		}
		return payload;
	}

	/** A payload with only the file. */
	public static Map<String, Object> payload(Object mediaId) {
		return payload(mediaId, null, null);
	}

	/** A payload with the given caption and no alt. */
	public static Map<String, Object> withCaption(Object mediaId, String caption) {
		return payload(mediaId, caption, null);
	}

	/** A payload with the given alt and no caption. */
	public static Map<String, Object> withAlt(Object mediaId, String alt) {
		return payload(mediaId, null, alt);
	}

	/** A valid payload with the caption "Ok" and the given field replaced by any value, also null. */
	public static Map<String, Object> replacing(Object mediaId, String field, Object value) {
		Map<String, Object> payload = new LinkedHashMap<>(payload(mediaId, "Ok", null));
		payload.put(field, value);
		return payload;
	}

	/** A valid payload with one extra property. */
	public static Map<String, Object> withExtra(Object mediaId, String name, Object value) {
		return replacing(mediaId, name, value);
	}

	/** Uploads the content as an image of the logged-in teacher and returns the id of the new file. */
	public static UUID uploadImage(TestClient teacher, byte[] content, String fileName, String contentType) {
		return upload(teacher, content, fileName, contentType);
	}

	public static UUID uploadPng(TestClient teacher) {
		return uploadImage(teacher, MediaFixtures.png(), "a.png", "image/png");
	}

	public static UUID uploadJpeg(TestClient teacher) {
		return uploadImage(teacher, MediaFixtures.jpeg(), "a.jpg", "image/jpeg");
	}

	public static UUID uploadWebp(TestClient teacher) {
		return uploadImage(teacher, MediaFixtures.webp(), "a.webp", "image/webp");
	}

	/** Uploads an MP3 as an audio file of the logged-in teacher and returns the id of the new file. */
	public static UUID uploadAudio(TestClient teacher) {
		return upload(teacher, MediaFixtures.mp3WithId3(), "a.mp3", "audio/mpeg");
	}

	private static UUID upload(TestClient teacher, byte[] content, String fileName, String contentType) {
		Response response = teacher.postMultipart(MEDIA_UPLOAD, "file", fileName, contentType, content);
		if (response.statusCode() != 201) {
			throw new IllegalStateException("Upload failed with " + response.statusCode());
		}
		return UUID.fromString(response.path("id"));
	}
}
