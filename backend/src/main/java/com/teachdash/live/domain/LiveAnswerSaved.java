package com.teachdash.live.domain;

import java.util.UUID;

/** The payload of the answer-saved event. */
public record LiveAnswerSaved(
		UUID studentId,
		UUID itemId) {
}
