package com.teachdash.lessonaccess.domain;

import java.time.Instant;
import java.util.UUID;

public record LessonAccessStudent(
		UUID id,
		String name,
		Instant openedAt) {
}
