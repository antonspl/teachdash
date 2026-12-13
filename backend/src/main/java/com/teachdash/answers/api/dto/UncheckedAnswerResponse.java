package com.teachdash.answers.api.dto;

import java.time.Instant;
import java.util.UUID;

public record UncheckedAnswerResponse(
		UUID lessonId,
		String lessonTitle,
		UUID itemId,
		String itemType,
		String itemTitle,
		Instant submittedAt) {
}
