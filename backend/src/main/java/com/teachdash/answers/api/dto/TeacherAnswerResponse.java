package com.teachdash.answers.api.dto;

import java.time.Instant;
import java.util.UUID;

import tools.jackson.databind.JsonNode;

public record TeacherAnswerResponse(
		UUID itemId,
		String result,
		JsonNode answer,
		Instant submittedAt,
		boolean itemChanged,
		Item item) {

	/** The item as it was when the answer was submitted. */
	public record Item(
			String type,
			String title,
			JsonNode payload) {
	}
}
