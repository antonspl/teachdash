package com.teachdash.homework.api.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record HomeworkWriteResponse(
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
		List<HomeworkWriteItemResponse> items) {
}
