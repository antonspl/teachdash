package com.teachdash.answers.domain;

import java.util.UUID;

/** Published inside the reset transaction, only when an answer row was deleted. */
public record AnswerReset(
		UUID studentId,
		UUID lessonId,
		UUID itemId) {
}
