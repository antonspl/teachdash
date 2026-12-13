package com.teachdash.answers.api.dto;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import tools.jackson.databind.JsonNode;

public record StudentAnswerResponse(
		UUID itemId,
		String result,
		JsonNode answer,
		Instant submittedAt,
		boolean itemChanged,
		List<List<String>> acceptedAnswers,
		List<String> marks,
		Instant checkedAt,
		String comment,
		Instant commentedAt) {
}
