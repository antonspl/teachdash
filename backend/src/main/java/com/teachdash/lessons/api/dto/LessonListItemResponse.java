package com.teachdash.lessons.api.dto;

import java.time.Instant;
import java.util.UUID;

import com.teachdash.lessons.domain.Lesson;
import com.teachdash.lessons.domain.LessonWithCounts;

public record LessonListItemResponse(
		UUID id,
		String title,
		int position,
		Instant createdAt,
		Instant updatedAt,
		int partCount,
		int itemCount) {

	public static LessonListItemResponse from(LessonWithCounts row) {
		Lesson lesson = row.lesson();
		return new LessonListItemResponse(
				lesson.id(),
				lesson.title(),
				lesson.position(),
				lesson.createdAt(),
				lesson.updatedAt(),
				row.partCount(),
				row.itemCount());
	}
}
