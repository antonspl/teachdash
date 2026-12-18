package com.teachdash.lessons.api.dto;

import java.time.Instant;
import java.util.UUID;

import com.teachdash.lessons.domain.Lesson;

public record LessonListItemResponse(
		UUID id,
		String title,
		int position,
		Instant createdAt,
		Instant updatedAt,
		int partCount,
		int itemCount) {

	// STUB: the counts are always 0 until pass 2 reads them from the database
	public static LessonListItemResponse from(Lesson lesson) {
		return new LessonListItemResponse(
				lesson.id(),
				lesson.title(),
				lesson.position(),
				lesson.createdAt(),
				lesson.updatedAt(),
				0,
				0);
	}
}
