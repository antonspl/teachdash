package com.teachdash.homework.api.dto;

import java.util.UUID;

// STUB (pass 1): pass 2 rewrites it.
public record HomeworkItemResponse(
		UUID itemId,
		UUID lessonId,
		String lessonTitle,
		String type,
		String title,
		String state) {
}
