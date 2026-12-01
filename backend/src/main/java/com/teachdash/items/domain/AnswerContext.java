package com.teachdash.items.domain;

import java.util.UUID;

/** Who answers which item and in which course, and the answer files; for types that need more than the payload to check an answer. */
public record AnswerContext(
		UUID studentId,
		UUID courseId,
		UUID itemId,
		AnswerFileLookup answerFiles) {
}
