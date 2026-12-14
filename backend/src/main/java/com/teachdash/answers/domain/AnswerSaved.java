package com.teachdash.answers.domain;

import java.util.UUID;

/** Published inside the submit transaction after the answer is written. */
public record AnswerSaved(
		UUID studentId,
		UUID lessonId,
		UUID itemId) {
}
