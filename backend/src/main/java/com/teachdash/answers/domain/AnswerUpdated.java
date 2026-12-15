package com.teachdash.answers.domain;

import java.util.UUID;

/** Published inside the transaction of a teacher's change to an answer (verdict, comment, reset). */
public record AnswerUpdated(
		UUID studentId,
		UUID lessonId,
		UUID itemId) {
}
