package com.teachdash.live.domain;

import java.time.Instant;
import java.util.UUID;

public record StudentLiveSessionResponse(
		UUID id,
		UUID courseId,
		UUID lessonId,
		String lessonTitle,
		String teacherName,
		Instant startedAt) {
}
