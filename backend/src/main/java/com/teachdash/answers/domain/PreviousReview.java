package com.teachdash.answers.domain;

import java.time.Instant;

/** STUB: pass 2 builds it from the previous_* columns. */
public record PreviousReview(
		String result,
		Instant checkedAt,
		String comment,
		Instant commentedAt,
		Instant answerSubmittedAt) {
}
