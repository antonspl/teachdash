package com.teachdash.answers.api.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import com.fasterxml.jackson.annotation.JsonIgnore;

import tools.jackson.databind.JsonNode;

public record TeacherAnswerResponse(
		UUID itemId,
		String result,
		JsonNode answer,
		Instant submittedAt,
		boolean itemChanged,
		List<List<String>> acceptedAnswers,
		List<String> marks,
		// STUB (answers-check pass 1): not serialised until pass 2 reads checked_at
		@JsonIgnore Instant checkedAt,
		Item item) {

	/** The item as it was when the answer was submitted. */
	public record Item(
			String type,
			String title,
			JsonNode payload) {
	}
}
