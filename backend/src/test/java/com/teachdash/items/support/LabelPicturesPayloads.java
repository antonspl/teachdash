package com.teachdash.items.support;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.teachdash.support.TestClient;

/** Builders of label-pictures payloads and uploaded images for the tests. */
public final class LabelPicturesPayloads {

	/** U+1F600, two UTF-16 code units. */
	public static final String EMOJI = "😀";

	/** U+1F602, two UTF-16 code units. */
	public static final String EMOJI_2 = "😂";

	/** U+00A0. */
	public static final String NO_BREAK_SPACE = "\u00A0";

	public static final String LABEL_100 = "a".repeat(100);

	public static final String ALT_300 = "a".repeat(300);

	private LabelPicturesPayloads() {
	}

	/** A picture; a null label is sent as null, a null alt is left out. */
	public static Map<String, Object> picture(Object mediaId, String label, String alt) {
		Map<String, Object> picture = new LinkedHashMap<>();
		picture.put("mediaId", mediaId == null ? null : String.valueOf(mediaId));
		picture.put("label", label);
		if (alt != null) {
			picture.put("alt", alt);
		}
		return picture;
	}

	public static Map<String, Object> picture(Object mediaId, String label) {
		return picture(mediaId, label, null);
	}

	/** The pictures in the given order; an element may be null. */
	public static List<Object> pictures(Object... pictures) {
		return Arrays.asList(pictures);
	}

	/** A payload with the mode, the pictures and the extra labels; null extra labels are left out. */
	public static Map<String, Object> payload(String mode, List<Object> pictures, List<String> extraLabels) {
		Map<String, Object> payload = new LinkedHashMap<>();
		payload.put("mode", mode);
		payload.put("pictures", pictures);
		if (extraLabels != null) {
			payload.put("extraLabels", extraLabels);
		}
		return payload;
	}

	public static Map<String, Object> payload(String mode, List<Object> pictures) {
		return payload(mode, pictures, null);
	}

	/** A payload with the mode "pick" and the given pictures. */
	public static Map<String, Object> pick(Object... pictures) {
		return payload("pick", pictures(pictures));
	}

	/** A payload with the mode "pick", the pictures for the two files labelled "a" and "b". */
	public static Map<String, Object> valid(Object firstFile, Object secondFile) {
		return payload("pick", pictures(picture(firstFile, "a"), picture(secondFile, "b")));
	}

	/** A valid payload for the two files with one top-level field replaced by any value, also null. */
	public static Map<String, Object> replacing(Object firstFile, Object secondFile, String field, Object value) {
		Map<String, Object> payload = new LinkedHashMap<>(valid(firstFile, secondFile));
		payload.put(field, value);
		return payload;
	}

	/** A valid payload for the two files whose first picture has the given extra value under the given name. */
	public static Map<String, Object> withPictureReplaced(Object firstFile, Object secondFile, String field,
			Object value) {
		Map<String, Object> first = picture(firstFile, "a");
		first.put(field, value);
		return payload("pick", pictures(first, picture(secondFile, "b")));
	}

	/** Uploads a PNG as an image of the logged-in teacher and returns the id. */
	public static UUID uploadImage(TestClient teacher) {
		return ImagePayloads.uploadPng(teacher);
	}

	/** Uploads the given number of images of the logged-in teacher. */
	public static List<UUID> uploadImages(TestClient teacher, int count) {
		List<UUID> ids = new ArrayList<>();
		for (int i = 0; i < count; i++) {
			ids.add(ImagePayloads.uploadPng(teacher));
		}
		return ids;
	}

	/** The pictures for the files with the labels "w1", "w2", ... in the order of the files. */
	public static List<Object> numberedPictures(List<UUID> files) {
		List<Object> pictures = new ArrayList<>();
		for (int i = 0; i < files.size(); i++) {
			pictures.add(picture(files.get(i), "w" + (i + 1)));
		}
		return pictures;
	}

	/** The extra labels "x1" to "x{count}". */
	public static List<String> numberedExtras(int count) {
		List<String> extras = new ArrayList<>();
		for (int i = 1; i <= count; i++) {
			extras.add("x" + i);
		}
		return extras;
	}

	public static String json(Object value) {
		return ImagePayloads.json(value);
	}
}
