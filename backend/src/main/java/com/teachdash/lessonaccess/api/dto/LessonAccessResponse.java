package com.teachdash.lessonaccess.api.dto;

import java.time.Instant;
import java.util.UUID;

import com.teachdash.lessonaccess.domain.LessonAccessItem;

public record LessonAccessResponse(
		UUID id,
		String title,
		int position,
		boolean open,
		Instant openedAt) {

	public static LessonAccessResponse from(LessonAccessItem item) {
		return new LessonAccessResponse(
				item.id(),
				item.title(),
				item.position(),
				item.openedAt() != null,
				item.openedAt());
	}
}
