package com.teachdash.live.api.dto;

import java.time.Instant;
import java.util.UUID;

// STUB: pass 2 fills it from the stored session
public record StudentLiveSessionResponse(
		UUID id,
		UUID courseId,
		UUID lessonId,
		String lessonTitle,
		String teacherName,
		Instant startedAt) {
}
