package com.teachdash.live.domain;

import java.time.Instant;
import java.util.UUID;

/** The payload of the first event of every stream; later changes add fields here. */
public record LiveState(
		UUID sessionId,
		UUID lessonId,
		Instant endedAt,
		UUID partId,
		UUID itemId,
		LiveStatePresence presence) {
}
