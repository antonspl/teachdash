package com.teachdash.answers.api.dto;

import java.util.List;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonInclude;

public record StudentProgressResponse(
		List<Lesson> lessons,
		ProgressResponse.Counts total) {

	@JsonInclude(JsonInclude.Include.NON_NULL)
	public record Lesson(
			UUID lessonId,
			String title,
			int position,
			boolean open,
			Integer answerable,
			Integer correct,
			Integer wrong,
			Integer unchecked,
			Integer unanswered) {
	}
}
