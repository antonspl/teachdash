package com.teachdash.lessonaccess.domain;

import java.time.Instant;
import java.util.UUID;

public record LessonAccessItem(
		UUID id,
		String title,
		int position,
		Instant openedAt) {
}
