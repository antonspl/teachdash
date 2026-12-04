package com.teachdash.studentcontent.api.dto;

import java.util.UUID;

public record StudentLessonListItemResponse(
		UUID id,
		String title,
		boolean open) {
}
