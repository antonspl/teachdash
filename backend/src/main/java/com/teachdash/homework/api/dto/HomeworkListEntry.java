package com.teachdash.homework.api.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record HomeworkListEntry(
		UUID id,
		String title,
		LocalDate dueDate,
		String status,
		int itemCount,
		Instant createdAt) {
}
