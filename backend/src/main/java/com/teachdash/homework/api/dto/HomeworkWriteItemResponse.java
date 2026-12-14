package com.teachdash.homework.api.dto;

import java.util.UUID;

public record HomeworkWriteItemResponse(
		UUID itemId,
		UUID lessonId,
		String lessonTitle,
		String type,
		String title,
		String state) {
}
