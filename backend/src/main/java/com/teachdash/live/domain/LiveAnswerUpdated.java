package com.teachdash.live.domain;

import java.util.UUID;

/** The payload of the answer-updated event; the stream belongs to the student, so no student id. */
public record LiveAnswerUpdated(
		UUID itemId) {
}
