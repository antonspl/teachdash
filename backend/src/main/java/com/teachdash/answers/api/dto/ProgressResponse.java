package com.teachdash.answers.api.dto;

import java.util.List;
import java.util.UUID;

public record ProgressResponse(
		List<Lesson> lessons,
		Counts total) {

	public record Lesson(
			UUID lessonId,
			String title,
			int position,
			boolean open,
			int answerable,
			int correct,
			int wrong,
			int unchecked,
			int unanswered) {
	}

	public record Counts(
			int answerable,
			int correct,
			int wrong,
			int unchecked,
			int unanswered) {
	}
}
