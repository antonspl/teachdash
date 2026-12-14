package com.teachdash.homework.domain;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

public record HomeworkView(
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
		List<HomeworkItemView> items) {

	public HomeworkView withItems(List<HomeworkItemView> newItems) {
		return new HomeworkView(id, title, instruction, dueDate, status, createdAt, sentAt, completedAt, reviewComment,
				reviewCommentAt, newItems);
	}
}
