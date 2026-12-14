package com.teachdash.live.api.dto;

import java.util.List;

/** Ids stay text here: a malformed id is a 404 in the service, not a 400. */
public record StartLiveSessionRequest(
		String courseId,
		String lessonId,
		List<String> studentIds) {
}
