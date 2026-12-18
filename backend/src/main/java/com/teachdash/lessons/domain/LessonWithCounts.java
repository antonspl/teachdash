package com.teachdash.lessons.domain;

public record LessonWithCounts(
		Lesson lesson,
		int partCount,
		int itemCount) {
}
