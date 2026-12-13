package com.teachdash.homework.api.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

// STUB (pass 1): pass 2 rewrites it.
public record HomeworkResponse(
		UUID id,
		String title,
		String instruction,
		LocalDate dueDate,
		String status,
		Instant createdAt,
		Instant sentAt,
		Instant completedAt,
		String reviewComment,
		Instant reviewCommentAt,
		List<HomeworkItemResponse> items) {
}
