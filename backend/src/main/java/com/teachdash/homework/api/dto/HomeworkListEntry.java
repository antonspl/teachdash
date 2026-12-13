package com.teachdash.homework.api.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

// STUB (pass 1): pass 2 rewrites it.
public record HomeworkListEntry(
		UUID id,
		String title,
		LocalDate dueDate,
		String status,
		int itemCount,
		Instant createdAt) {
}
