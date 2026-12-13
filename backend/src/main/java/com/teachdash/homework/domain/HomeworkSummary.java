package com.teachdash.homework.domain;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record HomeworkSummary(
		UUID id,
		String title,
		LocalDate dueDate,
		String status,
		int itemCount,
		Instant createdAt) {
}
