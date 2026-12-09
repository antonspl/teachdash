package com.teachdash.items.domain;

import java.util.UUID;

import com.teachdash.items.domain.normalise.CourseNormalisation;

/** Who answers which item and in which course, the answer files and the answer normalisation of the course (null unless the type compares text); for types that need more than the payload to check an answer. */
public record AnswerContext(
		UUID studentId,
		UUID courseId,
		UUID itemId,
		AnswerFileLookup answerFiles,
		CourseNormalisation normalisation) {
}
