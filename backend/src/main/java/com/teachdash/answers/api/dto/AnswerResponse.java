package com.teachdash.answers.api.dto;

import java.time.Instant;
import java.util.UUID;

public record AnswerResponse(
		UUID itemId,
		String result,
		Instant submittedAt) {
}
