package com.teachdash.lessonaccess.api.dto;

import java.time.Instant;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.teachdash.lessonaccess.domain.LessonAccessItem;

@JsonInclude(JsonInclude.Include.ALWAYS)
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
