package com.teachdash.answers.domain;

import java.time.Instant;

/** The review that a resubmission replaced. */
public record PreviousReview(
		String result,
		Instant checkedAt,
		String comment,
		Instant commentedAt,
		Instant answerSubmittedAt) {
}
