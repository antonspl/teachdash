package com.teachdash.items.domain;

import java.util.UUID;

import com.teachdash.media.domain.MediaLookup;

/** Who answers which item and in which course, and the media lookup; for types that need more than the payload to check an answer. */
public record AnswerContext(
		UUID studentId,
		UUID courseId,
		UUID itemId,
		MediaLookup media) {
}
