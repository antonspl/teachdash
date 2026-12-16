package com.teachdash.items.support;

import java.util.LinkedHashMap;
import java.util.Map;

/** Paths and bodies of the move of an item to another part (items R10). */
public final class MoveRequests {

	private MoveRequests() {
	}

	public static String path(Object courseId, Object lessonId, Object partId, Object itemId) {
		return "/api/teacher/courses/" + courseId + "/lessons/" + lessonId + "/parts/" + partId + "/items/" + itemId
				+ "/move";
	}

	/** The three target ids and no position. */
	public static Map<String, Object> targetBody(Object courseId, Object lessonId, Object partId) {
		Map<String, Object> body = new LinkedHashMap<>();
		body.put("targetCourseId", courseId == null ? null : courseId.toString());
		body.put("targetLessonId", lessonId == null ? null : lessonId.toString());
		body.put("targetPartId", partId == null ? null : partId.toString());
		return body;
	}

	/** The three target ids and the position as given, also a null. */
	public static Map<String, Object> targetBody(Object courseId, Object lessonId, Object partId, Object position) {
		Map<String, Object> body = targetBody(courseId, lessonId, partId);
		body.put("position", position);
		return body;
	}

	/** The three target ids and the position as a JSON text, so that any JSON value reaches the server as written. */
	public static String rawTargetBody(Object courseId, Object lessonId, Object partId, String positionJson) {
		return "{\"targetCourseId\":\"" + courseId + "\",\"targetLessonId\":\"" + lessonId + "\",\"targetPartId\":\""
				+ partId + "\",\"position\":" + positionJson + "}";
	}
}
